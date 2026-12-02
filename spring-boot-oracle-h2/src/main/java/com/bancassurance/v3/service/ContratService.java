package com.bancassurance.v3.service;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.ProduitDtos.ContratResponseDto;
import com.bancassurance.v3.entity.Contrat;
import com.bancassurance.v3.repository.ContratRepository;
import com.bancassurance.v3.security.UserPrincipal;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.UUID;

@Service
public class ContratService {

    private final ContratRepository contratRepository;

    public ContratService(ContratRepository contratRepository) {
        this.contratRepository = contratRepository;
    }

    @Transactional
    public ContratResponseDto souscrire(Contrat demande, UserPrincipal principal) {
        Long effectiveAgenceId = principal.hasAllAgenciesScope() && demande.getAgenceId() != null
            ? demande.getAgenceId()
            : principal.agenceId();

        BigDecimal tauxTaxe = "UNIVERSITY_INVESTI".equals(demande.getProduitCode())
            ? new BigDecimal("0.05")
            : new BigDecimal("0.14");
        BigDecimal frais = switch (demande.getProduitCode()) {
            case "ASSISTANCE_VOYAGE" -> new BigDecimal("50.00");
            case "INCENDIE", "MRH" -> new BigDecimal("120.00");
            default -> new BigDecimal("80.00");
        };

        BigDecimal taxes = demande.getPrimeNette().multiply(tauxTaxe).setScale(3, RoundingMode.HALF_UP);
        BigDecimal primeTtc = demande.getPrimeNette().add(taxes).add(frais).setScale(3, RoundingMode.HALF_UP);

        demande.setAgenceId(effectiveAgenceId);
        demande.setCreeParUserId(principal.userId());
        demande.setTaxes(taxes);
        demande.setFraisDossier(frais);
        demande.setPrimeTtc(primeTtc);
        demande.setStatut(demande.getMontantEncaisse().compareTo(primeTtc) >= 0 ? "ACTIF" : "EN_ATTENTE_PAIEMENT");
        demande.setNumeroPolice("POL-" + demande.getProduitCode().substring(0, 3) + "-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        return toDto(contratRepository.save(demande));
    }

    public PageResponse<ContratResponseDto> rechercher(
        UserPrincipal principal,
        Long agenceId,
        String produitCode,
        String statut,
        String q,
        int page,
        int size
    ) {
        Long scopedAgence = principal.hasAllAgenciesScope() ? agenceId : principal.agenceId();
        String query = (q != null && !q.isBlank()) ? q.trim() : null;
        Page<Contrat> p = contratRepository.searchScoped(
            scopedAgence, produitCode, statut, query, PageRequest.of(page, Math.min(size, 100))
        );
        return new PageResponse<>(
            p.getContent().stream().map(this::toDto).toList(),
            p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages()
        );
    }

    @Transactional
    public void annuler(Long contratId, String motif, UserPrincipal principal) {
        Contrat contrat = contratRepository.findById(contratId)
            .orElseThrow(() -> new EntityNotFoundException("Contrat introuvable"));
        if (!principal.hasAllAgenciesScope() && !contrat.getAgenceId().equals(principal.agenceId())) {
            throw new AccessDeniedException("Annulation refusée : contrat hors agence.");
        }
        contrat.setStatut("ANNULE");
        contrat.setMotifAnnulation(motif);
        contrat.setDateAnnulation(LocalDate.now());
        contratRepository.save(contrat);
    }

    private ContratResponseDto toDto(Contrat c) {
        return new ContratResponseDto(
            c.getId(), c.getNumeroPolice(), c.getProduitCode(), c.getDevisId(), c.getClientId(),
            c.getSouscripteurNom(), c.getSouscripteurCin(), c.getRibBancaire(),
            c.getDateEffet(), c.getDateEcheance(), c.getCapitalAssure(),
            c.getPrimeTtc(), c.getMontantEncaisse(), c.getStatut(), c.getAgenceId()
        );
    }
}
