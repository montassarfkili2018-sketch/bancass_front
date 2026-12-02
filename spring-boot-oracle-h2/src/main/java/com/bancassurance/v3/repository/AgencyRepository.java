package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Agence;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AgencyRepository extends JpaRepository<Agence, Long> {
    @EntityGraph(attributePaths = {"societe"})
    List<Agence> findByActifTrueOrderByCodeAgenceAsc();
}
