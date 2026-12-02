package com.anurag.venue_service.controller;

import com.anurag.venue_service.dto.RejectVenueRequest;
import com.anurag.venue_service.dto.VenueResponse;
import com.anurag.venue_service.entity.VenueStatus;
import com.anurag.venue_service.entity.VenueImage;
import com.anurag.venue_service.service.VenueService;
import com.anurag.venue_service.service.ImageUploadService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.http.HttpHeaders;
import org.springframework.http.CacheControl;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/venues")
@RequiredArgsConstructor
public class AdminVenueController {

    private final VenueService venueService;
    private final ImageUploadService imageUploadService;

    // V13: List all venues or filter by status
    @GetMapping
    public ResponseEntity<List<VenueResponse>> getVenues(
            @RequestParam(required = false) VenueStatus status) {

        return ResponseEntity.ok(
                venueService.getAdminVenues(status)
        );
    }

    // V14: Approve venue
    @PatchMapping("/{venueId}/approve")
    public ResponseEntity<VenueResponse> approveVenue(
            @PathVariable Long venueId) {

        return ResponseEntity.ok(
                venueService.approveVenue(venueId)
        );
    }

    // V15: Reject venue
    @PatchMapping("/{venueId}/reject")
    public ResponseEntity<VenueResponse> rejectVenue(
            @PathVariable Long venueId,
            @RequestBody(required = false) RejectVenueRequest request) {

        String reason = (request != null)
                ? request.getReason()
                : null;

        return ResponseEntity.ok(
                venueService.rejectVenue(venueId, reason)
        );
    }

    // V16: Suspend venue
    @PatchMapping("/{venueId}/suspend")
    public ResponseEntity<VenueResponse> suspendVenue(
            @PathVariable Long venueId,
            @RequestBody(required = false) RejectVenueRequest request) {

        String reason = (request != null)
                ? request.getReason()
                : null;

        return ResponseEntity.ok(
                venueService.suspendVenue(venueId, reason)
        );
    }

    // ==========================================
    // ADMIN VENUE IMAGE PREVIEW
    // ==========================================

    @GetMapping("/{venueId}/image")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> getVenueImage(
            @PathVariable Long venueId) {

        VenueImage image =
                imageUploadService.getAdminImage(venueId);

        byte[] imageData = image.getImageData();

        return ResponseEntity.ok()
                .contentType(
                        MediaType.parseMediaType(
                                image.getContentType()
                        )
                )
                .contentLength(imageData.length)
                .cacheControl(CacheControl.noStore())
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "inline"
                )
                .header(
                        "X-Content-Type-Options",
                        "nosniff"
                )
                .body(imageData);
    }
}