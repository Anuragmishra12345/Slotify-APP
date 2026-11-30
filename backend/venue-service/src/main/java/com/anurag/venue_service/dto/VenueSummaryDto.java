// File: dto/VenueSummaryDto.java
package com.anurag.venue_service.dto;

import com.anurag.venue_service.entity.VenueStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VenueSummaryDto {
    private Long id;
    private String name;
    private VenueStatus status;
}