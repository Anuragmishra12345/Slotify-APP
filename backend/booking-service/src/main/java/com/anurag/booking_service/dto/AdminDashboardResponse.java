// File: dto/AdminDashboardResponse.java
package com.anurag.booking_service.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminDashboardResponse {
    private long pendingVenues;
    private long approvedVenues;
    private long totalVenues;
    private long totalUsers;
    private long totalBookings;
    private long confirmedBookings;
    private List<BookingResponse> recentBookings;
}