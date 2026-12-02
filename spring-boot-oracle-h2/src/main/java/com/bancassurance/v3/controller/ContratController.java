package com.bancassurance.v3.controller;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.ProduitDtos.ContratResponseDto;
import com.bancassurance.v3.security.UserPrincipal;
import com.bancassurance.v3.service.ContratService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/contrats")
@Validated
public class ContratController {

    public record AnnulationRequest(
        @NotBlank(message = "Le motif d'annulation est obligatoire")
        @Size(min = 5, max = 300)
        String motif
    ) {}

    private final ContratService contratService;

    public ContratController(ContratService contratService) {
        this.contratService = contratService;
    }

    @GetMapping("/recherche")
    @PreAuthorize("hasAuthority('CONSULTATION_CONTRATS')")
    public ResponseEntity<PageResponse<ContratResponseDto>> rechercher(
        @RequestParam(required = false) @Positive Long agenceId,
        @RequestParam(required = false) String produitCode,
        @RequestParam(required = false) String statut,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(contratService.rechercher(principal, agenceId, produitCode, statut, q, page, size));
    }

    @PostMapping("/{id}/annulation")
    @PreAuthorize("hasAuthority('FINANCE_ANNULATION')")
    public ResponseEntity<Map<String, Boolean>> annuler(
        @PathVariable @Positive Long id,
        @RequestBody AnnulationRequest payload,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        contratService.annuler(id, payload.motif(), principal);
        return ResponseEntity.ok(Map.of("ok", true));
    }
}
