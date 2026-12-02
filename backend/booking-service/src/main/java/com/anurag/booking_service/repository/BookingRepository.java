package com.anurag.booking_service.repository;

import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.entity.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import java.util.Optional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT b FROM Booking b
        WHERE b.id = :bookingId
        """)
    Optional<Booking> findByIdForUpdate(
            @Param("bookingId") Long bookingId
    );

    @Query("""
            SELECT COUNT(b) > 0 FROM Booking b
            WHERE b.resourceId = :resourceId
              AND b.status = com.anurag.booking_service.entity.BookingStatus.CONFIRMED
              AND b.startAt < :endAt
              AND b.endAt > :startAt
            """)
    boolean existsOverlappingConfirmedBooking(
            @Param("resourceId") Long resourceId,
            @Param("startAt") LocalDateTime startAt,
            @Param("endAt") LocalDateTime endAt);

    @Query("""
            SELECT b FROM Booking b
            WHERE b.resourceId = :resourceId
              AND b.status = com.anurag.booking_service.entity.BookingStatus.CONFIRMED
              AND b.startAt < :dayEnd
              AND b.endAt > :dayStart
            ORDER BY b.startAt ASC
            """)
    List<Booking> findConfirmedBookingsForResourceBetween(
            @Param("resourceId") Long resourceId,
            @Param("dayStart") LocalDateTime dayStart,
            @Param("dayEnd") LocalDateTime dayEnd);

    List<Booking> findByCustomerIdOrderByStartAtDesc(Long customerId);

    @Query("""
            SELECT b FROM Booking b
            WHERE b.venueId IN :venueIds
              AND (:status IS NULL OR b.status = :status)
              AND (:dayStart IS NULL OR (b.startAt >= :dayStart AND b.startAt < :dayEnd))
            ORDER BY b.startAt DESC
            """)
    List<Booking> findManagerBookings(
            @Param("venueIds") Collection<Long> venueIds,
            @Param("status") BookingStatus status,
            @Param("dayStart") LocalDateTime dayStart,
            @Param("dayEnd") LocalDateTime dayEnd);

    long countByStatus(BookingStatus status);

    List<Booking> findTop10ByOrderByCreatedAtDesc();

    boolean existsByVenueIdAndStatusAndEndAtAfter(
            Long venueId,
            BookingStatus status,
            LocalDateTime endAt
    );

    boolean existsByResourceIdAndStatusAndEndAtAfter(
            Long resourceId,
            BookingStatus status,
            LocalDateTime endAt
    );
}