package com.anurag.venue_service.repository;

import com.anurag.venue_service.entity.Sport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SportRepository extends JpaRepository<Sport, Long> {
    List<Sport> findAllByOrderByNameAsc();
}