package com.anurag.venue_service.service;

import com.anurag.venue_service.dto.InternalResourceDetailsDto;
import com.anurag.venue_service.dto.OperatingHourDto;
import com.anurag.venue_service.dto.ResourceRequest;
import com.anurag.venue_service.dto.ResourceResponse;
import com.anurag.venue_service.entity.Resource;
import com.anurag.venue_service.entity.Sport;
import com.anurag.venue_service.entity.Venue;
import com.anurag.venue_service.entity.VenueStatus;
import com.anurag.venue_service.exception.ApiException;
import com.anurag.venue_service.repository.ResourceRepository;
import com.anurag.venue_service.repository.SportRepository;
import com.anurag.venue_service.repository.VenueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Objects;
import java.util.Comparator;
import java.util.List;


@Service
@RequiredArgsConstructor
public class ResourceService {

    private final ResourceRepository resourceRepository;
    private final VenueRepository venueRepository;
    private final SportRepository sportRepository;
    private final VenueService venueService;
    private final BookingValidationService bookingValidationService;

    @Transactional(readOnly = true)
    public List<ResourceResponse> getPublicResourcesByVenue(Long venueId) {
        venueRepository.findByIdAndStatus(venueId, VenueStatus.APPROVED)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Approved venue not found"));

        return resourceRepository.findByVenueIdAndActiveTrueOrderByIdAsc(venueId)
                .stream()
                .map(ResourceResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ResourceResponse> getManagerResourcesByVenue(Long managerId, Long venueId) {
        venueService.getOwnedVenue(managerId, venueId);
        return resourceRepository.findByVenueIdOrderByIdAsc(venueId)
                .stream()
                .map(ResourceResponse::fromEntity)
                .toList();
    }

    @Transactional
    public ResourceResponse addResource(Long managerId, Long venueId, ResourceRequest request) {
        Venue venue = venueService.getOwnedVenue(managerId, venueId);
        Sport sport = sportRepository.findById(request.getSportId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid sport ID"));

        Resource resource = Resource.builder()
                .venue(venue)
                .sport(sport)
                .name(request.getName().trim())
                .resourceType(request.getResourceType())
                .capacity(request.getCapacity())
                .hourlyPrice(request.getHourlyPrice())
                .slotDurationMinutes(request.getSlotDurationMinutes() != null ? request.getSlotDurationMinutes() : 60)
                .active(true)
                .build();

        return ResourceResponse.fromEntity(resourceRepository.save(resource));
    }

    @Transactional
    public ResourceResponse updateResource(
            Long managerId,
            Long resourceId,
            ResourceRequest request) {

        Resource resource = getOwnedResource(managerId, resourceId);

        Sport sport = sportRepository.findById(request.getSportId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid sport ID"
                ));

        boolean sportChanged = !Objects.equals(
                resource.getSport().getId(),
                request.getSportId()
        );

        boolean resourceTypeChanged = !Objects.equals(
                resource.getResourceType(),
                request.getResourceType()
        );

        boolean capacityChanged = !Objects.equals(
                resource.getCapacity(),
                request.getCapacity()
        );

        boolean slotDurationChanged =
                request.getSlotDurationMinutes() != null
                        && !Objects.equals(
                        resource.getSlotDurationMinutes(),
                        request.getSlotDurationMinutes()
                );

        // Protect upcoming and ongoing confirmed bookings.
        if (sportChanged
                || resourceTypeChanged
                || capacityChanged
                || slotDurationChanged) {

            bookingValidationService
                    .ensureNoActiveResourceBookings(resourceId);
        }

        resource.setSport(sport);
        resource.setName(request.getName().trim());
        resource.setResourceType(request.getResourceType());
        resource.setCapacity(request.getCapacity());
        resource.setHourlyPrice(request.getHourlyPrice());

        if (request.getSlotDurationMinutes() != null) {
            resource.setSlotDurationMinutes(
                    request.getSlotDurationMinutes()
            );
        }

        return ResourceResponse.fromEntity(
                resourceRepository.save(resource)
        );
    }

    @Transactional
    public ResourceResponse toggleResourceActive(
            Long managerId,
            Long resourceId) {

        Resource resource = getOwnedResource(managerId, resourceId);

        // Validate only when deactivating a resource.
        if (resource.isActive()) {

            bookingValidationService
                    .ensureNoActiveResourceBookings(resourceId);
        }

        resource.setActive(!resource.isActive());

        return ResourceResponse.fromEntity(
                resourceRepository.save(resource)
        );
    }

    @Transactional(readOnly = true)
    public InternalResourceDetailsDto getInternalResourceDetails(Long resourceId) {

        Resource resource = resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Resource not found"
                ));

        Venue venue = resource.getVenue();

        List<OperatingHourDto> hours = venue.getOperatingHours()
                .stream()
                .sorted(Comparator.comparing(
                        h -> h.getDayOfWeek().getValue()
                ))
                .map(OperatingHourDto::fromEntity)
                .toList();

        return InternalResourceDetailsDto.builder()
                .resourceId(resource.getId())
                .resourceName(resource.getName())
                .resourceType(resource.getResourceType())
                .capacity(resource.getCapacity())
                .hourlyPrice(resource.getHourlyPrice())
                .slotDurationMinutes(resource.getSlotDurationMinutes())
                .resourceActive(resource.isActive())
                .sportId(resource.getSport().getId())
                .sportName(resource.getSport().getName())
                .venueId(venue.getId())
                .venueName(venue.getName())
                .venueStatus(venue.getStatus())
                .managerId(venue.getManagerId())
                .defaultOpeningTime(venue.getOpeningTime())
                .defaultClosingTime(venue.getClosingTime())
                .operatingHours(hours)
                .build();
    }

    private Resource getOwnedResource(Long managerId, Long resourceId) {
        Resource resource = resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Resource not found"));
        if (!resource.getVenue().getManagerId().equals(managerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only manage resources in your own venues");
        }
        return resource;
    }
}