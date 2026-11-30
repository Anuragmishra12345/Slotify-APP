// File: dto/BlockedPeriodResponse.java
package com.anurag.booking_service.dto;

import com.anurag.booking_service.entity.BlockedPeriod;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BlockedPeriodResponse {
    private Long id;
    private Long resourceId;
    private Long venueId;
    private String resourceName;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private String reason;

    public static BlockedPeriodResponse fromEntity(BlockedPeriod entity) {
        return BlockedPeriodResponse.builder()
                .id(entity.getId())
                .resourceId(entity.getResourceId())
                .venueId(entity.getVenueId())
                .resourceName(entity.getResourceName())
                .startAt(entity.getStartAt())
                .endAt(entity.getEndAt())
                .reason(entity.getReason())
                .build();
    }
}