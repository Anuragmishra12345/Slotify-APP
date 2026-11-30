package com.anurag.venue_service.repository;

import com.anurag.venue_service.entity.OperatingHour;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OperatingHourRepository extends JpaRepository<OperatingHour, Long> {
    List<OperatingHour> findByVenueId(Long venueId);
}