package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Quittance;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface QuittanceRepository extends JpaRepository<Quittance, Long> {
    Optional<Quittance> findByNumeroQuittance(String numeroQuittance);

    @EntityGraph(attributePaths = {"contrat", "encaissement"})
    Page<Quittance> findByAgenceIdOrderByIdDesc(Long agenceId, Pageable pageable);
}
