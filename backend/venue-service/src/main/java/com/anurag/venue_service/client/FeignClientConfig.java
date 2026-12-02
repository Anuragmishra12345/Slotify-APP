package com.anurag.venue_service.client;

import feign.RequestInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;

public class FeignClientConfig {

    @Bean
    public RequestInterceptor internalApiKeyInterceptor(
            @Value("${app.internal.api-key}")
            String internalApiKey) {

        if (internalApiKey == null || internalApiKey.isBlank()) {
            throw new IllegalArgumentException(
                    "Internal API key must not be empty"
            );
        }

        return requestTemplate -> {

            requestTemplate.header(
                    "X-Internal-API-Key",
                    internalApiKey
            );
        };
    }
}