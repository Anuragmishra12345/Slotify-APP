package com.anurag.venue_service.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(
        name = "booking-service",
        url = "${app.services.booking-url}",
        configuration = FeignClientConfig.class
)
public interface BookingServiceClient {

    // Check whether a venue has upcoming
    // or ongoing confirmed bookings.
    @GetMapping(
            "/api/internal/bookings/venues/{venueId}/has-active"
    )
    Boolean hasActiveVenueBookings(
            @PathVariable("venueId") Long venueId
    );

    // Check whether a resource has upcoming
    // or ongoing confirmed bookings.
    @GetMapping(
            "/api/internal/bookings/resources/{resourceId}/has-active"
    )
    Boolean hasActiveResourceBookings(
            @PathVariable("resourceId") Long resourceId
    );
}