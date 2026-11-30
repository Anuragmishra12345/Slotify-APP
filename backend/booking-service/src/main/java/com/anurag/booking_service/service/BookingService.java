package com.anurag.booking_service.service;

import com.anurag.booking_service.client.AuthServiceClient;
import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.*;
import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.entity.BookingStatus;
import com.anurag.booking_service.entity.ResourceLock;
import com.anurag.booking_service.exception.ApiException;
import com.anurag.booking_service.repository.BlockedPeriodRepository;
import com.anurag.booking_service.repository.BookingRepository;
import com.anurag.booking_service.repository.ResourceLockRepository;
import com.anurag.booking_service.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final BlockedPeriodRepository blockedPeriodRepository;
    private final ResourceLockRepository resourceLockRepository;
    private final VenueServiceClient venueServiceClient;
    private final AuthServiceClient authServiceClient;
    private final AvailabilityService availabilityService;

    @Value("${app.booking.cancellation-cutoff-hours:2}")
    private long cancellationCutoffHours;

    @Transactional
    public BookingResponse createBooking(Long customerId, CreateBookingRequest request) {
        LocalDateTime startAt = request.getStartAt();
        LocalDateTime endAt = request.getEndAt();

        if (startAt == null || endAt == null || !endAt.isAfter(startAt)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Booking end time must be after start time");
        }
        if (!startAt.isAfter(LocalDateTime.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot book a time slot in the past");
        }
        if (!startAt.toLocalDate().equals(endAt.toLocalDate())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A single booking must start and end on the same day");
        }

        // 1. Validate venue & resource rules via OpenFeign
        ExternalResourceDto resource = venueServiceClient.getResourceDetails(request.getResourceId());
        if (!"APPROVED".equalsIgnoreCase(resource.getVenueStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This venue is not currently approved for bookings");
        }
        if (!resource.isResourceActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This court/resource is currently inactive");
        }

        // 2. Validate operating hours & slot duration alignment
        var window = availabilityService.resolveOperatingWindow(resource, startAt.toLocalDate());
        if (window.closed()
                || startAt.toLocalTime().isBefore(window.openTime())
                || endAt.toLocalTime().isAfter(window.closeTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Requested time is outside venue operating hours");
        }

        long durationMinutes = Duration.between(startAt, endAt).toMinutes();
        int slotUnit = (resource.getSlotDurationMinutes() != null && resource.getSlotDurationMinutes() > 0)
                ? resource.getSlotDurationMinutes()
                : 60;
        if (durationMinutes <= 0 || durationMinutes % slotUnit != 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Booking duration must be a multiple of " + slotUnit + " minutes");
        }

        // 3. Acquire Pessimistic Write Lock on the resource row to serialize concurrent bookings
        acquireResourceLock(request.getResourceId());

        // 4. Re-verify blocked periods & overlapping confirmed bookings under lock
        if (blockedPeriodRepository.existsOverlappingBlock(request.getResourceId(), startAt, endAt)) {
            throw new ApiException(HttpStatus.CONFLICT, "This slot is blocked for maintenance. Please choose another time.");
        }
        if (bookingRepository.existsOverlappingConfirmedBooking(request.getResourceId(), startAt, endAt)) {
            throw new ApiException(HttpStatus.CONFLICT, "This slot has just been booked. Please choose another time.");
        }

        // 5. Server-side trusted price calculation & persistence
        BigDecimal totalAmount = availabilityService.calculatePrice(resource.getHourlyPrice(), durationMinutes);
        String reference = "SLT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        Booking booking = Booking.builder()
                .bookingReference(reference)
                .customerId(customerId)
                .venueId(resource.getVenueId())
                .resourceId(resource.getResourceId())
                .venueName(resource.getVenueName())
                .resourceName(resource.getResourceName())
                .sportName(resource.getSportName())
                .startAt(startAt)
                .endAt(endAt)
                .amount(totalAmount)
                .status(BookingStatus.CONFIRMED)
                .build();

        return BookingResponse.fromEntity(bookingRepository.save(booking));
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(Long customerId, String filter) {
        LocalDateTime now = LocalDateTime.now();
        String normalizedFilter = (filter == null) ? "ALL" : filter.trim().toUpperCase();

        return bookingRepository.findByCustomerIdOrderByStartAtDesc(customerId).stream()
                .filter(b -> switch (normalizedFilter) {
                    case "UPCOMING" -> b.getStatus() == BookingStatus.CONFIRMED && b.getEndAt().isAfter(now);
                    case "PAST" -> b.getStatus() == BookingStatus.COMPLETED
                            || b.getStatus() == BookingStatus.NO_SHOW
                            || (b.getStatus() == BookingStatus.CONFIRMED && !b.getEndAt().isAfter(now));
                    case "CANCELLED" -> b.getStatus() == BookingStatus.CANCELLED;
                    default -> true;
                })
                .map(BookingResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getBookingById(AuthenticatedUser caller, Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));

        if ("CUSTOMER".equals(caller.role()) && !booking.getCustomerId().equals(caller.id())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only view your own bookings");
        }
        if ("MANAGER".equals(caller.role())) {
            verifyManagerOwnsVenue(caller.id(), booking.getVenueId());
        }

        return enrichWithCustomerInfo(BookingResponse.fromEntity(booking), new HashMap<>());
    }

    @Transactional
    public BookingResponse cancelBooking(AuthenticatedUser caller, Long bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only confirmed bookings can be cancelled");
        }

        if ("CUSTOMER".equals(caller.role())) {
            if (!booking.getCustomerId().equals(caller.id())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You can only cancel your own bookings");
            }
            LocalDateTime cutoffDeadline = booking.getStartAt().minusHours(cancellationCutoffHours);
            if (!LocalDateTime.now().isBefore(cutoffDeadline)) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Bookings can only be cancelled at least " + cancellationCutoffHours + " hours before start time");
            }
        } else if ("MANAGER".equals(caller.role())) {
            verifyManagerOwnsVenue(caller.id(), booking.getVenueId());
        } else {
            throw new ApiException(HttpStatus.FORBIDDEN, "Unauthorized to cancel this booking");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        return BookingResponse.fromEntity(bookingRepository.save(booking));
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getManagerBookings(
            Long managerId, Long venueId, BookingStatus status, LocalDate date) {
        List<VenueSummaryDto> ownedVenues = venueServiceClient.getManagerVenues(managerId);
        if (ownedVenues.isEmpty()) {
            return List.of();
        }

        Set<Long> ownedIds = new HashSet<>();
        for (VenueSummaryDto v : ownedVenues) {
            ownedIds.add(v.getId());
        }

        Collection<Long> targetVenueIds;
        if (venueId != null) {
            if (!ownedIds.contains(venueId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You do not own the requested venue");
            }
            targetVenueIds = List.of(venueId);
        } else {
            targetVenueIds = ownedIds;
        }

        LocalDateTime dayStart = (date != null) ? date.atStartOfDay() : null;
        LocalDateTime dayEnd = (date != null) ? date.plusDays(1).atStartOfDay() : null;

        Map<Long, ExternalUserDto> userCache = new HashMap<>();
        return bookingRepository.findManagerBookings(targetVenueIds, status, dayStart, dayEnd).stream()
                .map(b -> enrichWithCustomerInfo(BookingResponse.fromEntity(b), userCache))
                .toList();
    }

    @Transactional
    public BookingResponse updateBookingStatusByManager(
            Long managerId, Long bookingId, BookingStatus newStatus) {
        if (newStatus == BookingStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot revert booking status back to CONFIRMED");
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));

        verifyManagerOwnsVenue(managerId, booking.getVenueId());

        booking.setStatus(newStatus);
        return enrichWithCustomerInfo(BookingResponse.fromEntity(bookingRepository.save(booking)), new HashMap<>());
    }

    private void acquireResourceLock(Long resourceId) {
        if (resourceLockRepository.findByIdForUpdate(resourceId).isEmpty()) {
            try {
                resourceLockRepository.saveAndFlush(new ResourceLock(resourceId, LocalDateTime.now()));
            } catch (DataIntegrityViolationException ignored) {
                // Another concurrent transaction created the lock row first
            }
            resourceLockRepository.findByIdForUpdate(resourceId);
        }
    }

    private void verifyManagerOwnsVenue(Long managerId, Long venueId) {
        List<VenueSummaryDto> ownedVenues = venueServiceClient.getManagerVenues(managerId);
        boolean owns = ownedVenues.stream().anyMatch(v -> v.getId().equals(venueId));
        if (!owns) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only manage bookings for your own venues");
        }
    }

    public BookingResponse enrichWithCustomerInfo(
            BookingResponse response, Map<Long, ExternalUserDto> cache) {
        try {
            ExternalUserDto user = cache.computeIfAbsent(
                    response.getCustomerId(), authServiceClient::getUserById);
            if (user != null) {
                response.setCustomerName(user.getName());
                response.setCustomerEmail(user.getEmail());
            }
        } catch (Exception ignored) {
            response.setCustomerName("Player #" + response.getCustomerId());
        }
        return response;
    }
}