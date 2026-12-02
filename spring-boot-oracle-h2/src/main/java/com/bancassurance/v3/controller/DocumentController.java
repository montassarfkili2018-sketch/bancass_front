package com.bancassurance.v3.controller;

import com.bancassurance.v3.entity.Contrat;
import com.bancassurance.v3.entity.DocumentPiece;
import com.bancassurance.v3.repository.ContratRepository;
import com.bancassurance.v3.repository.DocumentPieceRepository;
import com.bancassurance.v3.security.UserPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DocumentPieceRepository documentRepository;
    private final ContratRepository contratRepository;

    public DocumentController(DocumentPieceRepository documentRepository, ContratRepository contratRepository) {
        this.documentRepository = documentRepository;
        this.contratRepository = contratRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CONSULTATION_CONTRATS')")
    public ResponseEntity<List<DocumentPiece>> lister(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal.hasAllAgenciesScope()) {
            return ResponseEntity.ok(documentRepository.findAll());
        }
        return ResponseEntity.ok(documentRepository.findByAgenceIdOrderByIdDesc(principal.agenceId()));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('DOCUMENTS_UPLOAD')")
    public ResponseEntity<DocumentPiece> deposerPiece(
        @RequestBody DocumentPiece piece,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        Contrat contrat = contratRepository.findById(piece.getContratId())
            .orElseThrow(() -> new IllegalArgumentException("Contrat introuvable"));
        if (!principal.hasAllAgenciesScope() && !contrat.getAgenceId().equals(principal.agenceId())) {
            throw new AccessDeniedException("Dépôt interdit hors agence.");
        }
        piece.setAgenceId(contrat.getAgenceId());
        piece.setUploadParUserId(principal.userId());
        piece.setStatutValidation("RECU");
        return ResponseEntity.ok(documentRepository.save(piece));
    }
}
