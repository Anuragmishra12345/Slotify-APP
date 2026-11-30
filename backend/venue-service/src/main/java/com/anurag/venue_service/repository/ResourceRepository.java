package com.anurag.venue_service.repository;

import com.anurag.venue_service.entity.Resource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResourceRepository extends JpaRepository<Resource, Long> {

    List<Resource> findByVenueIdAndActiveTrueOrderByIdAsc(Long venueId);

    List<Resource> findByVenueIdOrderByIdAsc(Long venueId);
}