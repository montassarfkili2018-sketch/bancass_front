package com.bancassurance.v3.controller;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.EncaissementDtos.EncaissementDto;
import com.bancassurance.v3.dto.EncaissementDtos.EncaissementRequest;
import com.bancassurance.v3.dto.EncaissementDtos.StatistiquesEncaissementDto;
import com.bancassurance.v3.security.UserPrincipal;
import com.bancassurance.v3.service.EncaissementsService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

/**
 * Lot 2 & Lot 4 — EncaissementsController sécurisé :
 * - DTO stricts en entrée/sortie (aucune entité JPA exposée)
 * - Clé d'idempotence obligatoire/supportée contre les doubles traitements
 * - Pagination bornée (max 100) et statistiques agrégées en base
 */
@RestController
@RequestMapping("/api/encaissements")
@Validated
public class EncaissementsController {

    private final EncaissementsService encaissementsService;

    public EncaissementsController(EncaissementsService encaissementsService) {
        this.encaissementsService = encaissementsService;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('FINANCE_ENCAISSEMENT')")
    public ResponseEntity<EncaissementDto> encaisser(
        @Valid @RequestBody EncaissementRequest request,
        @RequestHeader(value = "X-Idempotency-Key", required = false) String idempotencyKey,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        EncaissementDto dto = encaissementsService.enregistrerEncaissement(request, idempotencyKey, principal);
        return ResponseEntity.status(HttpStatus.CREATED).body(dto);
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CONSULTATION_REGLEMENTS')")
    public ResponseEntity<PageResponse<EncaissementDto>> lister(
        @RequestParam(required = false) @Positive Long agenceId,
        @RequestParam(required = false) String typeOperation,
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "25") @Min(1) @Max(100) int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(encaissementsService.rechercher(principal, agenceId, typeOperation, page, size));
    }

    @GetMapping("/statistiques")
    @PreAuthorize("hasAuthority('CONSULTATION_REGLEMENTS')")
    public ResponseEntity<StatistiquesEncaissementDto> statistiques(
        @RequestParam(required = false) @Positive Long agenceId,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(encaissementsService.calculerStatistiques(principal, agenceId));
    }
}
