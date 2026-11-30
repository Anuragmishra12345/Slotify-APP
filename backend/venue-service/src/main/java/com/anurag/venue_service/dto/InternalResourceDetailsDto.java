package com.anurag.venue_service.dto;

import com.anurag.venue_service.entity.ResourceType;
import com.anurag.venue_service.entity.VenueStatus;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;

@Data
@Builder
public class InternalResourceDetailsDto {
    private Long resourceId;
    private String resourceName;
    private ResourceType resourceType;
    private Integer capacity;
    private BigDecimal hourlyPrice;
    private Integer slotDurationMinutes;
    private boolean resourceActive;

    private Long sportId;
    private String sportName;

    private Long venueId;
    private String venueName;
    private VenueStatus venueStatus;
    private Long managerId;
    private LocalTime defaultOpeningTime;
    private LocalTime defaultClosingTime;
    private List<OperatingHourDto> operatingHours;
}