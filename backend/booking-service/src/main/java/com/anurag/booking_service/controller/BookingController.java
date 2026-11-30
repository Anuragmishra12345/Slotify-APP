package com.anurag.booking_service.controller;

import com.anurag.booking_service.dto.BookingResponse;
import com.anurag.booking_service.dto.CreateBookingRequest;
import com.anurag.booking_service.security.AuthenticatedUser;
import com.anurag.booking_service.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    // B5: Customer creates booking (with pessimistic lock & overlap check)
    @PostMapping
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<BookingResponse> createBooking(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody CreateBookingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingService.createBooking(currentUser.id(), request));
    }

    // B6: Customer's own bookings (ALL | UPCOMING | PAST | CANCELLED)
    @GetMapping("/my")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<List<BookingResponse>> getMyBookings(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false, defaultValue = "ALL") String filter) {
        return ResponseEntity.ok(bookingService.getMyBookings(currentUser.id(), filter));
    }

    // B7: Single booking details
    @GetMapping("/{bookingId}")
    public ResponseEntity<BookingResponse> getBookingById(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long bookingId) {
        return ResponseEntity.ok(bookingService.getBookingById(currentUser, bookingId));
    }

    // B8: Cancel booking (customer cutoff enforced; manager exempt)
    @PatchMapping("/{bookingId}/cancel")
    public ResponseEntity<BookingResponse> cancelBooking(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long bookingId) {
        return ResponseEntity.ok(bookingService.cancelBooking(currentUser, bookingId));
    }
}