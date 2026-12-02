package com.anurag.venue_service.service;

import com.anurag.venue_service.client.BookingServiceClient;
import com.anurag.venue_service.exception.ApiException;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookingValidationService {

    private final BookingServiceClient bookingServiceClient;

    // ==========================================
    // VALIDATE VENUE BOOKINGS
    // ==========================================

    public void ensureNoActiveVenueBookings(Long venueId) {

        if (hasActiveVenueBookings(venueId)) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "This venue has upcoming or ongoing confirmed "
                            + "bookings. Complete or cancel those "
                            + "bookings before making this change."
            );
        }
    }

    // ==========================================
    // VALIDATE RESOURCE BOOKINGS
    // ==========================================

    public void ensureNoActiveResourceBookings(Long resourceId) {

        if (hasActiveResourceBookings(resourceId)) {

            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "This resource has upcoming or ongoing confirmed "
                            + "bookings. Complete or cancel those "
                            + "bookings before making this change."
            );
        }
    }

    // ==========================================
    // CHECK VENUE BOOKINGS
    // ==========================================

    public boolean hasActiveVenueBookings(Long venueId) {

        try {

            Boolean result =
                    bookingServiceClient.hasActiveVenueBookings(
                            venueId
                    );

            return validateResponse(result);

        } catch (FeignException ex) {

            log.warn(
                    "Unable to verify bookings for venue {}. Status: {}",
                    venueId,
                    ex.status()
            );

            throw bookingServiceUnavailable();
        }
    }

    // ==========================================
    // CHECK RESOURCE BOOKINGS
    // ==========================================

    public boolean hasActiveResourceBookings(Long resourceId) {

        try {

            Boolean result =
                    bookingServiceClient.hasActiveResourceBookings(
                            resourceId
                    );

            return validateResponse(result);

        } catch (FeignException ex) {

            log.warn(
                    "Unable to verify bookings for resource {}. Status: {}",
                    resourceId,
                    ex.status()
            );

            throw bookingServiceUnavailable();
        }
    }

    // ==========================================
    // VALIDATE BOOKING SERVICE RESPONSE
    // ==========================================

    private boolean validateResponse(Boolean result) {

        if (result == null) {

            throw bookingServiceUnavailable();
        }

        return result;
    }

    // ==========================================
    // HANDLE BOOKING SERVICE UNAVAILABILITY
    // ==========================================

    private ApiException bookingServiceUnavailable() {

        return new ApiException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Unable to verify existing bookings. "
                        + "Please try again later."
        );
    }
}