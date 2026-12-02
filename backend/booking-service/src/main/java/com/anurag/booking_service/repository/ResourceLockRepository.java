package com.anurag.booking_service.repository;

import com.anurag.booking_service.entity.ResourceLock;
import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface ResourceLockRepository
        extends JpaRepository<ResourceLock, Long> {

    // Existing method preserved
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT r FROM ResourceLock r
            WHERE r.resourceId = :resourceId
            """)
    Optional<ResourceLock> findByIdForUpdate(
            @Param("resourceId") Long resourceId
    );

    // New method
    @Modifying
    @Query(value = """
            INSERT INTO resource_locks
                (resource_id, updated_at)
            VALUES
                (:resourceId, :updatedAt)
            ON DUPLICATE KEY UPDATE
                updated_at = :updatedAt
            """, nativeQuery = true)
    int initializeLock(
            @Param("resourceId") Long resourceId,
            @Param("updatedAt") LocalDateTime updatedAt
    );
}