package com.anurag.venue_service.dto;

import com.anurag.venue_service.entity.Sport;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SportDto {
    private Long id;
    private String name;
    private String icon;

    public static SportDto fromEntity(Sport sport) {
        return SportDto.builder()
                .id(sport.getId())
                .name(sport.getName())
                .icon(sport.getIcon())
                .build();
    }
}