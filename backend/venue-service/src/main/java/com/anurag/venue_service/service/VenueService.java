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
import java.time.LocalTime;
import com.anurag.venue_service.repository.VenueImageRepository;
import java.time.DayOfWeek;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class VenueService {

    private final VenueRepository venueRepository;
    private final SportRepository sportRepository;
    private final BookingValidationService bookingValidationService;
    private final VenueImageRepository venueImageRepository;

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
        if (request.getImageUrl() != null
                && !request.getImageUrl().isBlank()) {

            validateExternalImageUrl(
                    request.getImageUrl().trim()
            );
        }
        Set<Sport> sports = resolveSports(request.getSportIds());

        Venue venue = Venue.builder()
                .managerId(managerId)
                .name(request.getName().trim())
                .description(request.getDescription())
                .address(request.getAddress().trim())
                .city(request.getCity().trim())
                .mapUrl(request.getMapUrl())
                .imageUrl(
                        request.getImageUrl() == null
                                || request.getImageUrl().isBlank()
                                ? null
                                : request.getImageUrl().trim()
                )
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
    public VenueResponse updateVenue(
            Long managerId,
            Long venueId,
            VenueRequest request) {

        Venue venue = getOwnedVenueForUpdate(managerId, venueId);

        validateTimeRange(
                request.getOpeningTime(),
                request.getClosingTime()
        );

        Set<Sport> sports = resolveSports(request.getSportIds());

        LocalTime previousOpeningTime = venue.getOpeningTime();
        LocalTime previousClosingTime = venue.getClosingTime();

        boolean openingTimeChanged = !Objects.equals(
                previousOpeningTime,
                request.getOpeningTime()
        );

        boolean closingTimeChanged = !Objects.equals(
                previousClosingTime,
                request.getClosingTime()
        );

        boolean defaultHoursChanged =
                openingTimeChanged || closingTimeChanged;

        Set<Long> existingSportIds = venue.getSports()
                .stream()
                .map(Sport::getId)
                .collect(Collectors.toSet());

        boolean sportsChanged = !existingSportIds.equals(
                request.getSportIds()
        );

        boolean locationChanged =
                !Objects.equals(
                        venue.getAddress(),
                        request.getAddress().trim()
                )
                        || !Objects.equals(
                        venue.getCity(),
                        request.getCity().trim()
                );

        // Protect existing confirmed bookings.
        if (defaultHoursChanged
                || sportsChanged
                || locationChanged) {

            bookingValidationService
                    .ensureNoActiveVenueBookings(venueId);
        }

        // Update only weekly schedules that still follow
        // the previous default operating hours.
        // Preserve individually customized schedules.
        if (defaultHoursChanged) {

            for (OperatingHour hour : venue.getOperatingHours()) {

                boolean followsPreviousDefaults =
                        !hour.isClosed()
                                && Objects.equals(
                                hour.getOpenTime(),
                                previousOpeningTime
                        )
                                && Objects.equals(
                                hour.getCloseTime(),
                                previousClosingTime
                        );

                if (followsPreviousDefaults) {

                    hour.setOpenTime(request.getOpeningTime());
                    hour.setCloseTime(request.getClosingTime());
                }
            }
        }

        venue.setName(request.getName().trim());
        venue.setDescription(request.getDescription());
        venue.setAddress(request.getAddress().trim());
        venue.setCity(request.getCity().trim());
        venue.setMapUrl(request.getMapUrl());

        // Preserve existing database image when necessary.
        updateVenueImageUrl(venue, request.getImageUrl());

        venue.setRules(request.getRules());
        venue.setOpeningTime(request.getOpeningTime());
        venue.setClosingTime(request.getClosingTime());
        venue.setSports(sports);

        // Existing rejected venue resubmission logic.
        if (venue.getStatus() == VenueStatus.REJECTED) {

            venue.setStatus(VenueStatus.PENDING);
            venue.setRejectionReason(null);
        }

        return VenueResponse.fromEntity(
                venueRepository.save(venue)
        );
    }

    @Transactional
    public List<OperatingHourDto> updateOperatingHours(
            Long managerId,
            Long venueId,
            List<OperatingHourDto> scheduleDtos) {

        Venue venue = getOwnedVenueForUpdate(managerId, venueId);

        if (scheduleDtos == null || scheduleDtos.isEmpty()) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Weekly operating hours list cannot be empty"
            );
        }

        Map<DayOfWeek, OperatingHour> existingByDay =
                venue.getOperatingHours()
                        .stream()
                        .collect(Collectors.toMap(
                                OperatingHour::getDayOfWeek,
                                Function.identity()
                        ));

        Set<DayOfWeek> submittedDays = new HashSet<>();

        boolean scheduleChanged = false;

        // Validate the entire schedule before making changes.
        for (OperatingHourDto dto : scheduleDtos) {

            if (dto == null || dto.getDayOfWeek() == null) {

                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Day of week is required"
                );
            }

            if (!submittedDays.add(dto.getDayOfWeek())) {

                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Duplicate operating hours for "
                                + dto.getDayOfWeek()
                );
            }

            if (!dto.isClosed()) {

                validateTimeRange(
                        dto.getOpenTime(),
                        dto.getCloseTime()
                );
            }

            OperatingHour existing =
                    existingByDay.get(dto.getDayOfWeek());

            if (existing == null
                    || existing.isClosed() != dto.isClosed()
                    || (!dto.isClosed()
                    && (!Objects.equals(
                    existing.getOpenTime(),
                    dto.getOpenTime()
            )
                    || !Objects.equals(
                    existing.getCloseTime(),
                    dto.getCloseTime()
            )))) {

                scheduleChanged = true;
            }
        }

        // Reject incompatible schedule modifications.
        if (scheduleChanged) {

            bookingValidationService
                    .ensureNoActiveVenueBookings(venueId);
        }

        // Existing operating hours update functionality.
        for (OperatingHourDto dto : scheduleDtos) {

            OperatingHour hour =
                    existingByDay.get(dto.getDayOfWeek());

            if (hour == null) {

                hour = OperatingHour.builder()
                        .venue(venue)
                        .dayOfWeek(dto.getDayOfWeek())
                        .build();

                venue.getOperatingHours().add(hour);

                existingByDay.put(dto.getDayOfWeek(), hour);
            }

            hour.setOpenTime(
                    dto.getOpenTime() != null
                            ? dto.getOpenTime()
                            : venue.getOpeningTime()
            );

            hour.setCloseTime(
                    dto.getCloseTime() != null
                            ? dto.getCloseTime()
                            : venue.getClosingTime()
            );

            hour.setClosed(dto.isClosed());
        }

        Venue saved = venueRepository.save(venue);

        return saved.getOperatingHours()
                .stream()
                .sorted(Comparator.comparing(
                        h -> h.getDayOfWeek().getValue()
                ))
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

        Venue venue = getVenueForUpdate(venueId);

        venue.setStatus(VenueStatus.APPROVED);
        venue.setRejectionReason(null);

        return VenueResponse.fromEntity(
                venueRepository.save(venue)
        );
    }

    @Transactional
    public VenueResponse rejectVenue(
            Long venueId,
            String reason) {

        Venue venue = getVenueForUpdate(venueId);

        if (venue.getStatus() != VenueStatus.REJECTED) {

            bookingValidationService
                    .ensureNoActiveVenueBookings(venueId);
        }

        venue.setStatus(VenueStatus.REJECTED);

        venue.setRejectionReason(
                reason != null && !reason.isBlank()
                        ? reason.trim()
                        : "Did not meet verification criteria"
        );

        return VenueResponse.fromEntity(
                venueRepository.save(venue)
        );
    }

    @Transactional
    public VenueResponse suspendVenue(
            Long venueId,
            String reason) {

        Venue venue = getVenueForUpdate(venueId);

        if (venue.getStatus() != VenueStatus.SUSPENDED) {

            bookingValidationService
                    .ensureNoActiveVenueBookings(venueId);
        }

        venue.setStatus(VenueStatus.SUSPENDED);

        if (reason != null && !reason.isBlank()) {

            venue.setRejectionReason(reason.trim());
        }

        return VenueResponse.fromEntity(
                venueRepository.save(venue)
        );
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

    private void validateTimeRange(
            LocalTime open,
            LocalTime close) {

        if (open == null
                || close == null
                || !close.isAfter(open)) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Closing time must be after opening time"
            );
        }

        if (open.getSecond() != 0
                || open.getNano() != 0
                || close.getSecond() != 0
                || close.getNano() != 0) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Operating hours must use minute precision"
            );
        }
    }

    private Venue getVenueForUpdate(Long venueId) {

        return venueRepository.findByIdForUpdate(venueId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Venue not found"
                ));
    }

    private Venue getOwnedVenueForUpdate(
            Long managerId,
            Long venueId) {

        Venue venue = getVenueForUpdate(venueId);

        if (!venue.getManagerId().equals(managerId)) {

            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You can only manage your own venues"
            );
        }

        return venue;
    }

    private void updateVenueImageUrl(
            Venue venue,
            String requestedImageUrl) {

        String databaseImageUrl =
                "/api/venues/" + venue.getId() + "/image";

        String currentImageUrl = venue.getImageUrl();

        String newImageUrl = requestedImageUrl == null
                ? ""
                : requestedImageUrl.trim();

        // Preserve an uploaded image when the URL is omitted.
        // Explicit deletion uses the image DELETE endpoint.
        if (newImageUrl.isEmpty()) {

            if (databaseImageUrl.equals(currentImageUrl)
                    && venueImageRepository.existsByVenue_Id(
                    venue.getId()
            )) {

                return;
            }

            venue.setImageUrl(null);
            return;
        }

        // Accept the generated database URL only when
        // an actual uploaded image exists.
        if (databaseImageUrl.equals(newImageUrl)) {

            if (!venueImageRepository.existsByVenue_Id(
                    venue.getId()
            )) {

                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Uploaded venue image does not exist"
                );
            }

            venue.setImageUrl(databaseImageUrl);
            return;
        }

        // Validate externally hosted image URLs.
        validateExternalImageUrl(newImageUrl);

        venue.setImageUrl(newImageUrl);
    }

    private void validateExternalImageUrl(String imageUrl) {

        try {

            java.net.URI uri = java.net.URI.create(imageUrl);

            boolean validScheme =
                    "http".equalsIgnoreCase(uri.getScheme())
                            || "https".equalsIgnoreCase(uri.getScheme());

            if (!validScheme
                    || uri.getHost() == null
                    || uri.getUserInfo() != null) {

                throw new IllegalArgumentException(
                        "Invalid image URL"
                );
            }

        } catch (IllegalArgumentException ex) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Image URL must be a valid HTTP or HTTPS URL"
            );
        }
    }
}