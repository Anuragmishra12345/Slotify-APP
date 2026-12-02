package com.anurag.venue_service.repository;

import com.anurag.venue_service.entity.VenueImage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface VenueImageRepository
        extends JpaRepository<VenueImage, Long> {

    Optional<VenueImage> findByVenue_Id(Long venueId);

    boolean existsByVenue_Id(Long venueId);

    void deleteByVenue_Id(Long venueId);
}