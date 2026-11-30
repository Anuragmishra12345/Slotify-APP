// File: dto/VenueStatsDto.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VenueStatsDto {
    private long pendingVenues;
    private long approvedVenues;
    private long totalVenues;
}