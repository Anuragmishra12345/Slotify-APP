package com.anurag.booking_service.controller;

import com.anurag.booking_service.service.BookingConsistencyService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/internal/bookings")
public class InternalBookingController {

    private final BookingConsistencyService
            bookingConsistencyService;

    @GetMapping("/venues/{venueId}/has-active")
    public boolean hasActiveVenueBookings(
            @PathVariable Long venueId) {

        return bookingConsistencyService
                .hasActiveVenueBookings(venueId);
    }

    @GetMapping("/resources/{resourceId}/has-active")
    public boolean hasActiveResourceBookings(
            @PathVariable Long resourceId) {

        return bookingConsistencyService
                .hasActiveResourceBookings(resourceId);
    }
}