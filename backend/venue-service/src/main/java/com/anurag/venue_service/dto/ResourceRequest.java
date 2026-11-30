package com.anurag.venue_service.dto;

import com.anurag.venue_service.entity.ResourceType;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class ResourceRequest {

    @NotNull(message = "Sport ID is required")
    private Long sportId;

    @NotBlank(message = "Resource name is required (e.g., Badminton Court 1)")
    @Size(max = 100)
    private String name;

    @NotNull(message = "Resource type is required (COURT, GROUND, LANE, TURF, TABLE)")
    private ResourceType resourceType;

    @NotNull(message = "Capacity is required")
    @Min(value = 1, message = "Capacity must be at least 1")
    private Integer capacity;

    @NotNull(message = "Hourly price is required")
    @DecimalMin(value = "0.01", message = "Hourly price must be greater than 0")
    private BigDecimal hourlyPrice;

    @Min(value = 30, message = "Slot duration must be at least 30 minutes")
    @Max(value = 240, message = "Slot duration cannot exceed 240 minutes")
    private Integer slotDurationMinutes = 60;
}