package com.anurag.auth_service;

import com.anurag.auth_service.dto.AuthResponse;
import com.anurag.auth_service.dto.LoginRequest;
import com.anurag.auth_service.dto.RegisterRequest;
import com.anurag.auth_service.entity.Role;
import com.anurag.auth_service.entity.User;
import com.anurag.auth_service.exception.ApiException;
import com.anurag.auth_service.repository.UserRepository;
import com.anurag.auth_service.security.JwtService;
import com.anurag.auth_service.service.AuthService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService authService;

    @Test
    void register_ValidCustomer_ReturnsTokenAndUser() {
        RegisterRequest req = new RegisterRequest();
        req.setName("Rahul Verma");
        req.setEmail("rahul@example.com");
        req.setPhone("9876543210");
        req.setPassword("secret123");
        req.setRole(Role.CUSTOMER);

        when(userRepository.existsByEmail("rahul@example.com")).thenReturn(false);
        when(passwordEncoder.encode("secret123")).thenReturn("$2a$10$hashed");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(1L);
            return u;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("mock-jwt-token");

        AuthResponse response = authService.register(req);

        assertEquals("mock-jwt-token", response.getToken());
        assertEquals("rahul@example.com", response.getUser().getEmail());
        assertEquals(Role.CUSTOMER, response.getUser().getRole());
        verify(userRepository).save(any(User.class));
    }

    @Test
    void register_DuplicateEmail_ThrowsConflict() {
        RegisterRequest req = new RegisterRequest();
        req.setName("Rahul");
        req.setEmail("rahul@example.com");
        req.setPassword("secret123");
        req.setRole(Role.CUSTOMER);

        when(userRepository.existsByEmail("rahul@example.com")).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> authService.register(req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(userRepository, never()).save(any());
    }

    @Test
    void register_AdminRole_ThrowsBadRequest() {
        RegisterRequest req = new RegisterRequest();
        req.setName("Hacker");
        req.setEmail("admin2@example.com");
        req.setPassword("secret123");
        req.setRole(Role.ADMIN);

        ApiException ex = assertThrows(ApiException.class, () -> authService.register(req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void login_ValidCredentials_ReturnsToken() {
        LoginRequest req = new LoginRequest();
        req.setEmail("admin@slotify.com");
        req.setPassword("Admin@123");

        User admin = User.builder()
                .id(1L)
                .name("Platform Admin")
                .email("admin@slotify.com")
                .passwordHash("$2a$10$encoded")
                .role(Role.ADMIN)
                .active(true)
                .build();

        when(userRepository.findByEmail("admin@slotify.com")).thenReturn(Optional.of(admin));
        when(passwordEncoder.matches("Admin@123", "$2a$10$encoded")).thenReturn(true);
        when(jwtService.generateToken(admin)).thenReturn("admin-jwt");

        AuthResponse response = authService.login(req);

        assertEquals("admin-jwt", response.getToken());
        assertEquals(Role.ADMIN, response.getUser().getRole());
    }

    @Test
    void login_WrongPassword_ThrowsUnauthorized() {
        LoginRequest req = new LoginRequest();
        req.setEmail("admin@slotify.com");
        req.setPassword("WrongPass");

        User admin = User.builder()
                .id(1L)
                .email("admin@slotify.com")
                .passwordHash("$2a$10$encoded")
                .role(Role.ADMIN)
                .active(true)
                .build();

        when(userRepository.findByEmail("admin@slotify.com")).thenReturn(Optional.of(admin));
        when(passwordEncoder.matches("WrongPass", "$2a$10$encoded")).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }
}