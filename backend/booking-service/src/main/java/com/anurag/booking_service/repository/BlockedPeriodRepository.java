package com.anurag.booking_service.repository;

import com.anurag.booking_service.entity.BlockedPeriod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface BlockedPeriodRepository extends JpaRepository<BlockedPeriod, Long> {

    @Query("""
            SELECT COUNT(b) > 0 FROM BlockedPeriod b
            WHERE b.resourceId = :resourceId
              AND b.startAt < :endAt
              AND b.endAt > :startAt
            """)
    boolean existsOverlappingBlock(
            @Param("resourceId") Long resourceId,
            @Param("startAt") LocalDateTime startAt,
            @Param("endAt") LocalDateTime endAt);

    @Query("""
            SELECT b FROM BlockedPeriod b
            WHERE b.resourceId = :resourceId
              AND b.startAt < :dayEnd
              AND b.endAt > :dayStart
            ORDER BY b.startAt ASC
            """)
    List<BlockedPeriod> findBlocksForResourceBetween(
            @Param("resourceId") Long resourceId,
            @Param("dayStart") LocalDateTime dayStart,
            @Param("dayEnd") LocalDateTime dayEnd);

    List<BlockedPeriod> findByVenueIdOrderByStartAtDesc(Long venueId);
}