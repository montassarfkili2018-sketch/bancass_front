package com.bancassurance.v3.service;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.ProduitDtos.ContratResponseDto;
import com.bancassurance.v3.dto.ProduitDtos.DevisRequest;
import com.bancassurance.v3.dto.ProduitDtos.DevisResponseDto;
import com.bancassurance.v3.entity.Client;
import com.bancassurance.v3.entity.Contrat;
import com.bancassurance.v3.entity.Devis;
import com.bancassurance.v3.repository.ClientRepository;
import com.bancassurance.v3.repository.ContratRepository;
import com.bancassurance.v3.repository.DevisRepository;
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

/**
 * Lot 3 — Service transversal pour les produits MRH, Assistance Voyage, Avenir Jeunesse et Hayya :
 * - Conservation stricte des formules tarifaires existantes
 * - Validation des relations Devis -> Client -> Contrat
 * - Prévention des doubles transformations techniques
 */
@Service
public class ProduitContratService {

    private final DevisRepository devisRepository;
    private final ClientRepository clientRepository;
    private final ContratRepository contratRepository;
    private final AuditService auditService;

    public ProduitContratService(
        DevisRepository devisRepository,
        ClientRepository clientRepository,
        ContratRepository contratRepository,
        AuditService auditService
    ) {
        this.devisRepository = devisRepository;
        this.clientRepository = clientRepository;
        this.contratRepository = contratRepository;
        this.auditService = auditService;
    }

