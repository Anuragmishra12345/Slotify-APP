package com.anurag.booking_service.service;

import com.anurag.booking_service.client.AuthServiceClient;
import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.AdminDashboardResponse;
import com.anurag.booking_service.dto.BookingResponse;
import com.anurag.booking_service.dto.ExternalUserDto;
import com.anurag.booking_service.dto.VenueStatsDto;
import com.anurag.booking_service.entity.BookingStatus;
import com.anurag.booking_service.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminDashboardService {

    private final BookingRepository bookingRepository;
    private final VenueServiceClient venueServiceClient;
    private final AuthServiceClient authServiceClient;
    private final BookingService bookingService;

    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboardSummary() {
        VenueStatsDto venueStats = venueServiceClient.getVenueStats();
        Long totalUsers = authServiceClient.getTotalUserCount();

        Map<Long, ExternalUserDto> userCache = new HashMap<>();
        List<BookingResponse> recent = bookingRepository.findTop10ByOrderByCreatedAtDesc().stream()
                .map(b -> bookingService.enrichWithCustomerInfo(BookingResponse.fromEntity(b), userCache))
                .toList();

        return AdminDashboardResponse.builder()
                .pendingVenues(venueStats.getPendingVenues())
                .approvedVenues(venueStats.getApprovedVenues())
                .totalVenues(venueStats.getTotalVenues())
                .totalUsers(totalUsers != null ? totalUsers : 0L)
                .totalBookings(bookingRepository.count())
                .confirmedBookings(bookingRepository.countByStatus(BookingStatus.CONFIRMED))
                .recentBookings(recent)
                .build();
    }
}