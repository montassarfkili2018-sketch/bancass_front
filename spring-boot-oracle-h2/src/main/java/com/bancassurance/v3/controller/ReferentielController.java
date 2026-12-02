package com.bancassurance.v3.controller;

import com.bancassurance.v3.entity.Localite;
import com.bancassurance.v3.entity.Profession;
import com.bancassurance.v3.entity.TypeRue;
import jakarta.persistence.EntityManager;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Lot 2 & Lot 6 — Référentiels & Localisation (exposition DTO stricte)
 */
@RestController
@RequestMapping("/api/referentiels")
public class ReferentielController {

    public record ProfessionDto(String id, String code, String libelle) {}
    public record TypeRueDto(String id, String code, String libelle) {}
    public record LocaliteDto(Long id, String codePostal, String ville, String region) {}

    private final EntityManager em;

    public ReferentielController(EntityManager em) {
        this.em = em;
    }

    @GetMapping("/professions")
    public ResponseEntity<List<ProfessionDto>> professions() {
        List<ProfessionDto> list = em.createQuery("SELECT p FROM Profession p WHERE p.actif = true ORDER BY p.libelle", Profession.class)
            .getResultList()
            .stream()
            .map(p -> new ProfessionDto(p.getCode(), p.getCode(), p.getLibelle()))
            .toList();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/types-rue")
    public ResponseEntity<List<TypeRueDto>> typesRue() {
        List<TypeRueDto> list = em.createQuery("SELECT t FROM TypeRue t ORDER BY t.libelle", TypeRue.class)
            .getResultList()
            .stream()
            .map(t -> new TypeRueDto(t.getCode(), t.getCode(), t.getLibelle()))
            .toList();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/localites")
    public ResponseEntity<List<LocaliteDto>> localites(@RequestParam(required = false) String codePostal) {
        List<Localite> rows;
        if (codePostal != null && !codePostal.isBlank()) {
            rows = em.createQuery("SELECT l FROM Localite l WHERE l.codePostal LIKE :cp ORDER BY l.ville", Localite.class)
                .setParameter("cp", codePostal.trim() + "%")
                .setMaxResults(50)
                .getResultList();
        } else {
            rows = em.createQuery("SELECT l FROM Localite l ORDER BY l.ville", Localite.class)
                .setMaxResults(100)
                .getResultList();
        }
        return ResponseEntity.ok(
            rows.stream().map(l -> new LocaliteDto(l.getId(), l.getCodePostal(), l.getVille(), l.getRegion())).toList()
        );
    }
}
