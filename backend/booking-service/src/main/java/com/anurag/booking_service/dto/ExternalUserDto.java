// File: dto/ExternalUserDto.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ExternalUserDto {
    private Long id;
    private String name;
    private String email;
    private String phone;
    private String role;
}