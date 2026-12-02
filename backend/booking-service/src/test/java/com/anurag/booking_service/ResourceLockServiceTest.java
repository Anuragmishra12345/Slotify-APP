package com.anurag.booking_service;

import com.anurag.booking_service.entity.ResourceLock;
import com.anurag.booking_service.repository.ResourceLockRepository;
import com.anurag.booking_service.service.ResourceLockService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ResourceLockServiceTest {

    @Mock
    private ResourceLockRepository resourceLockRepository;

    private ResourceLockService resourceLockService;

    private final Clock clock = Clock.fixed(
            Instant.parse("2026-12-02T04:30:00Z"),
            ZoneId.of("Asia/Kolkata")
    );

    @BeforeEach
    void setUp() {
        resourceLockService = new ResourceLockService(
                resourceLockRepository,
                clock
        );
    }

    @Test
    void acquireResourceLock_InitializesAndLocksResource() {
        LocalDateTime now = LocalDateTime.now(clock);

        when(resourceLockRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.of(new ResourceLock(1L, now)));

        resourceLockService.acquireResourceLock(1L);

        var order = inOrder(resourceLockRepository);
        order.verify(resourceLockRepository).initializeLock(1L, now);
        order.verify(resourceLockRepository).findByIdForUpdate(1L);
    }

    @Test
    void acquireResourceLock_MissingLock_ThrowsException() {
        when(resourceLockRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.empty());

        assertThrows(
                IllegalStateException.class,
                () -> resourceLockService.acquireResourceLock(1L)
        );
    }
}
