package com.anurag.venue_service.dto;

import com.anurag.venue_service.entity.Resource;
import com.anurag.venue_service.entity.ResourceType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class ResourceResponse {
    private Long id;
    private Long venueId;
    private String venueName;
    private Long sportId;
    private String sportName;
    private String name;
    private ResourceType resourceType;
    private Integer capacity;
    private BigDecimal hourlyPrice;
    private Integer slotDurationMinutes;
    private boolean active;

    public static ResourceResponse fromEntity(Resource resource) {
        return ResourceResponse.builder()
                .id(resource.getId())
                .venueId(resource.getVenue().getId())
                .venueName(resource.getVenue().getName())
                .sportId(resource.getSport().getId())
                .sportName(resource.getSport().getName())
                .name(resource.getName())
                .resourceType(resource.getResourceType())
                .capacity(resource.getCapacity())
                .hourlyPrice(resource.getHourlyPrice())
                .slotDurationMinutes(resource.getSlotDurationMinutes())
                .active(resource.isActive())
                .build();
    }
}