package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Client;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClientRepository extends JpaRepository<Client, Long> {
    boolean existsByNumeroPieceIdentiteIgnoreCase(String numeroPieceIdentite);

    @Query("""
        SELECT c FROM Client c
        WHERE (:agenceId IS NULL OR c.agenceId = :agenceId)
          AND (:q IS NULL OR LOWER(c.nomComplet) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(c.numeroPieceIdentite) LIKE LOWER(CONCAT('%', :q, '%')))
        ORDER BY c.id DESC
    """)
    Page<Client> searchScoped(@Param("agenceId") Long agenceId, @Param("q") String q, Pageable pageable);
}
