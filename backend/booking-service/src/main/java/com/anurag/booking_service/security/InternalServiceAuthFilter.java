package com.anurag.booking_service.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication
        .UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority
        .SimpleGrantedAuthority;
import org.springframework.security.core.context
        .SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

public class InternalServiceAuthFilter
        extends OncePerRequestFilter {

    private final String internalApiKey;

    public InternalServiceAuthFilter(String internalApiKey) {

        if (internalApiKey == null || internalApiKey.isBlank()) {
            throw new IllegalArgumentException(
                    "Internal API key must not be empty"
            );
        }

        this.internalApiKey = internalApiKey;
    }

    @Override
    protected boolean shouldNotFilter(
            HttpServletRequest request) {

        String path = request.getRequestURI()
                .substring(request.getContextPath().length());

        return !(path.equals("/api/internal")
                || path.startsWith("/api/internal/"));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String receivedKey =
                request.getHeader("X-Internal-API-Key");

        if (receivedKey == null ||
                !MessageDigest.isEqual(
                        internalApiKey.getBytes(
                                StandardCharsets.UTF_8),
                        receivedKey.getBytes(
                                StandardCharsets.UTF_8)
                )) {

            SecurityContextHolder.clearContext();

            response.setStatus(
                    HttpServletResponse.SC_UNAUTHORIZED
            );

            response.setContentType("application/json");

            response.getWriter().write(
                    """
                    {
                        "status": 401,
                        "error": "Unauthorized",
                        "message": "Invalid internal API key"
                    }
                    """
            );

            return;
        }

        var authentication =
                new UsernamePasswordAuthenticationToken(
                        "internal-service",
                        null,
                        List.of(
                                new SimpleGrantedAuthority(
                                        "ROLE_INTERNAL_SERVICE"
                                )
                        )
                );

        var context =
                SecurityContextHolder.createEmptyContext();

        context.setAuthentication(authentication);

        SecurityContextHolder.setContext(context);

        filterChain.doFilter(request, response);
    }
}