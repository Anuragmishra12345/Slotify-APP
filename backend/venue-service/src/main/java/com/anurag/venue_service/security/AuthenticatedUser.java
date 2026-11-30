package com.anurag.venue_service.security;

public record AuthenticatedUser(
        Long id,
        String email,
        String name,
        String role
) {
}