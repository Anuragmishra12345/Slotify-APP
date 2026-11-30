package com.anurag.venue_service.controller;

import com.anurag.venue_service.dto.InternalResourceDetailsDto;
import com.anurag.venue_service.dto.VenueStatsDto;
import com.anurag.venue_service.dto.VenueSummaryDto;
import com.anurag.venue_service.service.ResourceService;
import com.anurag.venue_service.service.VenueService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/internal")
@RequiredArgsConstructor
public class InternalVenueController {

    private final ResourceService resourceService;
    private final VenueService venueService;

    // V17: Resource + venue + schedule details for booking-service
    @GetMapping("/resources/{resourceId}")
    public ResponseEntity<InternalResourceDetailsDto> getResourceDetails(@PathVariable Long resourceId) {
        return ResponseEntity.ok(resourceService.getInternalResourceDetails(resourceId));
    }

    // V18: Manager's owned venue summaries
    @GetMapping("/venues/manager/{managerId}")
    public ResponseEntity<List<VenueSummaryDto>> getManagerVenues(@PathVariable Long managerId) {
        return ResponseEntity.ok(venueService.getManagerVenueSummaries(managerId));
    }

    // V19: Venue counts for Admin Dashboard
    @GetMapping("/venues/stats")
    public ResponseEntity<VenueStatsDto> getVenueStats() {
        return ResponseEntity.ok(venueService.getVenueStats());
    }
}