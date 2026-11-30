package com.anurag.auth_service.security;

import com.anurag.auth_service.entity.Role;

public record AuthenticatedUser(
        Long id,
        String email,
        String name,
        Role role
) {
}