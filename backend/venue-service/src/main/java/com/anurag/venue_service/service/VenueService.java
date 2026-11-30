package com.anurag.venue_service.service;

import com.anurag.venue_service.dto.*;
import com.anurag.venue_service.entity.OperatingHour;
import com.anurag.venue_service.entity.Sport;
import com.anurag.venue_service.entity.Venue;
import com.anurag.venue_service.entity.VenueStatus;
import com.anurag.venue_service.exception.ApiException;
import com.anurag.venue_service.repository.SportRepository;
import com.anurag.venue_service.repository.VenueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class VenueService {

    private final VenueRepository venueRepository;
    private final SportRepository sportRepository;

    @Transactional(readOnly = true)
    public List<SportDto> getAllSports() {
        return sportRepository.findAllByOrderByNameAsc()
                .stream()
                .map(SportDto::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VenueResponse> searchApprovedVenues(String city, Long sportId, String search) {
        return venueRepository.searchApprovedVenues(city, sportId, search)
                .stream()
                .map(VenueResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public VenueResponse getApprovedVenueById(Long venueId) {
        Venue venue = venueRepository.findByIdAndStatus(venueId, VenueStatus.APPROVED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sports venue not found"));
        return VenueResponse.fromEntity(venue);
    }

    @Transactional
    public VenueResponse createVenue(Long managerId, VenueRequest request) {
        validateTimeRange(request.getOpeningTime(), request.getClosingTime());
        Set<Sport> sports = resolveSports(request.getSportIds());

        Venue venue = Venue.builder()
                .managerId(managerId)
                .name(request.getName().trim())
                .description(request.getDescription())
                .address(request.getAddress().trim())
                .city(request.getCity().trim())
                .mapUrl(request.getMapUrl())
                .imageUrl(request.getImageUrl())
                .rules(request.getRules())
                .status(VenueStatus.PENDING)
                .openingTime(request.getOpeningTime())
                .closingTime(request.getClosingTime())
                .sports(sports)
                .build();

        // Automatically initialize 7-day operating hours from default opening/closing times
        for (DayOfWeek day : DayOfWeek.values()) {
            venue.getOperatingHours().add(OperatingHour.builder()
                    .venue(venue)
                    .dayOfWeek(day)
                    .openTime(request.getOpeningTime())
                    .closeTime(request.getClosingTime())
                    .closed(false)
                    .build());
        }

        return VenueResponse.fromEntity(venueRepository.save(venue));
    }

    @Transactional(readOnly = true)
    public List<VenueResponse> getManagerVenues(Long managerId) {
        return venueRepository.findByManagerIdOrderByCreatedAtDesc(managerId)
                .stream()
                .map(VenueResponse::fromEntity)
                .toList();
    }

    @Transactional
    public VenueResponse updateVenue(Long managerId, Long venueId, VenueRequest request) {
        Venue venue = getOwnedVenue(managerId, venueId);
        validateTimeRange(request.getOpeningTime(), request.getClosingTime());
        Set<Sport> sports = resolveSports(request.getSportIds());

        venue.setName(request.getName().trim());
        venue.setDescription(request.getDescription());
        venue.setAddress(request.getAddress().trim());
        venue.setCity(request.getCity().trim());
        venue.setMapUrl(request.getMapUrl());
        venue.setImageUrl(request.getImageUrl());
        venue.setRules(request.getRules());
        venue.setOpeningTime(request.getOpeningTime());
        venue.setClosingTime(request.getClosingTime());
        venue.setSports(sports);

        // If previously rejected, editing resubmits for admin review
        if (venue.getStatus() == VenueStatus.REJECTED) {
            venue.setStatus(VenueStatus.PENDING);
            venue.setRejectionReason(null);
        }

        return VenueResponse.fromEntity(venueRepository.save(venue));
    }

    @Transactional
    public List<OperatingHourDto> updateOperatingHours(
            Long managerId, Long venueId, List<OperatingHourDto> scheduleDtos) {
        Venue venue = getOwnedVenue(managerId, venueId);

        if (scheduleDtos == null || scheduleDtos.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Weekly operating hours list cannot be empty");
        }

        Map<DayOfWeek, OperatingHour> existingByDay = venue.getOperatingHours().stream()
                .collect(Collectors.toMap(OperatingHour::getDayOfWeek, Function.identity()));

        for (OperatingHourDto dto : scheduleDtos) {
            if (!dto.isClosed()) {
                validateTimeRange(dto.getOpenTime(), dto.getCloseTime());
            }
            OperatingHour hour = existingByDay.get(dto.getDayOfWeek());
            if (hour == null) {
                hour = OperatingHour.builder()
                        .venue(venue)
                        .dayOfWeek(dto.getDayOfWeek())
                        .build();
                venue.getOperatingHours().add(hour);
                existingByDay.put(dto.getDayOfWeek(), hour);
            }
            hour.setOpenTime(dto.getOpenTime());
            hour.setCloseTime(dto.getCloseTime());
            hour.setClosed(dto.isClosed());
        }

        Venue saved = venueRepository.save(venue);
        return saved.getOperatingHours().stream()
                .sorted(Comparator.comparing(h -> h.getDayOfWeek().getValue()))
                .map(OperatingHourDto::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VenueResponse> getAdminVenues(VenueStatus status) {
        List<Venue> venues = (status != null)
                ? venueRepository.findByStatusOrderByCreatedAtDesc(status)
                : venueRepository.findAllByOrderByCreatedAtDesc();
        return venues.stream().map(VenueResponse::fromEntity).toList();
    }

    @Transactional
    public VenueResponse approveVenue(Long venueId) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Venue not found"));
        venue.setStatus(VenueStatus.APPROVED);
        venue.setRejectionReason(null);
        return VenueResponse.fromEntity(venueRepository.save(venue));
    }

    @Transactional
    public VenueResponse rejectVenue(Long venueId, String reason) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Venue not found"));
        venue.setStatus(VenueStatus.REJECTED);
        venue.setRejectionReason((reason != null && !reason.isBlank()) ? reason.trim() : "Did not meet verification criteria");
        return VenueResponse.fromEntity(venueRepository.save(venue));
    }

    @Transactional
    public VenueResponse suspendVenue(Long venueId, String reason) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Venue not found"));
        venue.setStatus(VenueStatus.SUSPENDED);
        if (reason != null && !reason.isBlank()) {
            venue.setRejectionReason(reason.trim());
        }
        return VenueResponse.fromEntity(venueRepository.save(venue));
    }

    @Transactional(readOnly = true)
    public List<VenueSummaryDto> getManagerVenueSummaries(Long managerId) {
        return venueRepository.findByManagerIdOrderByCreatedAtDesc(managerId).stream()
                .map(v -> new VenueSummaryDto(v.getId(), v.getName(), v.getStatus()))
                .toList();
    }

    @Transactional(readOnly = true)
    public VenueStatsDto getVenueStats() {
        return VenueStatsDto.builder()
                .pendingVenues(venueRepository.countByStatus(VenueStatus.PENDING))
                .approvedVenues(venueRepository.countByStatus(VenueStatus.APPROVED))
                .totalVenues(venueRepository.count())
                .build();
    }

    public Venue getOwnedVenue(Long managerId, Long venueId) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Venue not found"));
        if (!venue.getManagerId().equals(managerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only manage your own venues");
        }
        return venue;
    }

    private Set<Sport> resolveSports(Set<Long> sportIds) {
        List<Sport> found = sportRepository.findAllById(sportIds);
        if (found.size() != sportIds.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "One or more selected sport IDs are invalid");
        }
        return new HashSet<>(found);
    }

    private void validateTimeRange(java.time.LocalTime open, java.time.LocalTime close) {
        if (open == null || close == null || !close.isAfter(open)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Closing time must be after opening time");
        }
    }
}