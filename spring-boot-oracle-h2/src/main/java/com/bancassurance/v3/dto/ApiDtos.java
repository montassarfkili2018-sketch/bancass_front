package com.bancassurance.v3.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class ApiDtos {
    private ApiDtos() {}

    public record UserDto(
        Long id,
        String matricule,
        String nomComplet,
        String email,
        String username,
        Long profilId,
        String profilCode,
        String profilLibelle,
        Long societeId,
        String societeNom,
        Long agenceId,
        String agenceCode,
        String agenceLibelle,
        Boolean actif,
        Boolean verrouille,
        LocalDateTime createdAt
    ) {}

    public record PageResponse<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages
    ) {}

    public record ApiErrorResponse(
        int status,
        String error,
        String message,
        String path,
        LocalDateTime timestamp,
        List<String> details
    ) {}
}
