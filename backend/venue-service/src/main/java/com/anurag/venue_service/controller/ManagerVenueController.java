package com.anurag.venue_service.controller;

import com.anurag.venue_service.dto.*;
import com.anurag.venue_service.security.AuthenticatedUser;
import com.anurag.venue_service.service.ResourceService;
import com.anurag.venue_service.service.VenueService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/manager")
@RequiredArgsConstructor
public class ManagerVenueController {

    private final VenueService venueService;
    private final ResourceService resourceService;

    // V5: Create venue (PENDING)
    @PostMapping("/venues")
    public ResponseEntity<VenueResponse> createVenue(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody VenueRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(venueService.createVenue(currentUser.id(), request));
    }

    // V6: List own venues
    @GetMapping("/venues")
    public ResponseEntity<List<VenueResponse>> getMyVenues(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(venueService.getManagerVenues(currentUser.id()));
    }

    // V7: Update own venue
    @PutMapping("/venues/{venueId}")
    public ResponseEntity<VenueResponse> updateVenue(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId,
            @Valid @RequestBody VenueRequest request) {
        return ResponseEntity.ok(venueService.updateVenue(currentUser.id(), venueId, request));
    }

    // V8: Save 7-day operating hours
    @PutMapping("/venues/{venueId}/operating-hours")
    public ResponseEntity<List<OperatingHourDto>> updateOperatingHours(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId,
            @Valid @RequestBody List<OperatingHourDto> schedule) {
        return ResponseEntity.ok(venueService.updateOperatingHours(currentUser.id(), venueId, schedule));
    }

    // V9: List all resources (active + inactive) for owned venue
    @GetMapping("/venues/{venueId}/resources")
    public ResponseEntity<List<ResourceResponse>> getVenueResources(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId) {
        return ResponseEntity.ok(resourceService.getManagerResourcesByVenue(currentUser.id(), venueId));
    }

    // V10: Add resource to owned venue
    @PostMapping("/venues/{venueId}/resources")
    public ResponseEntity<ResourceResponse> addResource(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId,
            @Valid @RequestBody ResourceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(resourceService.addResource(currentUser.id(), venueId, request));
    }

    // V11: Edit owned resource
    @PutMapping("/resources/{resourceId}")
    public ResponseEntity<ResourceResponse> updateResource(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long resourceId,
            @Valid @RequestBody ResourceRequest request) {
        return ResponseEntity.ok(resourceService.updateResource(currentUser.id(), resourceId, request));
    }

    // V12: Toggle resource active/inactive
    @PatchMapping("/resources/{resourceId}/toggle-active")
    public ResponseEntity<ResourceResponse> toggleResourceActive(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long resourceId) {
        return ResponseEntity.ok(resourceService.toggleResourceActive(currentUser.id(), resourceId));
    }
}