package com.anurag.booking_service.service;

import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.BlockedPeriodRequest;
import com.anurag.booking_service.dto.BlockedPeriodResponse;
import com.anurag.booking_service.dto.ExternalResourceDto;
import com.anurag.booking_service.dto.VenueSummaryDto;
import com.anurag.booking_service.entity.BlockedPeriod;
import com.anurag.booking_service.exception.ApiException;
import com.anurag.booking_service.repository.BlockedPeriodRepository;
import com.anurag.booking_service.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class BlockedPeriodService {

    private final BlockedPeriodRepository blockedPeriodRepository;
    private final BookingRepository bookingRepository;
    private final VenueServiceClient venueServiceClient;

    @Transactional
    public BlockedPeriodResponse createBlockedPeriod(
            Long managerId, Long resourceId, BlockedPeriodRequest request) {
        if (!request.getEndAt().isAfter(request.getStartAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Block end time must be after start time");
        }

        ExternalResourceDto resource = venueServiceClient.getResourceDetails(resourceId);
        if (!resource.getManagerId().equals(managerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only block schedules for your own venues");
        }

        if (bookingRepository.existsOverlappingConfirmedBooking(resourceId, request.getStartAt(), request.getEndAt())) {
            throw new ApiException(HttpStatus.CONFLICT, "Cannot block this period because a confirmed booking already exists");
        }

        BlockedPeriod period = BlockedPeriod.builder()
                .resourceId(resourceId)
                .venueId(resource.getVenueId())
                .resourceName(resource.getResourceName())
                .startAt(request.getStartAt())
                .endAt(request.getEndAt())
                .reason(request.getReason() != null && !request.getReason().isBlank()
                        ? request.getReason().trim()
                        : "Maintenance / Unavailable")
                .build();

        return BlockedPeriodResponse.fromEntity(blockedPeriodRepository.save(period));
    }

    @Transactional(readOnly = true)
    public List<BlockedPeriodResponse> getBlockedPeriodsForVenue(Long managerId, Long venueId) {
        List<VenueSummaryDto> ownedVenues = venueServiceClient.getManagerVenues(managerId);
        boolean ownsVenue = ownedVenues.stream().anyMatch(v -> v.getId().equals(venueId));
        if (!ownsVenue) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only view blocked periods for your own venues");
        }

        return blockedPeriodRepository.findByVenueIdOrderByStartAtDesc(venueId)
                .stream()
                .map(BlockedPeriodResponse::fromEntity)
                .toList();
    }

    @Transactional
    public void deleteBlockedPeriod(Long managerId, Long blockId) {
        BlockedPeriod period = blockedPeriodRepository.findById(blockId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Blocked period not found"));

        List<VenueSummaryDto> ownedVenues = venueServiceClient.getManagerVenues(managerId);
        boolean ownsVenue = ownedVenues.stream().anyMatch(v -> v.getId().equals(period.getVenueId()));
        if (!ownsVenue) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only remove blocked periods from your own venues");
        }

        blockedPeriodRepository.delete(period);
    }
}