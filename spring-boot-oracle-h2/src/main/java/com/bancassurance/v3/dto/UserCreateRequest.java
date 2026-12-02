package com.bancassurance.v3.dto;

import jakarta.validation.constraints.*;

public record UserCreateRequest(
    @NotBlank(message = "Le nom complet est obligatoire")
    @Size(min = 3, max = 150)
    String nomComplet,

    @NotBlank(message = "L'adresse email est obligatoire")
    @Email(message = "Format d'email invalide")
    @Size(max = 150)
    String email,

    @NotBlank(message = "L'identifiant est obligatoire")
    @Pattern(regexp = "^[a-zA-Z0-9._-]{3,60}$", message = "L'identifiant contient des caractères non autorisés")
    String username,

    @NotBlank(message = "Le mot de passe initial est obligatoire")
    @Size(min = 8, max = 128, message = "Le mot de passe doit contenir au moins 8 caractères")
    String password,

    @NotNull(message = "Le profil est obligatoire")
    @Positive(message = "Identifiant de profil invalide")
    Long profilId,

    @NotNull(message = "L'agence d'affectation est obligatoire")
    @Positive(message = "Identifiant d'agence invalide")
    Long agenceId
) {}
