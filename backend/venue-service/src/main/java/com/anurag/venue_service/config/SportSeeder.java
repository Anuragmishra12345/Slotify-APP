package com.anurag.venue_service.config;

import com.anurag.venue_service.entity.Sport;
import com.anurag.venue_service.repository.SportRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class SportSeeder implements CommandLineRunner {

    private final SportRepository sportRepository;

    @Override
    public void run(String... args) {
        if (sportRepository.count() == 0) {
            List<Sport> defaults = List.of(
                    Sport.builder().name("Badminton").icon("badminton").build(),
                    Sport.builder().name("Football").icon("football").build(),
                    Sport.builder().name("Tennis").icon("tennis").build(),
                    Sport.builder().name("Cricket").icon("cricket").build(),
                    Sport.builder().name("Basketball").icon("basketball").build(),
                    Sport.builder().name("Swimming").icon("swimming").build(),
                    Sport.builder().name("Table Tennis").icon("table-tennis").build()
            );
            sportRepository.saveAll(defaults);
            log.info("Seeded {} default sports into slotify_venue_db", defaults.size());
        }
    }
}