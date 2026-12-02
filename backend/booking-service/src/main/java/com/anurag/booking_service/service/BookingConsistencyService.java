package com.anurag.booking_service.service;

import com.anurag.booking_service.entity.BookingStatus;
import com.anurag.booking_service.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class BookingConsistencyService {

    private final BookingRepository bookingRepository;
    private final Clock clock;

    @Transactional(readOnly = true)
    public boolean hasActiveVenueBookings(Long venueId) {

        return bookingRepository
                .existsByVenueIdAndStatusAndEndAtAfter(
                        venueId,
                        BookingStatus.CONFIRMED,
                        LocalDateTime.now(clock)
                );
    }

    @Transactional(readOnly = true)
    public boolean hasActiveResourceBookings(Long resourceId) {

        return bookingRepository
                .existsByResourceIdAndStatusAndEndAtAfter(
                        resourceId,
                        BookingStatus.CONFIRMED,
                        LocalDateTime.now(clock)
                );
    }
}