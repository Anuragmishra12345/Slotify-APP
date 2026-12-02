package com.anurag.booking_service;

import com.anurag.booking_service.client.AuthServiceClient;
import com.anurag.booking_service.client.VenueServiceClient;
import com.anurag.booking_service.dto.BookingResponse;
import com.anurag.booking_service.dto.CreateBookingRequest;
import com.anurag.booking_service.dto.ExternalResourceDto;
import com.anurag.booking_service.entity.Booking;
import com.anurag.booking_service.entity.BookingStatus;
import com.anurag.booking_service.exception.ApiException;
import com.anurag.booking_service.repository.BlockedPeriodRepository;
import com.anurag.booking_service.repository.BookingRepository;
import com.anurag.booking_service.security.AuthenticatedUser;
import com.anurag.booking_service.service.AvailabilityService;
import com.anurag.booking_service.service.BookingService;
import com.anurag.booking_service.service.ResourceLockService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import com.anurag.booking_service.dto.VenueSummaryDto;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.Duration;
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
    private ResourceLockService resourceLockService;

    private final Clock clock = Clock.fixed(
            Instant.parse("2026-12-02T04:30:00Z"),
            ZoneId.of("Asia/Kolkata")
    );

    private AvailabilityService availabilityService;
    private BookingService bookingService;

    @BeforeEach
    void setUp() {
        availabilityService = new AvailabilityService(venueServiceClient, bookingRepository, blockedPeriodRepository, clock);
        bookingService = new BookingService(
                bookingRepository,
                blockedPeriodRepository,
                resourceLockService,
                venueServiceClient,
                authServiceClient,
                availabilityService,
                clock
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
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);
        CreateBookingRequest req = new CreateBookingRequest();
        req.setResourceId(1L);
        req.setStartAt(tomorrow.atTime(18, 0));
        req.setEndAt(tomorrow.atTime(19, 0));

        when(venueServiceClient.getResourceDetails(1L)).thenReturn(sampleApprovedResource());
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
        verify(resourceLockService).acquireResourceLock(1L);
    }

    @Test
    void createBooking_SlotAlreadyBooked_ThrowsConflict() {
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);
        CreateBookingRequest req = new CreateBookingRequest();
        req.setResourceId(1L);
        req.setStartAt(tomorrow.atTime(18, 0));
        req.setEndAt(tomorrow.atTime(19, 0));

        when(venueServiceClient.getResourceDetails(1L)).thenReturn(sampleApprovedResource());
        when(blockedPeriodRepository.existsOverlappingBlock(eq(1L), any(), any())).thenReturn(false);
        when(bookingRepository.existsOverlappingConfirmedBooking(eq(1L), any(), any())).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.createBooking(3L, req));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(resourceLockService).acquireResourceLock(1L);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    void cancelBooking_WithinTwoHourCutoff_ThrowsBadRequest() {
        Booking soonBooking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).plusMinutes(45))
                .endAt(LocalDateTime.now(clock).plusMinutes(105))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L)).thenReturn(Optional.of(soonBooking));
        AuthenticatedUser customer = new AuthenticatedUser(3L, "player@slotify.com", "Player", "CUSTOMER");

        ApiException ex = assertThrows(ApiException.class, () -> bookingService.cancelBooking(customer, 50L));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void availability_LateClosingTime_GeneratesCorrectSlots() {
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);
        ExternalResourceDto resource = sampleApprovedResource();
        resource.setDefaultOpeningTime(LocalTime.of(8, 0));
        resource.setDefaultClosingTime(LocalTime.of(23, 0));
        when(venueServiceClient.getResourceDetails(1L)).thenReturn(resource);
        when(bookingRepository.findConfirmedBookingsForResourceBetween(eq(1L), any(), any()))
                .thenReturn(List.of());
        when(blockedPeriodRepository.findBlocksForResourceBetween(eq(1L), any(), any()))
                .thenReturn(List.of());
        var response = assertTimeoutPreemptively(Duration.ofSeconds(2),
                () -> availabilityService.getResourceAvailability(1L, tomorrow));
        assertEquals(15, response.getSlots().size());
        assertEquals(LocalTime.of(8, 0), response.getSlots().getFirst().getStart());
        assertEquals(LocalTime.of(23, 0), response.getSlots().getLast().getEnd());
    }

    @Test
    void createBooking_InvalidSlotAlignment_ThrowsBadRequest() {
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);
        CreateBookingRequest request = new CreateBookingRequest();
        request.setResourceId(1L);
        request.setStartAt(tomorrow.atTime(9, 15));
        request.setEndAt(tomorrow.atTime(10, 15));
        when(venueServiceClient.getResourceDetails(1L)).thenReturn(sampleApprovedResource());
        ApiException ex = assertThrows(ApiException.class,
                () -> bookingService.createBooking(3L, request));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertEquals("Booking must align with available slot boundaries", ex.getMessage());
        verifyNoInteractions(resourceLockService);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    void createBooking_InvalidSeconds_ThrowsBadRequest() {
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);
        CreateBookingRequest request = new CreateBookingRequest();
        request.setResourceId(1L);
        request.setStartAt(tomorrow.atTime(9, 0, 30));
        request.setEndAt(tomorrow.atTime(10, 0, 30));
        ApiException ex = assertThrows(ApiException.class,
                () -> bookingService.createBooking(3L, request));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(bookingRepository, never()).save(any());
        verifyNoInteractions(venueServiceClient);
        verifyNoInteractions(resourceLockService);
    }
    @Test
    void createBooking_AcquiresLockBeforeConflictChecks() {
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);
        CreateBookingRequest req = new CreateBookingRequest();
        req.setResourceId(1L);
        req.setStartAt(tomorrow.atTime(18, 0));
        req.setEndAt(tomorrow.atTime(19, 0));

        when(venueServiceClient.getResourceDetails(1L)).thenReturn(sampleApprovedResource());
        when(blockedPeriodRepository.existsOverlappingBlock(eq(1L), any(), any())).thenReturn(false);
        when(bookingRepository.existsOverlappingConfirmedBooking(eq(1L), any(), any())).thenReturn(false);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(inv -> {
            Booking b = inv.getArgument(0);
            b.setId(50L);
            return b;
        });

        bookingService.createBooking(3L, req);

        var order = inOrder(resourceLockService, blockedPeriodRepository, bookingRepository);
        order.verify(resourceLockService).acquireResourceLock(1L);
        order.verify(blockedPeriodRepository).existsOverlappingBlock(eq(1L), any(), any());
        order.verify(bookingRepository).existsOverlappingConfirmedBooking(eq(1L), any(), any());
        order.verify(bookingRepository).save(any(Booking.class));
    }

    @Test
    void cancelBooking_ExactlyTwoHoursBeforeStart_Succeeds() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).plusHours(2))
                .endAt(LocalDateTime.now(clock).plusHours(3))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        when(bookingRepository.save(any(Booking.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        AuthenticatedUser customer = new AuthenticatedUser(
                3L,
                "player@slotify.com",
                "Player",
                "CUSTOMER"
        );

        BookingResponse response =
                bookingService.cancelBooking(customer, 50L);

        assertEquals(
                BookingStatus.CANCELLED,
                response.getStatus()
        );

        verify(bookingRepository).save(booking);
    }

    private void mockManagerOwnership() {

        VenueSummaryDto venue = mock(VenueSummaryDto.class);

        when(venue.getId()).thenReturn(1L);

        when(venueServiceClient.getManagerVenues(2L))
                .thenReturn(List.of(venue));
    }

    @Test
    void updateBookingStatus_FutureBookingCannotBeCompleted() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).plusHours(2))
                .endAt(LocalDateTime.now(clock).plusHours(3))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        mockManagerOwnership();

        ApiException ex = assertThrows(
                ApiException.class,
                () -> bookingService.updateBookingStatusByManager(
                        2L,
                        50L,
                        BookingStatus.COMPLETED
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());

        verify(bookingRepository, never()).save(any());
    }

    @Test
    void updateBookingStatus_CancelledBookingCannotBeModified() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).minusHours(2))
                .endAt(LocalDateTime.now(clock).minusHours(1))
                .status(BookingStatus.CANCELLED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        mockManagerOwnership();

        ApiException ex = assertThrows(
                ApiException.class,
                () -> bookingService.updateBookingStatusByManager(
                        2L,
                        50L,
                        BookingStatus.COMPLETED
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());

        verify(bookingRepository, never()).save(any());
    }

    @Test
    void updateBookingStatus_OngoingBookingCannotBeMarkedNoShow() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).minusMinutes(30))
                .endAt(LocalDateTime.now(clock).plusMinutes(30))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        mockManagerOwnership();

        ApiException ex = assertThrows(
                ApiException.class,
                () -> bookingService.updateBookingStatusByManager(
                        2L,
                        50L,
                        BookingStatus.NO_SHOW
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());

        verify(bookingRepository, never()).save(any());
    }

    @Test
    void cancelBooking_ManagerCannotCancelStartedBooking() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).minusMinutes(30))
                .endAt(LocalDateTime.now(clock).plusMinutes(30))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        mockManagerOwnership();

        AuthenticatedUser manager = new AuthenticatedUser(
                2L,
                "manager@slotify.com",
                "Manager",
                "MANAGER"
        );

        ApiException ex = assertThrows(
                ApiException.class,
                () -> bookingService.cancelBooking(manager, 50L)
        );

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());

        verify(bookingRepository, never()).save(any());
    }

    @Test
    void updateBookingStatus_EndedBookingCanBeCompleted() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).minusHours(2))
                .endAt(LocalDateTime.now(clock).minusHours(1))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        mockManagerOwnership();

        when(bookingRepository.save(any(Booking.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        BookingResponse response =
                bookingService.updateBookingStatusByManager(
                        2L,
                        50L,
                        BookingStatus.COMPLETED
                );

        assertEquals(
                BookingStatus.COMPLETED,
                response.getStatus()
        );

        verify(bookingRepository).save(booking);
    }
    @Test
    void updateBookingStatus_EndedBookingCanBeMarkedNoShow() {

        Booking booking = Booking.builder()
                .id(50L)
                .customerId(3L)
                .venueId(1L)
                .startAt(LocalDateTime.now(clock).minusHours(2))
                .endAt(LocalDateTime.now(clock).minusHours(1))
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdForUpdate(50L))
                .thenReturn(Optional.of(booking));

        mockManagerOwnership();

        when(bookingRepository.save(any(Booking.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        BookingResponse response =
                bookingService.updateBookingStatusByManager(
                        2L,
                        50L,
                        BookingStatus.NO_SHOW
                );

        assertEquals(
                BookingStatus.NO_SHOW,
                response.getStatus()
        );

        verify(bookingRepository).save(booking);
    }
}
