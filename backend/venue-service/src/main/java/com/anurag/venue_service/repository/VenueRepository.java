package com.anurag.venue_service.repository;

import com.anurag.venue_service.entity.Venue;
import com.anurag.venue_service.entity.VenueStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;

public interface VenueRepository extends JpaRepository<Venue, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT v FROM Venue v WHERE v.id = :venueId")
    Optional<Venue> findByIdForUpdate(
            @Param("venueId") Long venueId
    );

    @Query("""
            SELECT DISTINCT v FROM Venue v
            LEFT JOIN v.sports s
            WHERE v.status = com.anurag.venue_service.entity.VenueStatus.APPROVED
              AND (:city IS NULL OR :city = '' OR LOWER(v.city) LIKE LOWER(CONCAT('%', :city, '%')))
              AND (:sportId IS NULL OR s.id = :sportId)
              AND (:search IS NULL OR :search = ''
                   OR LOWER(v.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(v.address) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(v.city) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY v.createdAt DESC
            """)
    List<Venue> searchApprovedVenues(
            @Param("city") String city,
            @Param("sportId") Long sportId,
            @Param("search") String search);

    Optional<Venue> findByIdAndStatus(Long id, VenueStatus status);

    List<Venue> findByManagerIdOrderByCreatedAtDesc(Long managerId);

    List<Venue> findByStatusOrderByCreatedAtDesc(VenueStatus status);

    List<Venue> findAllByOrderByCreatedAtDesc();

    long countByStatus(VenueStatus status);
}