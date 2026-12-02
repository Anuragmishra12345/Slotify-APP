package com.anurag.booking_service.service;

import com.anurag.booking_service.repository.ResourceLockRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class ResourceLockService {

    private final ResourceLockRepository resourceLockRepository;
    private final Clock clock;

    @Transactional(propagation = Propagation.MANDATORY)
    public void acquireResourceLock(Long resourceId) {

        resourceLockRepository.initializeLock(
                resourceId,
                LocalDateTime.now(clock)
        );

        resourceLockRepository.findByIdForUpdate(resourceId)
                .orElseThrow(() ->
                        new IllegalStateException(
                                "Unable to acquire resource lock: "
                                        + resourceId
                        )
                );
    }
}