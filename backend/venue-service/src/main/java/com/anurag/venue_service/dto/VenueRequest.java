package com.anurag.venue_service.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalTime;
import java.util.Set;

@Data
public class VenueRequest {

    @NotBlank(message = "Venue name is required")
    @Size(min = 3, max = 150, message = "Venue name must be between 3 and 150 characters")
    private String name;

    private String description;

    @NotBlank(message = "Address is required")
    @Size(max = 255)
    private String address;

    @NotBlank(message = "City is required")
    @Size(max = 100)
    private String city;

    private String mapUrl;

    private String imageUrl;

    private String rules;

    @NotNull(message = "Default opening time is required")
    private LocalTime openingTime;

    @NotNull(message = "Default closing time is required")
    private LocalTime closingTime;

    @NotEmpty(message = "Select at least one sport offered at this venue")
    private Set<Long> sportIds;
}