// File: dto/AvailabilityResponse.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AvailabilityResponse {
    private Long resourceId;
    private String resourceName;
    private Long venueId;
    private String venueName;
    private String sportName;
    private LocalDate date;
    private List<SlotDto> slots;
}