// File: dto/ExternalResourceDto.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExternalResourceDto {
    private Long resourceId;
    private String resourceName;
    private String resourceType;
    private Integer capacity;
    private BigDecimal hourlyPrice;
    private Integer slotDurationMinutes;
    private boolean resourceActive;

    private Long sportId;
    private String sportName;

    private Long venueId;
    private String venueName;
    private String venueStatus;
    private Long managerId;
    private LocalTime defaultOpeningTime;
    private LocalTime defaultClosingTime;
    private List<OperatingHourItem> operatingHours;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OperatingHourItem {
        private DayOfWeek dayOfWeek;
        private LocalTime openTime;
        private LocalTime closeTime;
        private boolean closed;
    }
}