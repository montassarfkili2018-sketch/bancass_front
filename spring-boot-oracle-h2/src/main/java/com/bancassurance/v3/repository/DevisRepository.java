package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Devis;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface DevisRepository extends JpaRepository<Devis, Long> {
    @EntityGraph(attributePaths = {"client"})
    Page<Devis> findByProduitCodeAndAgenceIdOrderByIdDesc(String produitCode, Long agenceId, Pageable pageable);

    @EntityGraph(attributePaths = {"client"})
    Page<Devis> findByProduitCodeOrderByIdDesc(String produitCode, Pageable pageable);

    @EntityGraph(attributePaths = {"client"})
    Optional<Devis> findWithClientById(Long id);

    boolean existsByNumeroDevis(String numeroDevis);
}
