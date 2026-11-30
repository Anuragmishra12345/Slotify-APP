// File: dto/CreateBookingRequest.java
package com.anurag.booking_service.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class CreateBookingRequest {

    @NotNull(message = "Resource ID is required")
    private Long resourceId;

    @NotNull(message = "Booking start time is required")
    private LocalDateTime startAt;

    @NotNull(message = "Booking end time is required")
    private LocalDateTime endAt;
}