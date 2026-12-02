package com.anurag.venue_service.controller;

import com.anurag.venue_service.dto.ResourceResponse;
import com.anurag.venue_service.dto.SportDto;
import com.anurag.venue_service.dto.VenueResponse;
import com.anurag.venue_service.service.ResourceService;
import com.anurag.venue_service.service.VenueService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.anurag.venue_service.entity.VenueImage;
import com.anurag.venue_service.service.ImageUploadService;
import org.springframework.http.MediaType;
import org.springframework.http.HttpHeaders;
import org.springframework.http.CacheControl;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PublicVenueController {

    private final VenueService venueService;
    private final ResourceService resourceService;
    private final ImageUploadService imageUploadService;

    // V1: List all sports
    @GetMapping("/sports")
    public ResponseEntity<List<SportDto>> getAllSports() {
        return ResponseEntity.ok(venueService.getAllSports());
    }

    // Retrieve image of an approved venue

    @GetMapping("/venues/{venueId}/image")
    public ResponseEntity<byte[]> getVenueImage(
            @PathVariable Long venueId) {

        VenueImage image =
                imageUploadService.getPublicImage(venueId);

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

    // V2: Browse & filter APPROVED venues
    @GetMapping("/venues")
    public ResponseEntity<List<VenueResponse>> searchVenues(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) Long sportId,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(venueService.searchApprovedVenues(city, sportId, search));
    }

    // V3: Get approved venue details
    @GetMapping("/venues/{venueId}")
    public ResponseEntity<VenueResponse> getVenueDetails(@PathVariable Long venueId) {
        return ResponseEntity.ok(venueService.getApprovedVenueById(venueId));
    }

    // V4: List active bookable courts/grounds for approved venue
    @GetMapping("/venues/{venueId}/resources")
    public ResponseEntity<List<ResourceResponse>> getVenueResources(@PathVariable Long venueId) {
        return ResponseEntity.ok(resourceService.getPublicResourcesByVenue(venueId));
    }
}