package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Encaissement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Optional;

public interface EncaissementRepository extends JpaRepository<Encaissement, Long> {
    Optional<Encaissement> findByIdempotencyKey(String idempotencyKey);

    @Query("""
        SELECT e FROM Encaissement e
        WHERE (:agenceId IS NULL OR e.agenceId = :agenceId)
          AND (:typeOperation IS NULL OR e.typeOperation = :typeOperation)
        ORDER BY e.id DESC
    """)
    Page<Encaissement> searchScoped(
        @Param("agenceId") Long agenceId,
        @Param("typeOperation") String typeOperation,
        Pageable pageable
    );

    @Query("""
        SELECT COUNT(e) FROM Encaissement e
        WHERE (:agenceId IS NULL OR e.agenceId = :agenceId)
    """)
    long countScoped(@Param("agenceId") Long agenceId);

    @Query("""
        SELECT COALESCE(SUM(e.montant), 0) FROM Encaissement e
        WHERE (:agenceId IS NULL OR e.agenceId = :agenceId)
          AND e.typeOperation = :typeOperation
    """)
    BigDecimal sumByTypeScoped(@Param("agenceId") Long agenceId, @Param("typeOperation") String typeOperation);
}
