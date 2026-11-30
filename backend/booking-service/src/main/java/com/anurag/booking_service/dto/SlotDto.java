// File: dto/SlotDto.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SlotDto {
    private LocalTime start;
    private LocalTime end;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private boolean available;
    private String unavailableReason;
    private BigDecimal price;
}