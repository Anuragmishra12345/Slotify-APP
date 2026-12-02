package com.anurag.booking_service.service;

import com.anurag.booking_service.client.AuthServiceClient;
import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.*;
import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.entity.BookingStatus;

import com.anurag.booking_service.exception.ApiException;
import com.anurag.booking_service.repository.BlockedPeriodRepository;
import com.anurag.booking_service.repository.BookingRepository;

import com.anurag.booking_service.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final BlockedPeriodRepository blockedPeriodRepository;
    private final ResourceLockService resourceLockService;
    private final VenueServiceClient venueServiceClient;
    private final AuthServiceClient authServiceClient;
    private final AvailabilityService availabilityService;
    private final Clock clock;


    @Value("${app.booking.cancellation-cutoff-hours:2}")
    private long cancellationCutoffHours;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BookingResponse createBooking(
            Long customerId,
            CreateBookingRequest request) {

        LocalDateTime startAt = request.getStartAt();
        LocalDateTime endAt = request.getEndAt();

        // 1. Basic time validation

        if (startAt == null
                || endAt == null
                || !endAt.isAfter(startAt)) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Booking end time must be after start time"
            );
        }

        if (!startAt.isAfter(LocalDateTime.now(clock))) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot book a time slot in the past"
            );
        }

        if (!startAt.toLocalDate()
                .equals(endAt.toLocalDate())) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "A single booking must start and end on the same day"
            );
        }

        // Reject seconds and nanoseconds.
        if (startAt.getSecond() != 0
                || startAt.getNano() != 0
                || endAt.getSecond() != 0
                || endAt.getNano() != 0) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Booking times must use minute precision"
            );
        }

        // 2. Validate resource and venue

        ExternalResourceDto resource =
                venueServiceClient.getResourceDetails(
                        request.getResourceId()
                );

        if (!"APPROVED".equalsIgnoreCase(
                resource.getVenueStatus())) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "This venue is not currently approved for bookings"
            );
        }

        if (!resource.isResourceActive()) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "This court/resource is currently inactive"
            );
        }

        // 3. Validate operating hours

        var window =
                availabilityService.resolveOperatingWindow(
                        resource,
                        startAt.toLocalDate()
                );

        if (window.closed()) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "The venue is closed on the selected date"
            );
        }

        LocalDateTime openingDateTime =
                startAt.toLocalDate()
                        .atTime(window.openTime());

        LocalDateTime closingDateTime =
                startAt.toLocalDate()
                        .atTime(window.closeTime());

        if (startAt.isBefore(openingDateTime)
                || endAt.isAfter(closingDateTime)) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Requested time is outside venue operating hours"
            );
        }

        // 4. Validate slot duration

        int slotUnit =
                availabilityService.resolveSlotDuration(resource);

        long durationMinutes =
                Duration.between(startAt, endAt).toMinutes();

        if (durationMinutes <= 0
                || durationMinutes % slotUnit != 0) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Booking duration must be a multiple of "
                            + slotUnit + " minutes"
            );
        }

        // 5. Validate slot start alignment

        long offsetMinutes =
                Duration.between(
                        openingDateTime,
                        startAt
                ).toMinutes();

        if (offsetMinutes % slotUnit != 0) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Booking must align with available slot boundaries"
            );
        }

        // 6. Acquire resource lock

        acquireResourceLock(request.getResourceId());

        // Recheck time after waiting for the lock.
        if (!startAt.isAfter(LocalDateTime.now(clock))) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "The selected slot has already started"
            );
        }

        // 7. Check maintenance overlap

        if (blockedPeriodRepository.existsOverlappingBlock(
                request.getResourceId(),
                startAt,
                endAt)) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "This slot is blocked for maintenance. "
                            + "Please choose another time."
            );
        }

        // 8. Check existing booking overlap

        if (bookingRepository.existsOverlappingConfirmedBooking(
                request.getResourceId(),
                startAt,
                endAt)) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "This slot has just been booked. "
                            + "Please choose another time."
            );
        }

        // 9. Server-side price calculation

        BigDecimal totalAmount =
                availabilityService.calculatePrice(
                        resource.getHourlyPrice(),
                        durationMinutes
                );

        String reference =
                "SLT-" + UUID.randomUUID()
                        .toString()
                        .substring(0, 8)
                        .toUpperCase();

        // 10. Create confirmed booking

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

        return BookingResponse.fromEntity(
                bookingRepository.save(booking)
        );
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(Long customerId, String filter) {
        LocalDateTime now = LocalDateTime.now(clock);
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
    public BookingResponse cancelBooking(
            AuthenticatedUser caller,
            Long bookingId) {

        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));

        // Validate caller ownership
        if ("CUSTOMER".equals(caller.role())) {

            if (!booking.getCustomerId().equals(caller.id())) {
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "You can only cancel your own bookings"
                );
            }

        } else if ("MANAGER".equals(caller.role())) {

            verifyManagerOwnsVenue(
                    caller.id(),
                    booking.getVenueId()
            );

        } else {

            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Unauthorized to cancel this booking"
            );
        }

        LocalDateTime now = LocalDateTime.now(clock);

        // Validate booking status and cancellation time
        validateStatusTransition(
                booking,
                BookingStatus.CANCELLED,
                now
        );

        // Customer-specific cancellation cutoff
        if ("CUSTOMER".equals(caller.role())) {

            LocalDateTime cutoffDeadline =
                    booking.getStartAt()
                            .minusHours(cancellationCutoffHours);

            if (now.isAfter(cutoffDeadline)) {

                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Bookings can only be cancelled at least "
                                + cancellationCutoffHours
                                + " hours before start time"
                );
            }
        }

        booking.setStatus(BookingStatus.CANCELLED);

        return BookingResponse.fromEntity(
                bookingRepository.save(booking)
        );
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
            Long managerId,
            Long bookingId,
            BookingStatus newStatus) {

        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Booking not found"
                ));

        // Existing manager ownership validation
        verifyManagerOwnsVenue(
                managerId,
                booking.getVenueId()
        );

        // NEW: Validate lifecycle transition
        validateStatusTransition(
                booking,
                newStatus,
                LocalDateTime.now(clock)
        );

        booking.setStatus(newStatus);

        return enrichWithCustomerInfo(
                BookingResponse.fromEntity(
                        bookingRepository.save(booking)
                ),
                new HashMap<>()
        );
    }

    private void acquireResourceLock(Long resourceId) {
        resourceLockService.acquireResourceLock(resourceId);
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

    private void validateStatusTransition(
            Booking booking,
            BookingStatus newStatus,
            LocalDateTime now) {

        if (newStatus == null) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Booking status must not be null"
            );
        }

        if (newStatus == BookingStatus.CONFIRMED) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot revert booking status back to CONFIRMED"
            );
        }

        // Terminal statuses cannot be modified
        if (booking.getStatus() != BookingStatus.CONFIRMED) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Only confirmed bookings can change status"
            );
        }

        switch (newStatus) {

            case CANCELLED -> {

                if (!now.isBefore(booking.getStartAt())) {

                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Cannot cancel a booking that has already started"
                    );
                }
            }

            case COMPLETED -> {

                if (now.isBefore(booking.getEndAt())) {

                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Cannot complete a booking before its end time"
                    );
                }
            }

            case NO_SHOW -> {

                if (now.isBefore(booking.getEndAt())) {

                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Cannot mark a booking as NO_SHOW before its end time"
                    );
                }
            }

            default -> throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid booking status transition"
            );
        }
    }
}
