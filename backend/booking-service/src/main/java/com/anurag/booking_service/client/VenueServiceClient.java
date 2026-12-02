package com.anurag.booking_service.client;

import com.anurag.booking_service.dto.ExternalResourceDto;
import com.anurag.booking_service.dto.VenueStatsDto;
import com.anurag.booking_service.dto.VenueSummaryDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;

@FeignClient(
        name = "venue-service",
        url = "${app.services.venue-url}",
        configuration = FeignClientConfig.class
)
public interface VenueServiceClient {

    @GetMapping("/api/internal/resources/{resourceId}")
    ExternalResourceDto getResourceDetails(
            @PathVariable("resourceId") Long resourceId
    );

    @GetMapping("/api/internal/venues/manager/{managerId}")
    List<VenueSummaryDto> getManagerVenues(
            @PathVariable("managerId") Long managerId
    );

    @GetMapping("/api/internal/venues/stats")
    VenueStatsDto getVenueStats();
}