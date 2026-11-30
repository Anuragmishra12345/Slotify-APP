// File: dto/UpdateBookingStatusRequest.java
package com.anurag.booking_service.dto;

import com.anurag.booking_service.entity.BookingStatus;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class UpdateBookingStatusRequest {

    @NotNull(message = "Target status is required (COMPLETED, NO_SHOW, CANCELLED)")
    private BookingStatus status;
}