package com.anurag.venue_service.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class ImageUploadResponse {

    private Long venueId;
    private String imageUrl;
    private String fileName;
    private String contentType;
    private Long fileSize;
}