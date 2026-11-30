// File: dto/VenueSummaryDto.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class VenueSummaryDto {
    private Long id;
    private String name;
    private String status;
}