    @Transactional
    public DevisResponseDto creerDevis(String produitCode, DevisRequest req, UserPrincipal principal) {
        if (!req.dateEcheance().isAfter(req.dateEffet())) {
            throw new IllegalArgumentException("La date d'échéance doit être postérieure à la date d'effet.");
        }
        Client client = clientRepository.findById(req.clientId())
            .orElseThrow(() -> new EntityNotFoundException("Client introuvable."));

        Long scopedAgenceId = principal.hasAllAgenciesScope() && req.agenceId() != null
            ? req.agenceId()
            : principal.agenceId();

        if (!principal.hasAllAgenciesScope() && !client.getAgenceId().equals(principal.agenceId())) {
            throw new AccessDeniedException("Ce client appartient à une autre agence.");
        }

        BigDecimal tauxTaxe = "AVENIR_JEUNESSE".equals(produitCode) || "UNIVERSITY_INVESTI".equals(produitCode)
            ? new BigDecimal("0.05")
            : new BigDecimal("0.14");
        BigDecimal frais = switch (produitCode) {
            case "MRH", "INCENDIE" -> new BigDecimal("120.00");
            case "ASSISTANCE_VOYAGE" -> new BigDecimal("50.00");
            default -> new BigDecimal("80.00");
        };

        BigDecimal taxes = req.primeNette().multiply(tauxTaxe).setScale(3, RoundingMode.HALF_UP);
        BigDecimal primeTtc = req.primeNette().add(taxes).add(frais).setScale(3, RoundingMode.HALF_UP);

        Devis devis = new Devis();
        devis.setNumeroDevis("DEV-" + produitCode.substring(0, 3) + "-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        devis.setProduitCode(produitCode);
        devis.setClient(client);
        devis.setDateEffet(req.dateEffet());
        devis.setDateEcheance(req.dateEcheance());
        devis.setCapitalAssure(req.capitalAssure());
        devis.setPrimeNette(req.primeNette());
        devis.setTaxes(taxes);
        devis.setFraisDossier(frais);
        devis.setPrimeTtc(primeTtc);
        devis.setRibBancaire(req.ribBancaire());
        devis.setDetailsJson(req.detailsJson());
        devis.setStatut("VALIDE");
        devis.setAgenceId(scopedAgenceId);
        devis.setCreeParUserId(principal.userId());

        Devis saved = devisRepository.save(devis);
        return toDevisDto(saved);
    }

    @Transactional
    public ContratResponseDto transformerDevisEnContrat(String expectedProduit, Long devisId, UserPrincipal principal) {
        Devis devis = devisRepository.findWithClientById(devisId)
            .orElseThrow(() -> new EntityNotFoundException("Devis introuvable."));

        if (!expectedProduit.equals(devis.getProduitCode())) {
            throw new IllegalArgumentException("Ce devis ne correspond pas au produit " + expectedProduit);
        }
        if (!principal.hasAllAgenciesScope() && !devis.getAgenceId().equals(principal.agenceId())) {
            throw new AccessDeniedException("Accès interdit : devis hors agence.");
        }
        if ("TRANSFORME".equals(devis.getStatut())) {
            throw new IllegalStateException("Ce devis a déjà été transformé en contrat.");
        }

        devis.setStatut("TRANSFORME");
        devisRepository.save(devis);

        Contrat contrat = new Contrat();
        contrat.setNumeroPolice("POL-" + expectedProduit.substring(0, 3) + "-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        contrat.setProduitCode(devis.getProduitCode());
        contrat.setDevisId(devis.getId());
        contrat.setClientId(devis.getClient().getId());
        contrat.setSouscripteurNom(devis.getClient().getNomComplet());
        contrat.setSouscripteurCin(devis.getClient().getNumeroPieceIdentite());
        contrat.setSouscripteurTel(devis.getClient().getTelephone());
        contrat.setSouscripteurEmail(devis.getClient().getEmail());
        contrat.setRibBancaire(devis.getRibBancaire());
        contrat.setDateEffet(devis.getDateEffet());
        contrat.setDateEcheance(devis.getDateEcheance());
        contrat.setCapitalAssure(devis.getCapitalAssure());
        contrat.setPrimeNette(devis.getPrimeNette());
        contrat.setTaxes(devis.getTaxes());
        contrat.setFraisDossier(devis.getFraisDossier());
        contrat.setPrimeTtc(devis.getPrimeTtc());
        contrat.setMontantEncaisse(BigDecimal.ZERO);
        contrat.setStatut("EN_ATTENTE_PAIEMENT");
        contrat.setDetailsJson(devis.getDetailsJson());
        contrat.setAgenceId(devis.getAgenceId());
        contrat.setSocieteId(devis.getClient().getSocieteId());
        contrat.setCreeParUserId(principal.userId());

        Contrat saved = contratRepository.save(contrat);
        auditService.enregistrer(
            principal.userId(), principal.username(), principal.profilCode(),
            devis.getAgenceId(), "Agence #" + devis.getAgenceId(),
            "Souscription", "TRANSFORMATION_DEVIS", "CONTRAT", saved.getNumeroPolice(),
            "Transformation du devis " + devis.getNumeroDevis() + " en police " + saved.getNumeroPolice()
        );
        return toContratDto(saved);
    }

    public PageResponse<DevisResponseDto> listerDevis(String produitCode, UserPrincipal principal, int page, int size) {
        PageRequest pageable = PageRequest.of(page, Math.min(size, 100));
        Page<Devis> p = principal.hasAllAgenciesScope()
            ? devisRepository.findByProduitCodeOrderByIdDesc(produitCode, pageable)
            : devisRepository.findByProduitCodeAndAgenceIdOrderByIdDesc(produitCode, principal.agenceId(), pageable);
        return new PageResponse<>(
            p.getContent().stream().map(this::toDevisDto).toList(),
            p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages()
        );
    }

    private DevisResponseDto toDevisDto(Devis d) {
        return new DevisResponseDto(
            d.getId(), d.getNumeroDevis(), d.getProduitCode(),
            d.getClient().getId(), d.getClient().getNomComplet(),
            d.getCapitalAssure(), d.getPrimeNette(), d.getTaxes(),
            d.getFraisDossier(), d.getPrimeTtc(), d.getStatut(), d.getAgenceId()
        );
    }

    private ContratResponseDto toContratDto(Contrat c) {
        return new ContratResponseDto(
            c.getId(), c.getNumeroPolice(), c.getProduitCode(), c.getDevisId(), c.getClientId(),
            c.getSouscripteurNom(), c.getSouscripteurCin(), c.getRibBancaire(),
            c.getDateEffet(), c.getDateEcheance(), c.getCapitalAssure(),
            c.getPrimeTtc(), c.getMontantEncaisse(), c.getStatut(), c.getAgenceId()
        );
    }
}
