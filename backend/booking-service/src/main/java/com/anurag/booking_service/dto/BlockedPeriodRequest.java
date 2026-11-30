// File: dto/BlockedPeriodRequest.java
package com.anurag.booking_service.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class BlockedPeriodRequest {

    @NotNull(message = "Block start time is required")
    private LocalDateTime startAt;

    @NotNull(message = "Block end time is required")
    private LocalDateTime endAt;

    private String reason;
}