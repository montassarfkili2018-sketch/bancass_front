package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Contrat;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ContratRepository extends JpaRepository<Contrat, Long> {
    boolean existsByNumeroPolice(String numeroPolice);

    @Query("""
        SELECT c FROM Contrat c
        WHERE (:agenceId IS NULL OR c.agenceId = :agenceId)
          AND (:produitCode IS NULL OR c.produitCode = :produitCode)
          AND (:statut IS NULL OR c.statut = :statut)
          AND (:query IS NULL OR LOWER(c.numeroPolice) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(c.souscripteurNom) LIKE LOWER(CONCAT('%', :query, '%'))
               OR LOWER(c.souscripteurCin) LIKE LOWER(CONCAT('%', :query, '%')))
        ORDER BY c.id DESC
    """)
    Page<Contrat> searchScoped(
        @Param("agenceId") Long agenceId,
        @Param("produitCode") String produitCode,
        @Param("statut") String statut,
        @Param("query") String query,
        Pageable pageable
    );
}
