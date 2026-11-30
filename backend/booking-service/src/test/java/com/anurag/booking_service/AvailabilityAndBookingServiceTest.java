package com.anurag.booking_service;

import com.anurag.booking_service.client.AuthServiceClient;
import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.BookingResponse;
import com.anurag.booking_service.dto.CreateBookingRequest;
import com.anurag.booking_service.dto.ExternalResourceDto;
import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.entity.BookingStatus;
import com.anurag.booking_service.entity.ResourceLock;
import com.anurag.booking_service.exception.ApiException;
import com.anurag.booking_service.repository.BlockedPeriodRepository;
import com.anurag.booking_service.repository.BookingRepository;
import com.anurag.booking_service.repository.ResourceLockRepository;
import com.anurag.booking_service.security.AuthenticatedUser;
import com.anurag.booking_service.service.AvailabilityService;
import com.anurag.booking_service.service.BookingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AvailabilityAndBookingServiceTest {

    @Mock
    private VenueServiceClient venueServiceClient;

    @Mock
    private AuthServiceClient authServiceClient;

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private BlockedPeriodRepository blockedPeriodRepository;

    @Mock
    private ResourceLockRepository resourceLockRepository;

    private AvailabilityService availabilityService;
    private BookingService bookingService;

    @BeforeEach
    void setUp() {
        availabilityService = new AvailabilityService(venueServiceClient, bookingRepository, blockedPeriodRepository);
        bookingService = new BookingService(
                bookingRepository,
                blockedPeriodRepository,
                resourceLockRepository,
                venueServiceClient,
                authServiceClient,
                availabilityService
        );
        ReflectionTestUtils.setField(bookingService, "cancellationCutoffHours", 2L);
    }

    private ExternalResourceDto sampleApprovedResource() {
        return ExternalResourceDto.builder()
                .resourceId(1L)
                .resourceName("Badminton Court 1")
                .resourceType("COURT")
                .capacity(4)
                .hourlyPrice(new BigDecimal("500.00"))
                .slotDurationMinutes(60)
                .resourceActive(true)
                .sportId(1L)
                .sportName("Badminton")
                .venueId(1L)
                .venueName("Smash Arena")
                .venueStatus("APPROVED")
                .managerId(2L)
                .defaultOpeningTime(LocalTime.of(6, 0))
                .defaultClosingTime(LocalTime.of(22, 0))
                .operatingHours(List.of())
                .build();
    }

    @Test
    void overlapCheck_OverlappingAndBackToBack_BehavesCorrectly() {
        LocalDateTime sixPm = LocalDateTime.of(2026, 12, 15, 18, 0);
        LocalDateTime sevenPm = LocalDateTime.of(2026, 12, 15, 19, 0);
        LocalDateTime sixThirtyPm = LocalDateTime.of(2026, 12, 15, 18, 30);
        LocalDateTime sevenThirtyPm = LocalDateTime.of(2026, 12, 15, 19, 30);
        LocalDateTime eightPm = LocalDateTime.of(2026, 12, 15, 20, 0);

        // 6:30-7:30 overlaps 6:00-7:00
        assertTrue(availabilityService.intervalsOverlap(sixThirtyPm, sevenThirtyPm, sixPm, sevenPm));
        // Back-to-back 7:00-8:00 does NOT overlap 6:00-7:00
        assertFalse(availabilityService.intervalsOverlap(sevenPm, eightPm, sixPm, sevenPm));
    }

    @Test
    void createBooking_ValidSlot_ReturnsConfirmedBooking() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        CreateBookingRequest req = new CreateBookingRequest();
        req.setResourceId(1L);
        req.setStartAt(tomorrow.atTime(18, 0));
        req.setEndAt(tomorrow.atTime(19, 0));

        when(venueServiceClient.getResourceDetails(1L)).thenReturn(sampleApprovedResource());
        when(resourceLockRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.of(new ResourceLock(1L, LocalDateTime.now())));
        when(blockedPeriodRepository.existsOverlappingBlock(eq(1L), any(), any())).thenReturn(false);
        when(bookingRepository.existsOverlappingConfirmedBooking(eq(1L), any(), any())).thenReturn(false);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> {
            Booking b = inv.getArgument(0);
            b.setId(50L);
            return b;
        });

        BookingResponse response = bookingService.createBooking(3L, req);

        assertEquals(50L, response.getId());
        assertEquals(BookingStatus.CONFIRMED, response.getStatus());
        assertEquals(new BigDecimal("500.00"), response.getAmount());
        assertTrue(response.getBookingReference().startsWith("SLT-"));
    }

    @Test
    void createBooking_SlotAlreadyBooked_ThrowsConflict() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        CreateBookingRequest req = new CreateBookingRequest();
        req.setResourceId(1L);
        req.setStartAt(tomorrow.atTime(18, 0));
        req.setEndAt(tomorrow.atTime(19, 0));

        when(venueServiceClient.getResourceDetails(1L)).thenReturn(sampleApprovedResource());
        when(resourceLockRepository.findByIdForUpdate(1L))
                .thenReturn(Optional.of(new ResourceLock(1L, LocalDateTime.now())));
        when(blockedPeriodRepository.existsOverlappingBlock(eq(1L), any(), any())).thenReturn(false);
        when(bookingRepository.existsOverlappingConfirmedBooking(eq(1L), any(), any())).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.createBooking(3L, req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    void cancelBooking_WithinTwoHourCutoff_ThrowsBadRequest() {
        Booking soonBooking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now().plusMinutes(45))
                .endAt(LocalDateTime.now().plusMinutes(105))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findById(50L)).thenReturn(Optional.of(soonBooking));
        AuthenticatedUser customer = new AuthenticatedUser(3L, "player@slotify.com", "Player", "CUSTOMER");

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.cancelBooking(customer, 50L));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }
}