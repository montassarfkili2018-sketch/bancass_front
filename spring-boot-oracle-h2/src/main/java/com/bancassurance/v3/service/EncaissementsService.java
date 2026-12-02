package com.bancassurance.v3.service;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.EncaissementDtos.EncaissementDto;
import com.bancassurance.v3.dto.EncaissementDtos.EncaissementRequest;
import com.bancassurance.v3.dto.EncaissementDtos.StatistiquesEncaissementDto;
import com.bancassurance.v3.entity.Contrat;
import com.bancassurance.v3.entity.Encaissement;
import com.bancassurance.v3.entity.Quittance;
import com.bancassurance.v3.repository.ContratRepository;
import com.bancassurance.v3.repository.EncaissementRepository;
import com.bancassurance.v3.repository.QuittanceRepository;
import com.bancassurance.v3.security.UserPrincipal;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

/**
 * Lot 4 — EncaissementsService transactionnel :
 * - Contrôle des montants, statuts et périmètre agence
 * - Idempotence technique par clé X-Idempotency-Key
 * - Création atomique Encaissement + Quittance + mise à jour Contrat
 */
@Service
public class EncaissementsService {

    private final EncaissementRepository encaissementRepository;
    private final QuittanceRepository quittanceRepository;
    private final ContratRepository contratRepository;
    private final AuditService auditService;

    public EncaissementsService(
        EncaissementRepository encaissementRepository,
        QuittanceRepository quittanceRepository,
        ContratRepository contratRepository,
        AuditService auditService
    ) {
        this.encaissementRepository = encaissementRepository;
        this.quittanceRepository = quittanceRepository;
        this.contratRepository = contratRepository;
        this.auditService = auditService;
    }

    @Transactional
    public EncaissementDto enregistrerEncaissement(
        EncaissementRequest req,
        String idempotencyKey,
        UserPrincipal principal
    ) {
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            Optional<Encaissement> existing = encaissementRepository.findByIdempotencyKey(idempotencyKey.trim());
            if (existing.isPresent()) {
                return toDto(existing.get());
            }
        }

        Contrat contrat = contratRepository.findById(req.contratId())
            .orElseThrow(() -> new EntityNotFoundException("Contrat introuvable."));

        if (!principal.hasAllAgenciesScope() && !contrat.getAgenceId().equals(principal.agenceId())) {
            throw new AccessDeniedException("Encaissement refusé : contrat hors périmètre agence.");
        }
        if ("ANNULE".equals(contrat.getStatut())) {
            throw new IllegalStateException("Impossible d'encaisser sur un contrat annulé.");
        }
        if ("VERSEMENT_LIBRE".equals(req.typeOperation())
            && !"UNIVERSITY_INVESTI".equals(contrat.getProduitCode())
            && !"AVENIR_JEUNESSE".equals(contrat.getProduitCode())) {
            throw new IllegalArgumentException("Le versement libre est réservé aux contrats d'épargne.");
        }

        String numeroQuittance = "QUI-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        LocalDate dateValeur = req.dateValeur() != null ? req.dateValeur() : LocalDate.now();

        Encaissement enc = new Encaissement();
        enc.setIdempotencyKey(idempotencyKey != null && !idempotencyKey.isBlank() ? idempotencyKey.trim() : null);
        enc.setNumeroQuittance(numeroQuittance);
        enc.setContratId(contrat.getId());
        enc.setTypeOperation(req.typeOperation());
        enc.setModePaiement(req.modePaiement());
        enc.setMontant(req.montant());
        enc.setReferenceBancaire(req.referenceBancaire().trim());
        enc.setDateValeur(dateValeur);
        enc.setStatut("VALIDE");
        enc.setAgenceId(contrat.getAgenceId());
        enc.setOperateurId(principal.userId());
        Encaissement savedEnc = encaissementRepository.save(enc);

        Quittance quittance = new Quittance();
        quittance.setNumeroQuittance(numeroQuittance);
        quittance.setContrat(contrat);
        quittance.setEncaissement(savedEnc);
        quittance.setMontantTtc(req.montant());
        quittance.setDateEmission(dateValeur);
        quittance.setStatut("PAYEE");
        quittance.setAgenceId(contrat.getAgenceId());
        quittanceRepository.save(quittance);

        BigDecimal nouveauCumul = contrat.getMontantEncaisse().add(req.montant());
        contrat.setMontantEncaisse(nouveauCumul);
        if (nouveauCumul.compareTo(contrat.getPrimeTtc()) >= 0) {
            contrat.setStatut("ACTIF");
        }
        contratRepository.save(contrat);

        auditService.enregistrer(
            principal.userId(), principal.username(), principal.profilCode(),
            contrat.getAgenceId(), "Agence #" + contrat.getAgenceId(),
            "Gestion financière", req.typeOperation(), "QUITTANCE", numeroQuittance,
            "Encaissement de " + req.montant() + " TND sur " + contrat.getNumeroPolice()
        );

        return toDto(savedEnc);
    }

    public PageResponse<EncaissementDto> rechercher(
        UserPrincipal principal,
        Long agenceId,
        String typeOperation,
        int page,
        int size
    ) {
        Long scopedAgence = principal.hasAllAgenciesScope() ? agenceId : principal.agenceId();
        Page<Encaissement> p = encaissementRepository.searchScoped(
            scopedAgence, typeOperation, PageRequest.of(page, Math.min(size, 100))
        );
        return new PageResponse<>(
            p.getContent().stream().map(this::toDto).toList(),
            p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages()
        );
    }

    public StatistiquesEncaissementDto calculerStatistiques(UserPrincipal principal, Long agenceId) {
        Long scopedAgence = principal.hasAllAgenciesScope() ? agenceId : principal.agenceId();
        return new StatistiquesEncaissementDto(
            encaissementRepository.countScoped(scopedAgence),
            encaissementRepository.sumByTypeScoped(scopedAgence, "ENCAISSEMENT_TERME"),
            encaissementRepository.sumByTypeScoped(scopedAgence, "VERSEMENT_LIBRE"),
            encaissementRepository.sumByTypeScoped(scopedAgence, "REMBOURSEMENT_ANNULATION")
        );
    }

    private EncaissementDto toDto(Encaissement e) {
        return new EncaissementDto(
            e.getId(), e.getNumeroQuittance(), e.getContratId(),
            e.getTypeOperation(), e.getModePaiement(), e.getMontant(),
            e.getReferenceBancaire(), e.getDateValeur(), e.getStatut(),
            e.getAgenceId(), e.getOperateurId()
        );
    }
}
