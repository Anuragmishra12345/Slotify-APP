package com.anurag.booking_service.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "resource_locks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ResourceLock {

    @Id
    @Column(name = "resource_id")
    private Long resourceId;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}