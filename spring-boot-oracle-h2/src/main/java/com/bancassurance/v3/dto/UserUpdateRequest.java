package com.bancassurance.v3.dto;

import jakarta.validation.constraints.*;

public record UserUpdateRequest(
    @NotBlank(message = "Le nom complet est obligatoire")
    @Size(min = 3, max = 150)
    String nomComplet,

    @NotBlank(message = "L'adresse email est obligatoire")
    @Email(message = "Format d'email invalide")
    @Size(max = 150)
    String email,

    @NotNull(message = "Le profil est obligatoire")
    @Positive
    Long profilId,

    @NotNull(message = "L'agence est obligatoire")
    @Positive
    Long agenceId,

    @NotNull
    Boolean actif,

    @NotNull
    Boolean verrouille
) {}
