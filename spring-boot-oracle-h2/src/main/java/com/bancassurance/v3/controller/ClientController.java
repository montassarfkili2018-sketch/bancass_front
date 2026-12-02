package com.bancassurance.v3.controller;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.entity.Client;
import com.bancassurance.v3.repository.AgencyRepository;
import com.bancassurance.v3.repository.ClientRepository;
import com.bancassurance.v3.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/clients")
@Validated
public class ClientController {

    public record ClientCreateRequest(
        @NotBlank @Pattern(regexp = "CIN|PASSEPORT|RC") String typePieceIdentite,
        @NotBlank @Size(min = 4, max = 40) String numeroPieceIdentite,
        @NotBlank @Size(min = 3, max = 150) String nomComplet,
        @NotBlank @Pattern(regexp = "^[+0-9 .-]{8,25}$", message = "Numéro de téléphone invalide") String telephone,
        @Email String email,
        String professionCode,
        String typeRueCode,
        @Size(max = 200) String adresseLigne,
        @Pattern(regexp = "^[0-9]{5}$", message = "Code postal à 5 chiffres requis") String codePostal,
        @NotBlank @Size(max = 100) String ville
    ) {}

    public record ClientDto(
        Long id,
        String typePieceIdentite,
        String numeroPieceIdentite,
        String nomComplet,
        String telephone,
        String email,
        String professionCode,
        String codePostal,
        String ville,
        Long agenceId
    ) {}

    private final ClientRepository clientRepository;
    private final AgencyRepository agencyRepository;

    public ClientController(ClientRepository clientRepository, AgencyRepository agencyRepository) {
        this.clientRepository = clientRepository;
        this.agencyRepository = agencyRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CONSULTATION_CONTRATS')")
    public ResponseEntity<PageResponse<ClientDto>> rechercher(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) @Positive Long agenceId,
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Long scoped = principal.hasAllAgenciesScope() ? agenceId : principal.agenceId();
        String query = (q != null && !q.isBlank()) ? q.trim() : null;
        Page<Client> res = clientRepository.searchScoped(scoped, query, PageRequest.of(page, size));
        return ResponseEntity.ok(new PageResponse<>(
            res.getContent().stream().map(this::toDto).toList(),
            res.getNumber(), res.getSize(), res.getTotalElements(), res.getTotalPages()
        ));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('SOUSCRIPTION_CREATE')")
    public ResponseEntity<ClientDto> creer(
        @Valid @RequestBody ClientCreateRequest req,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        String numPiece = req.numeroPieceIdentite().trim().toUpperCase();
        if (clientRepository.existsByNumeroPieceIdentiteIgnoreCase(numPiece)) {
            throw new IllegalStateException("Un client existe déjà avec ce numéro de pièce d'identité.");
        }

        var agence = agencyRepository.findById(principal.agenceId())
            .orElseThrow(() -> new IllegalStateException("Agence utilisateur introuvable."));

        Client client = new Client();
        client.setTypePieceIdentite(req.typePieceIdentite());
        client.setNumeroPieceIdentite(numPiece);
        client.setNomComplet(req.nomComplet().trim());
        client.setTelephone(req.telephone().trim());
        client.setEmail(req.email());
        client.setProfessionCode(req.professionCode());
        client.setTypeRueCode(req.typeRueCode());
        client.setAdresseLigne(req.adresseLigne());
        client.setCodePostal(req.codePostal());
        client.setVille(req.ville().trim());
        client.setAgenceId(agence.getId());
        client.setSocieteId(agence.getSociete().getId());

        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(clientRepository.save(client)));
    }

    private ClientDto toDto(Client c) {
        return new ClientDto(
            c.getId(), c.getTypePieceIdentite(), c.getNumeroPieceIdentite(),
            c.getNomComplet(), c.getTelephone(), c.getEmail(),
            c.getProfessionCode(), c.getCodePostal(), c.getVille(), c.getAgenceId()
        );
    }
}
