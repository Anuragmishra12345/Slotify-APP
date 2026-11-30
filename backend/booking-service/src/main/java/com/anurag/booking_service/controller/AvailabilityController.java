package com.anurag.booking_service.controller;

import com.anurag.booking_service.dto.AvailabilityResponse;
import com.anurag.booking_service.service.AvailabilityService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/resources")
@RequiredArgsConstructor
public class AvailabilityController {

    private final AvailabilityService availabilityService;

    // B1: Public date-wise slot availability
    @GetMapping("/{resourceId}/availability")
    public ResponseEntity<AvailabilityResponse> getAvailability(
            @PathVariable Long resourceId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(availabilityService.getResourceAvailability(resourceId, date));
    }
}