package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.HistoriqueOperation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HistoriqueOperationRepository extends JpaRepository<HistoriqueOperation, Long> {
    Page<HistoriqueOperation> findByAgenceIdOrderByIdDesc(Long agenceId, Pageable pageable);
}
