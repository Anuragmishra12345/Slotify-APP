package com.anurag.booking_service.repository;

import com.anurag.booking_service.entity.ResourceLock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ResourceLockRepository extends JpaRepository<ResourceLock, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM ResourceLock r WHERE r.resourceId = :resourceId")
    Optional<ResourceLock> findByIdForUpdate(@Param("resourceId") Long resourceId);
}