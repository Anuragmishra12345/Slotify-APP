package com.anurag.venue_service;

import com.anurag.venue_service.dto.ResourceRequest;
import com.anurag.venue_service.dto.VenueRequest;
import com.anurag.venue_service.dto.VenueResponse;
import com.anurag.venue_service.entity.*;
import com.anurag.venue_service.exception.ApiException;
import com.anurag.venue_service.repository.ResourceRepository;
import com.anurag.venue_service.repository.SportRepository;
import com.anurag.venue_service.repository.VenueRepository;
import com.anurag.venue_service.service.ResourceService;
import com.anurag.venue_service.service.VenueService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VenueAndResourceServiceTest {

    @Mock
    private VenueRepository venueRepository;

    @Mock
    private SportRepository sportRepository;

    @Mock
    private ResourceRepository resourceRepository;

    @InjectMocks
    private VenueService venueService;

    private ResourceService resourceService;

    @BeforeEach
    void setUp() {
        resourceService = new ResourceService(resourceRepository, venueRepository, sportRepository, venueService);
    }

    @Test
    void createVenue_ValidRequest_SavesAsPendingWith7DayHours() {
        Sport badminton = Sport.builder().id(1L).name("Badminton").build();
        VenueRequest req = new VenueRequest();
        req.setName("Smash Arena");
        req.setAddress("MP Nagar Zone 2");
        req.setCity("Bhopal");
        req.setOpeningTime(LocalTime.of(6, 0));
        req.setClosingTime(LocalTime.of(22, 0));
        req.setSportIds(Set.of(1L));

        when(sportRepository.findAllById(Set.of(1L))).thenReturn(List.of(badminton));
        when(venueRepository.save(any(Venue.class))).thenAnswer(inv -> {
            Venue v = inv.getArgument(0);
            v.setId(10L);
            return v;
        });

        VenueResponse response = venueService.createVenue(5L, req);

        assertEquals(VenueStatus.PENDING, response.getStatus());
        assertEquals(7, response.getOperatingHours().size());
        assertEquals("Smash Arena", response.getName());
    }

    @Test
    void updateVenue_DifferentManager_ThrowsForbidden() {
        Venue existing = Venue.builder()
                .id(10L)
                .managerId(5L)
                .name("Smash Arena")
                .build();

        when(venueRepository.findById(10L)).thenReturn(Optional.of(existing));

        VenueRequest req = new VenueRequest();
        req.setName("Hacked Name");
        req.setAddress("Addr");
        req.setCity("Bhopal");
        req.setOpeningTime(LocalTime.of(6, 0));
        req.setClosingTime(LocalTime.of(22, 0));
        req.setSportIds(Set.of(1L));

        ApiException ex = assertThrows(ApiException.class, () -> venueService.updateVenue(99L, 10L, req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void getPublicVenue_PendingStatus_ThrowsNotFound() {
        when(venueRepository.findByIdAndStatus(10L, VenueStatus.APPROVED)).thenReturn(Optional.empty());

        ApiException ex = assertThrows(ApiException.class, () -> venueService.getApprovedVenueById(10L));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
    }

    @Test
    void approveVenue_ValidId_ChangesStatusToApproved() {
        Venue pending = Venue.builder()
                .id(10L)
                .managerId(5L)
                .name("Smash Arena")
                .status(VenueStatus.PENDING)
                .build();

        when(venueRepository.findById(10L)).thenReturn(Optional.of(pending));
        when(venueRepository.save(any(Venue.class))).thenAnswer(inv -> inv.getArgument(0));

        VenueResponse response = venueService.approveVenue(10L);
        assertEquals(VenueStatus.APPROVED, response.getStatus());
    }

    @Test
    void addResource_OwnerManager_CreatesActiveResource() {
        Venue venue = Venue.builder().id(10L).managerId(5L).name("Smash Arena").build();
        Sport badminton = Sport.builder().id(1L).name("Badminton").build();

        ResourceRequest req = new ResourceRequest();
        req.setSportId(1L);
        req.setName("Court 1");
        req.setResourceType(ResourceType.COURT);
        req.setCapacity(4);
        req.setHourlyPrice(new BigDecimal("500.00"));
        req.setSlotDurationMinutes(60);

        when(venueRepository.findById(10L)).thenReturn(Optional.of(venue));
        when(sportRepository.findById(1L)).thenReturn(Optional.of(badminton));
        when(resourceRepository.save(any(Resource.class))).thenAnswer(inv -> {
            Resource r = inv.getArgument(0);
            r.setId(100L);
            return r;
        });

        var res = resourceService.addResource(5L, 10L, req);
        assertEquals(100L, res.getId());
        assertEquals("Court 1", res.getName());
        assertTrue(res.isActive());
    }
}