package com.anurag.booking_service.controller;

import com.anurag.booking_service.dto.*;
import com.anurag.booking_service.entity.BookingStatus;
import com.anurag.booking_service.security.AuthenticatedUser;
import com.anurag.booking_service.service.BlockedPeriodService;
import com.anurag.booking_service.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/manager")
@RequiredArgsConstructor
public class ManagerBookingController {

    private final BlockedPeriodService blockedPeriodService;
    private final BookingService bookingService;

    // B2: Create blocked maintenance period
    @PostMapping("/resources/{resourceId}/blocked-periods")
    public ResponseEntity<BlockedPeriodResponse> createBlockedPeriod(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long resourceId,
            @Valid @RequestBody BlockedPeriodRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(blockedPeriodService.createBlockedPeriod(currentUser.id(), resourceId, request));
    }

    // B3: List blocked periods for a manager's venue
    @GetMapping("/venues/{venueId}/blocked-periods")
    public ResponseEntity<List<BlockedPeriodResponse>> getVenueBlockedPeriods(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId) {
        return ResponseEntity.ok(blockedPeriodService.getBlockedPeriodsForVenue(currentUser.id(), venueId));
    }

    // B4: Remove blocked period
    @DeleteMapping("/blocked-periods/{id}")
    public ResponseEntity<Void> deleteBlockedPeriod(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long id) {
        blockedPeriodService.deleteBlockedPeriod(currentUser.id(), id);
        return ResponseEntity.noContent().build();
    }

    // B9: List bookings for manager's venues
    @GetMapping("/bookings")
    public ResponseEntity<List<BookingResponse>> getManagerBookings(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) Long venueId,
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(bookingService.getManagerBookings(currentUser.id(), venueId, status, date));
    }

    // B10: Update operational status (COMPLETED, NO_SHOW, CANCELLED)
    @PatchMapping("/bookings/{bookingId}/status")
    public ResponseEntity<BookingResponse> updateBookingStatus(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long bookingId,
            @Valid @RequestBody UpdateBookingStatusRequest request) {
        return ResponseEntity.ok(
                bookingService.updateBookingStatusByManager(currentUser.id(), bookingId, request.getStatus()));
    }
}