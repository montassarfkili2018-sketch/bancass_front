package com.bancassurance.v3.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public final class EncaissementDtos {
    private EncaissementDtos() {}

    public record EncaissementRequest(
        @NotNull(message = "Le contrat est obligatoire")
        @Positive(message = "Identifiant de contrat invalide")
        Long contratId,

        @NotBlank(message = "Le type d'opération est obligatoire")
        @Pattern(regexp = "ENCAISSEMENT_TERME|VERSEMENT_LIBRE")
        String typeOperation,

        @NotBlank(message = "Le mode de paiement est obligatoire")
        @Pattern(regexp = "PRELEVEMENT_COMPTE|ESPECES|CHEQUE|VIREMENT")
        String modePaiement,

        @NotNull(message = "Le montant est obligatoire")
        @DecimalMin(value = "1.00", message = "Le montant doit être supérieur à 0")
        @DecimalMax(value = "50000000.00", message = "Montant hors plafond")
        BigDecimal montant,

        @NotBlank(message = "La référence bancaire est obligatoire")
        @Size(min = 3, max = 80)
        String referenceBancaire,

        LocalDate dateValeur
    ) {}

    public record EncaissementDto(
        Long id,
        String numeroQuittance,
        Long contratId,
        String typeOperation,
        String modePaiement,
        BigDecimal montant,
        String referenceBancaire,
        LocalDate dateValeur,
        String statut,
        Long agenceId,
        Long operateurId
    ) {}

    public record StatistiquesEncaissementDto(
        long nombreOperations,
        BigDecimal totalEncaissementsTerme,
        BigDecimal totalVersementsLibres,
        BigDecimal totalRemboursements
    ) {}
}
