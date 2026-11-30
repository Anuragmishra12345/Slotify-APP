package com.anurag.booking_service.service;

import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.AvailabilityResponse;
import com.anurag.booking_service.dto.ExternalResourceDto;
import com.anurag.booking_service.dto.SlotDto;
import com.anurag.booking_service.entity.BlockedPeriod;
import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.exception.ApiException;
import com.anurag.booking_service.repository.BlockedPeriodRepository;
import com.anurag.booking_service.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AvailabilityService {

    private final VenueServiceClient venueServiceClient;
    private final BookingRepository bookingRepository;
    private final BlockedPeriodRepository blockedPeriodRepository;

    @Transactional(readOnly = true)
    public AvailabilityResponse getResourceAvailability(Long resourceId, LocalDate date) {
        if (date == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Date parameter (YYYY-MM-DD) is required");
        }
        if (date.isBefore(LocalDate.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot check availability for past dates");
        }

        ExternalResourceDto resource = venueServiceClient.getResourceDetails(resourceId);
        if (!"APPROVED".equalsIgnoreCase(resource.getVenueStatus()) || !resource.isResourceActive()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Bookable resource not found or unavailable");
        }

        OperatingWindow window = resolveOperatingWindow(resource, date);
        if (window.closed()) {
            return AvailabilityResponse.builder()
                    .resourceId(resource.getResourceId())
                    .resourceName(resource.getResourceName())
                    .venueId(resource.getVenueId())
                    .venueName(resource.getVenueName())
                    .sportName(resource.getSportName())
                    .date(date)
                    .slots(List.of())
                    .build();
        }

        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();

        List<Booking> existingBookings = bookingRepository.findConfirmedBookingsForResourceBetween(resourceId, dayStart, dayEnd);
        List<BlockedPeriod> blockedPeriods = blockedPeriodRepository.findBlocksForResourceBetween(resourceId, dayStart, dayEnd);

        int durationMinutes = (resource.getSlotDurationMinutes() != null && resource.getSlotDurationMinutes() > 0)
                ? resource.getSlotDurationMinutes()
                : 60;

        BigDecimal slotPrice = calculatePrice(resource.getHourlyPrice(), durationMinutes);
        LocalDateTime now = LocalDateTime.now();

        List<SlotDto> slots = new ArrayList<>();
        LocalTime cursor = window.openTime();

        while (!cursor.plusMinutes(durationMinutes).isAfter(window.closeTime())) {
            LocalTime slotEndTime = cursor.plusMinutes(durationMinutes);
            LocalDateTime slotStart = date.atTime(cursor);
            LocalDateTime slotEnd = date.atTime(slotEndTime);

            boolean available = true;
            String reason = null;

            if (!slotStart.isAfter(now)) {
                available = false;
                reason = "Past time slot";
            } else if (hasBlockOverlap(blockedPeriods, slotStart, slotEnd)) {
                available = false;
                reason = "Maintenance / Blocked";
            } else if (hasBookingOverlap(existingBookings, slotStart, slotEnd)) {
                available = false;
                reason = "Already Booked";
            }

            slots.add(SlotDto.builder()
                    .start(cursor)
                    .end(slotEndTime)
                    .startAt(slotStart)
                    .endAt(slotEnd)
                    .available(available)
                    .unavailableReason(reason)
                    .price(slotPrice)
                    .build());

            cursor = slotEndTime;
        }

        return AvailabilityResponse.builder()
                .resourceId(resource.getResourceId())
                .resourceName(resource.getResourceName())
                .venueId(resource.getVenueId())
                .venueName(resource.getVenueName())
                .sportName(resource.getSportName())
                .date(date)
                .slots(slots)
                .build();
    }

    public OperatingWindow resolveOperatingWindow(ExternalResourceDto resource, LocalDate date) {
        if (resource.getOperatingHours() != null) {
            for (ExternalResourceDto.OperatingHourItem item : resource.getOperatingHours()) {
                if (item.getDayOfWeek() == date.getDayOfWeek()) {
                    if (item.isClosed()) {
                        return new OperatingWindow(null, null, true);
                    }
                    return new OperatingWindow(item.getOpenTime(), item.getCloseTime(), false);
                }
            }
        }
        return new OperatingWindow(resource.getDefaultOpeningTime(), resource.getDefaultClosingTime(), false);
    }

    public BigDecimal calculatePrice(BigDecimal hourlyPrice, long durationMinutes) {
        return hourlyPrice
                .multiply(BigDecimal.valueOf(durationMinutes))
                .divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP);
    }

    public boolean intervalsOverlap(LocalDateTime startA, LocalDateTime endA, LocalDateTime startB, LocalDateTime endB) {
        return startA.isBefore(endB) && endA.isAfter(startB);
    }

    private boolean hasBlockOverlap(List<BlockedPeriod> blocks, LocalDateTime start, LocalDateTime end) {
        return blocks.stream().anyMatch(b -> intervalsOverlap(start, end, b.getStartAt(), b.getEndAt()));
    }

    private boolean hasBookingOverlap(List<Booking> bookings, LocalDateTime start, LocalDateTime end) {
        return bookings.stream().anyMatch(bk -> intervalsOverlap(start, end, bk.getStartAt(), bk.getEndAt()));
    }

    public record OperatingWindow(LocalTime openTime, LocalTime closeTime, boolean closed) {
    }
}