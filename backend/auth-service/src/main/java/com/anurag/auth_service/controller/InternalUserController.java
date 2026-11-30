package com.anurag.auth_service.controller;

import com.anurag.auth_service.dto.UserDto;
import com.anurag.auth_service.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/internal/users")
@RequiredArgsConstructor
public class InternalUserController {

    private final AuthService authService;

    // A8: OpenFeign user lookup
    @GetMapping("/{userId}")
    public ResponseEntity<UserDto> getUserById(@PathVariable Long userId) {
        return ResponseEntity.ok(authService.getUserById(userId));
    }

    // A9: OpenFeign total user count for Admin Dashboard
    @GetMapping("/count")
    public ResponseEntity<Long> getTotalUserCount() {
        return ResponseEntity.ok(authService.getTotalUserCount());
    }
}