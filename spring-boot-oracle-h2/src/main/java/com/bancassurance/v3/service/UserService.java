package com.bancassurance.v3.service;

import com.bancassurance.v3.dto.ApiDtos.PageResponse;
import com.bancassurance.v3.dto.ApiDtos.UserDto;
import com.bancassurance.v3.dto.UserCreateRequest;
import com.bancassurance.v3.dto.UserUpdateRequest;
import com.bancassurance.v3.entity.Agence;
import com.bancassurance.v3.entity.Profil;
import com.bancassurance.v3.entity.Utilisateur;
import com.bancassurance.v3.repository.AgencyRepository;
import com.bancassurance.v3.repository.UserProfileRepository;
import com.bancassurance.v3.repository.UserRepository;
import com.bancassurance.v3.security.UserPrincipal;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Lot 5 — UserService :
 * - Vérification des doublons (username, email)
 * - Validation agence / société / profil
 * - Blocage d'attribution ADMIN_SIEGE par un Chef d'Agence
 * - Historisation des créations et modifications sensibles
 */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final AgencyRepository agencyRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public UserService(
        UserRepository userRepository,
        UserProfileRepository profileRepository,
        AgencyRepository agencyRepository,
        PasswordEncoder passwordEncoder,
        AuditService auditService
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.agencyRepository = agencyRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    public PageResponse<UserDto> rechercher(
        UserPrincipal principal,
        String q,
        Long agenceId,
        Boolean actif,
        int page,
        int size
    ) {
        Long scopedAgence = principal.hasAllAgenciesScope() ? agenceId : principal.agenceId();
        String query = (q != null && !q.isBlank()) ? q.trim() : null;
        Page<Utilisateur> p = userRepository.searchScoped(
            scopedAgence, actif, query, PageRequest.of(page, Math.min(size, 100))
        );
        return new PageResponse<>(
            p.getContent().stream().map(this::toDto).toList(),
            p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages()
        );
    }

    @Transactional
    public UserDto creer(UserCreateRequest req, UserPrincipal actor) {
        String username = req.username().trim().toLowerCase();
        String email = req.email().trim().toLowerCase();

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new IllegalStateException("Cet identifiant utilisateur existe déjà.");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalStateException("Cette adresse email est déjà utilisée.");
        }

        Long targetAgenceId = actor.hasAllAgenciesScope() ? req.agenceId() : actor.agenceId();
        Agence agence = agencyRepository.findById(targetAgenceId)
            .orElseThrow(() -> new EntityNotFoundException("Agence introuvable."));
        if (!Boolean.TRUE.equals(agence.getActif())) {
            throw new IllegalStateException("Impossible d'affecter un utilisateur à une agence inactive.");
        }

        Profil profil = profileRepository.findById(req.profilId())
            .orElseThrow(() -> new EntityNotFoundException("Profil introuvable."));
        if (!actor.hasAllAgenciesScope() && "ADMIN_SIEGE".equals(profil.getCode())) {
            throw new AccessDeniedException("Seul un Administrateur Siège peut attribuer le profil ADMIN_SIEGE.");
        }

        Utilisateur user = new Utilisateur();
        user.setMatricule("MAT-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        user.setNomComplet(req.nomComplet().trim());
        user.setEmail(email);
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setProfil(profil);
        user.setSociete(agence.getSociete());
        user.setAgence(agence);
        user.setActif(true);
        user.setVerrouille(false);

        Utilisateur saved = userRepository.save(user);
        auditService.enregistrer(
            actor.userId(), actor.username(), actor.profilCode(),
            actor.agenceId(), agence.getLibelle(),
            "Administration", "CREATION_UTILISATEUR", "UTILISATEUR", saved.getUsername(),
            "Création utilisateur " + saved.getNomComplet() + " (" + profil.getCode() + ")"
        );
        return toDto(saved);
    }

    @Transactional
    public UserDto modifier(Long id, UserUpdateRequest req, UserPrincipal actor) {
        Utilisateur target = userRepository.findByIdWithAssociations(id)
            .orElseThrow(() -> new EntityNotFoundException("Utilisateur introuvable."));

        if (!actor.hasAllAgenciesScope() && !target.getAgence().getId().equals(actor.agenceId())) {
            throw new AccessDeniedException("Modification interdite hors périmètre agence.");
        }

        Profil profil = profileRepository.findById(req.profilId())
            .orElseThrow(() -> new EntityNotFoundException("Profil introuvable."));
        if (!actor.hasAllAgenciesScope() && "ADMIN_SIEGE".equals(profil.getCode())) {
            throw new AccessDeniedException("Attribution du profil ADMIN_SIEGE non autorisée.");
        }

        Long targetAgenceId = actor.hasAllAgenciesScope() ? req.agenceId() : actor.agenceId();
        Agence agence = agencyRepository.findById(targetAgenceId)
            .orElseThrow(() -> new EntityNotFoundException("Agence introuvable."));

        target.setNomComplet(req.nomComplet().trim());
        target.setEmail(req.email().trim().toLowerCase());
        target.setProfil(profil);
        target.setAgence(agence);
        target.setSociete(agence.getSociete());
        target.setActif(req.actif());
        target.setVerrouille(req.verrouille());

        Utilisateur saved = userRepository.save(target);
        auditService.enregistrer(
            actor.userId(), actor.username(), actor.profilCode(),
            actor.agenceId(), agence.getLibelle(),
            "Administration", "MODIFICATION_UTILISATEUR", "UTILISATEUR", saved.getUsername(),
            "Mise à jour profil=" + profil.getCode() + ", actif=" + saved.getActif() + ", verrouille=" + saved.getVerrouille()
        );
        return toDto(saved);
    }

    @Transactional
    public UserDto basculerStatut(Long id, UserPrincipal actor) {
        if (id.equals(actor.userId())) {
            throw new IllegalArgumentException("Impossible de modifier votre propre statut actif.");
        }
        Utilisateur target = userRepository.findByIdWithAssociations(id)
            .orElseThrow(() -> new EntityNotFoundException("Utilisateur introuvable."));
        if (!actor.hasAllAgenciesScope() && !target.getAgence().getId().equals(actor.agenceId())) {
            throw new AccessDeniedException("Opération interdite hors périmètre agence.");
        }

        target.setActif(!Boolean.TRUE.equals(target.getActif()));
        Utilisateur saved = userRepository.save(target);
        auditService.enregistrer(
            actor.userId(), actor.username(), actor.profilCode(),
            actor.agenceId(), target.getAgence().getLibelle(),
            "Administration", "BASCULE_STATUT_UTILISATEUR", "UTILISATEUR", saved.getUsername(),
            "Nouvel état actif=" + saved.getActif()
        );
        return toDto(saved);
    }

    private UserDto toDto(Utilisateur u) {
        return new UserDto(
            u.getId(), u.getMatricule(), u.getNomComplet(), u.getEmail(), u.getUsername(),
            u.getProfil().getId(), u.getProfil().getCode(), u.getProfil().getLibelle(),
            u.getSociete().getId(), u.getSociete().getRaisonSociale(),
            u.getAgence().getId(), u.getAgence().getCodeAgence(), u.getAgence().getLibelle(),
            u.getActif(), u.getVerrouille(), u.getCreatedAt()
        );
    }
}
