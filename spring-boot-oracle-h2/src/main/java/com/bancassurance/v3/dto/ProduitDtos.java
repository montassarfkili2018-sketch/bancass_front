package com.bancassurance.v3.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public final class ProduitDtos {
    private ProduitDtos() {}

    public record DevisRequest(
        @NotNull(message = "Le client est obligatoire")
        @Positive
        Long clientId,

        @NotNull(message = "Le capital assuré est obligatoire")
        @DecimalMin(value = "1000.00", message = "Capital assuré insuffisant")
        BigDecimal capitalAssure,

        @NotNull(message = "La prime nette calculée est requise")
        @DecimalMin(value = "50.00")
        BigDecimal primeNette,

        @NotNull(message = "La date d'effet est obligatoire")
        LocalDate dateEffet,

        @NotNull(message = "La date d'échéance est obligatoire")
        LocalDate dateEcheance,

        @NotBlank(message = "Le RIB bancaire est obligatoire")
        @Pattern(regexp = "^[0-9]{20,34}$", message = "Format RIB invalide")
        String ribBancaire,

        @Size(max = 2000)
        String detailsJson,

        @Positive
        Long agenceId
    ) {}

    public record DevisResponseDto(
        Long id,
        String numeroDevis,
        String produitCode,
        Long clientId,
        String clientNom,
        BigDecimal capitalAssure,
        BigDecimal primeNette,
        BigDecimal taxes,
        BigDecimal fraisDossier,
        BigDecimal primeTtc,
        String statut,
        Long agenceId
    ) {}

    public record ContratResponseDto(
        Long id,
        String numeroPolice,
        String produitCode,
        Long devisId,
        Long clientId,
        String souscripteurNom,
        String souscripteurCin,
        String ribBancaire,
        LocalDate dateEffet,
        LocalDate dateEcheance,
        BigDecimal capitalAssure,
        BigDecimal primeTtc,
        BigDecimal montantEncaisse,
        String statut,
        Long agenceId
    ) {}
}
