package com.anurag.booking_service.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "bookings", indexes = {
        @Index(name = "idx_bookings_customer_id", columnList = "customer_id"),
        @Index(name = "idx_bookings_venue_id", columnList = "venue_id"),
        @Index(name = "idx_bookings_resource_time", columnList = "resource_id, start_at, end_at"),
        @Index(name = "idx_bookings_reference", columnList = "booking_reference", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_reference", nullable = false, unique = true, length = 30)
    private String bookingReference;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(name = "resource_id", nullable = false)
    private Long resourceId;

    @Column(name = "venue_name", nullable = false, length = 150)
    private String venueName;

    @Column(name = "resource_name", nullable = false, length = 100)
    private String resourceName;

    @Column(name = "sport_name", nullable = false, length = 80)
    private String sportName;

    @Column(name = "start_at", nullable = false)
    private LocalDateTime startAt;

    @Column(name = "end_at", nullable = false)
    private LocalDateTime endAt;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private BookingStatus status = BookingStatus.CONFIRMED;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}