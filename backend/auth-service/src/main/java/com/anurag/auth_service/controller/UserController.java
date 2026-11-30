package com.anurag.auth_service.controller;

import com.anurag.auth_service.dto.UpdateProfileRequest;
import com.anurag.auth_service.dto.UserDto;
import com.anurag.auth_service.entity.Role;
import com.anurag.auth_service.security.AuthenticatedUser;
import com.anurag.auth_service.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class UserController {

    private final AuthService authService;

    // A5: Read own profile
    @GetMapping("/api/users/me")
    public ResponseEntity<UserDto> getProfile(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(authService.getUserById(currentUser.id()));
    }

    // A6: Update allowed profile fields
    @PatchMapping("/api/users/me")
    public ResponseEntity<UserDto> updateProfile(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(authService.updateProfile(currentUser.id(), request));
    }

    // A7: Admin user directory search & role filter
    @GetMapping("/api/admin/users")
    public ResponseEntity<List<UserDto>> listUsers(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Role role) {
        return ResponseEntity.ok(authService.searchUsers(search, role));
    }
}