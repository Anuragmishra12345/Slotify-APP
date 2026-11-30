// File: dto/BookingResponse.java
package com.anurag.booking_service.dto;

import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.entity.BookingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingResponse {
    private Long id;
    private String bookingReference;
    private Long customerId;
    private String customerName;
    private String customerEmail;
    private Long venueId;
    private String venueName;
    private Long resourceId;
    private String resourceName;
    private String sportName;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private BigDecimal amount;
    private BookingStatus status;
    private LocalDateTime createdAt;

    public static BookingResponse fromEntity(Booking booking) {
        return BookingResponse.builder()
                .id(booking.getId())
                .bookingReference(booking.getBookingReference())
                .customerId(booking.getCustomerId())
                .venueId(booking.getVenueId())
                .venueName(booking.getVenueName())
                .resourceId(booking.getResourceId())
                .resourceName(booking.getResourceName())
                .sportName(booking.getSportName())
                .startAt(booking.getStartAt())
                .endAt(booking.getEndAt())
                .amount(booking.getAmount())
                .status(booking.getStatus())
                .createdAt(booking.getCreatedAt())
                .build();
    }
}