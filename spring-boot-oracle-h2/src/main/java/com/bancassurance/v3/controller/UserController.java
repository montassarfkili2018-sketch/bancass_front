package com.bancassurance.v3.controller;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.ApiDtos.UserDto;
import com.bancassurance.v3.dto.UserCreateRequest;
import com.bancassurance.v3.dto.UserUpdateRequest;
import com.bancassurance.v3.security.UserPrincipal;
import com.bancassurance.v3.service.UserService;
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
 * Lot 2 & Lot 5 — UserController sécurisé :
 * - Aucune entité JPA exposée (DTO UserDto uniquement)
 * - Validation stricte des identifiants (@Positive) et pagination bornée (size <= 100)
 * - Cloisonnement agence et habilitations RBAC
 */
@RestController
@RequestMapping("/api/admin/utilisateurs")
@Validated
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('ADMIN_UTILISATEURS')")
    public ResponseEntity<PageResponse<UserDto>> rechercher(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) @Positive Long agenceId,
        @RequestParam(required = false) Boolean actif,
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(userService.rechercher(principal, q, agenceId, actif, page, size));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('ADMIN_UTILISATEURS')")
    public ResponseEntity<UserDto> creer(
        @Valid @RequestBody UserCreateRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.creer(request, principal));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('ADMIN_UTILISATEURS')")
    public ResponseEntity<UserDto> modifier(
        @PathVariable @Positive(message = "Identifiant utilisateur invalide") Long id,
        @Valid @RequestBody UserUpdateRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(userService.modifier(id, request, principal));
    }

    @PatchMapping("/{id}/toggle-statut")
    @PreAuthorize("hasAuthority('ADMIN_UTILISATEURS')")
    public ResponseEntity<UserDto> basculerStatut(
        @PathVariable @Positive Long id,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(userService.basculerStatut(id, principal));
    }
}
