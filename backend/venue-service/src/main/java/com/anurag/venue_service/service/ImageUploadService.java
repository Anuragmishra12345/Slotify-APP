package com.anurag.venue_service.service;

import com.anurag.venue_service.dto.ImageUploadResponse;
import com.anurag.venue_service.entity.Venue;
import com.anurag.venue_service.entity.VenueImage;
import com.anurag.venue_service.entity.VenueStatus;
import com.anurag.venue_service.exception.ApiException;
import com.anurag.venue_service.repository.VenueImageRepository;
import com.anurag.venue_service.repository.VenueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ImageUploadService {

    private final VenueRepository venueRepository;
    private final VenueImageRepository venueImageRepository;

    private static final long MAX_FILE_SIZE =
            5 * 1024 * 1024;


    @Transactional(readOnly = true)
    public VenueImage getAdminImage(Long venueId) {

        venueRepository.findById(venueId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Venue not found"
                ));

        return venueImageRepository.findByVenue_Id(venueId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Venue image not found"
                ));
    }
    // 1. Upload or replace venue image

    @Transactional
    public ImageUploadResponse uploadImage(
            Long managerId,
            Long venueId,
            MultipartFile file) {

        Venue venue = getOwnedVenue(managerId, venueId);

        validateFile(file);

        byte[] imageData;

        try {
            imageData = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Unable to read the uploaded image"
            );
        }

        String contentType = detectContentType(imageData);

        if (!contentType.equals(file.getContentType())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Image content does not match its file type"
            );
        }

        String extension = switch (contentType) {
            case "image/jpeg" -> ".jpg";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported image format"
            );
        };

        String fileName = UUID.randomUUID() + extension;

        // Reuse existing image record if available
        VenueImage venueImage = venueImageRepository
                .findByVenue_Id(venueId)
                .orElseGet(VenueImage::new);

        venueImage.setVenue(venue);
        venueImage.setFileName(fileName);
        venueImage.setContentType(contentType);
        venueImage.setFileSize((long) imageData.length);
        venueImage.setImageData(imageData);

        venueImageRepository.save(venueImage);

        // Preserve existing imageUrl functionality
        String imageUrl = buildImageUrl(venueId);

        venue.setImageUrl(imageUrl);
        venueRepository.save(venue);

        return new ImageUploadResponse(
                venueId,
                imageUrl,
                fileName,
                contentType,
                (long) imageData.length
        );
    }

    // 2. Retrieve public image of an approved venue

    @Transactional(readOnly = true)
    public VenueImage getPublicImage(Long venueId) {

        venueRepository.findByIdAndStatus(
                venueId,
                VenueStatus.APPROVED
        ).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND,
                "Approved venue not found"
        ));

        return findImage(venueId);
    }

    // 3. Retrieve image for manager preview

    @Transactional(readOnly = true)
    public VenueImage getManagerImage(
            Long managerId,
            Long venueId) {

        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Venue not found"
                ));

        verifyOwnership(venue, managerId);

        return findImage(venueId);
    }

    // 4. Delete uploaded image

    @Transactional
    public void deleteImage(
            Long managerId,
            Long venueId) {

        Venue venue = getOwnedVenue(managerId, venueId);

        VenueImage venueImage = findImage(venueId);

        venueImageRepository.delete(venueImage);

        // Clear URL only if it points to the uploaded image.
        // Do not remove an unrelated manual image URL.
        if (buildImageUrl(venueId).equals(venue.getImageUrl())) {

            venue.setImageUrl(null);
            venueRepository.save(venue);
        }
    }

    // 5. Find existing image

    private VenueImage findImage(Long venueId) {

        return venueImageRepository.findByVenue_Id(venueId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Venue image not found"
                ));
    }

    // 6. Verify manager ownership and acquire lock

    private Venue getOwnedVenue(
            Long managerId,
            Long venueId) {

        Venue venue = venueRepository
                .findByIdForUpdate(venueId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Venue not found"
                ));

        verifyOwnership(venue, managerId);

        return venue;
    }

    private void verifyOwnership(
            Venue venue,
            Long managerId) {

        if (!venue.getManagerId().equals(managerId)) {

            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You can only manage images of your own venues"
            );
        }
    }

    // 7. Build image retrieval URL

    private String buildImageUrl(Long venueId) {

        return "/api/venues/" + venueId + "/image";
    }

    // 8. Basic file validation

    private void validateFile(MultipartFile file) {

        if (file == null || file.isEmpty()) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Please select an image"
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {

            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "Image size must not exceed 5 MB"
            );
        }

        String contentType = file.getContentType();

        if (!"image/jpeg".equals(contentType)
                && !"image/png".equals(contentType)
                && !"image/webp".equals(contentType)) {

            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Only JPEG, PNG and WEBP images are allowed"
            );
        }
    }

    // 9. Validate actual binary file signature

    private String detectContentType(byte[] data) {

        // JPEG signature: FF D8 FF

        if (data.length >= 3
                && (data[0] & 0xFF) == 0xFF
                && (data[1] & 0xFF) == 0xD8
                && (data[2] & 0xFF) == 0xFF) {

            return "image/jpeg";
        }

        // PNG signature

        if (data.length >= 8
                && (data[0] & 0xFF) == 0x89
                && data[1] == 0x50
                && data[2] == 0x4E
                && data[3] == 0x47
                && data[4] == 0x0D
                && data[5] == 0x0A
                && data[6] == 0x1A
                && data[7] == 0x0A) {

            return "image/png";
        }

        // WEBP signature: RIFF....WEBP

        if (data.length >= 12
                && data[0] == 'R'
                && data[1] == 'I'
                && data[2] == 'F'
                && data[3] == 'F'
                && data[8] == 'W'
                && data[9] == 'E'
                && data[10] == 'B'
                && data[11] == 'P') {

            return "image/webp";
        }

        throw new ApiException(
                HttpStatus.BAD_REQUEST,
                "Invalid or unsupported image file"
        );
    }
}