package com.anurag.venue_service.dto;

import com.anurag.venue_service.entity.Resource;
import com.anurag.venue_service.entity.Venue;
import com.anurag.venue_service.entity.VenueStatus;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;

@Data
@Builder
public class VenueResponse {
    private Long id;
    private Long managerId;
    private String name;
    private String description;
    private String address;
    private String city;
    private String mapUrl;
    private String imageUrl;
    private String rules;
    private VenueStatus status;
    private String rejectionReason;
    private LocalTime openingTime;
    private LocalTime closingTime;
    private BigDecimal startingPrice;
    private int activeResourceCount;
    private List<SportDto> sports;
    private List<OperatingHourDto> operatingHours;
    private LocalDateTime createdAt;

    public static VenueResponse fromEntity(Venue venue) {
        List<Resource> activeResources = venue.getResources() == null
                ? List.of()
                : venue.getResources().stream().filter(Resource::isActive).toList();

        BigDecimal minPrice = activeResources.stream()
                .map(Resource::getHourlyPrice)
                .min(Comparator.naturalOrder())
                .orElse(null);

        List<SportDto> sportDtos = venue.getSports() == null
                ? List.of()
                : venue.getSports().stream()
                .sorted(Comparator.comparing(s -> s.getName()))
                .map(SportDto::fromEntity)
                .toList();

        List<OperatingHourDto> hourDtos = venue.getOperatingHours() == null
                ? List.of()
                : venue.getOperatingHours().stream()
                .sorted(Comparator.comparing(h -> h.getDayOfWeek().getValue()))
                .map(OperatingHourDto::fromEntity)
                .toList();

        return VenueResponse.builder()
                .id(venue.getId())
                .managerId(venue.getManagerId())
                .name(venue.getName())
                .description(venue.getDescription())
                .address(venue.getAddress())
                .city(venue.getCity())
                .mapUrl(venue.getMapUrl())
                .imageUrl(venue.getImageUrl())
                .rules(venue.getRules())
                .status(venue.getStatus())
                .rejectionReason(venue.getRejectionReason())
                .openingTime(venue.getOpeningTime())
                .closingTime(venue.getClosingTime())
                .startingPrice(minPrice)
                .activeResourceCount(activeResources.size())
                .sports(sportDtos)
                .operatingHours(hourDtos)
                .createdAt(venue.getCreatedAt())
                .build();
    }
}