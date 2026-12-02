package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Utilisateur;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<Utilisateur, Long> {
    @EntityGraph(attributePaths = {"profil", "societe", "agence"})
    Optional<Utilisateur> findByUsernameIgnoreCase(String username);

    @EntityGraph(attributePaths = {"profil", "societe", "agence"})
    @Query("SELECT u FROM Utilisateur u WHERE u.id = :id")
    Optional<Utilisateur> findByIdWithAssociations(@Param("id") Long id);

    boolean existsByUsernameIgnoreCase(String username);
    boolean existsByEmailIgnoreCase(String email);

    @EntityGraph(attributePaths = {"profil", "societe", "agence"})
    @Query("""
        SELECT u FROM Utilisateur u
        WHERE (:agenceId IS NULL OR u.agence.id = :agenceId)
          AND (:actif IS NULL OR u.actif = :actif)
          AND (:q IS NULL OR LOWER(u.nomComplet) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(u.username) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(u.matricule) LIKE LOWER(CONCAT('%', :q, '%')))
        ORDER BY u.id DESC
    """)
    Page<Utilisateur> searchScoped(
        @Param("agenceId") Long agenceId,
        @Param("actif") Boolean actif,
        @Param("q") String q,
        Pageable pageable
    );
}
