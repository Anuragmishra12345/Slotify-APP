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
import com.anurag.venue_service.entity.VenueImage;
import com.anurag.venue_service.service.ImageUploadService;
import org.springframework.http.MediaType;
import org.springframework.http.HttpHeaders;
import org.springframework.http.CacheControl;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/manager")
@RequiredArgsConstructor
public class ManagerVenueController {

    private final VenueService venueService;
    private final ResourceService resourceService;

    private final ImageUploadService imageUploadService;

    // V5: Create venue (PENDING)
    @PostMapping("/venues")
    public ResponseEntity<VenueResponse> createVenue(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody VenueRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(venueService.createVenue(currentUser.id(), request));
    }

    // Upload or replace venue image

    @PostMapping(
            value = "/venues/{venueId}/image",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<ImageUploadResponse> uploadVenueImage(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId,
            @RequestParam("file") MultipartFile file) {

        return ResponseEntity.ok(
                imageUploadService.uploadImage(
                        currentUser.id(),
                        venueId,
                        file
                )
        );
    }

    // Preview uploaded image, including pending venues

    @GetMapping("/venues/{venueId}/image")
    public ResponseEntity<byte[]> getManagerVenueImage(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId) {

        VenueImage image = imageUploadService.getManagerImage(
                currentUser.id(),
                venueId
        );

        return ResponseEntity.ok()
                .contentType(
                        MediaType.parseMediaType(
                                image.getContentType()
                        )
                )
                .contentLength(image.getFileSize())
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(image.getImageData());
    }

    // Delete uploaded venue image

    @DeleteMapping("/venues/{venueId}/image")
    public ResponseEntity<Void> deleteVenueImage(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable Long venueId) {

        imageUploadService.deleteImage(
                currentUser.id(),
                venueId
        );

        return ResponseEntity.noContent().build();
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