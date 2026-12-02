package com.anurag.booking_service.client;

import com.anurag.booking_service.dto.ExternalUserDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(
        name = "auth-service",
        url = "${app.services.auth-url}",
        configuration = FeignClientConfig.class
)
public interface AuthServiceClient {

    @GetMapping("/api/internal/users/{userId}")
    ExternalUserDto getUserById(
            @PathVariable("userId") Long userId
    );

    @GetMapping("/api/internal/users/count")
    Long getTotalUserCount();
}