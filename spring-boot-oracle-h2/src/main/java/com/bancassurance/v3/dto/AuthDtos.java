package com.bancassurance.v3.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
        @NotBlank(message = "L'identifiant est obligatoire")
        @Size(min = 3, max = 80)
        String username,

        @NotBlank(message = "Le mot de passe est obligatoire")
        @Size(min = 6, max = 128)
        String password
    ) {}

    public record UserSessionDto(
        Long id,
        String matricule,
        String nomComplet,
        String email,
        String username,
        String profilCode,
        String profilLibelle,
        Long societeId,
        String societeNom,
        Long agenceId,
        String agenceCode,
        String agenceLibelle,
        List<String> permissions
    ) {}

    public record AuthResponse(
        String token,
        String tokenType,
        UserSessionDto user
    ) {}
}
