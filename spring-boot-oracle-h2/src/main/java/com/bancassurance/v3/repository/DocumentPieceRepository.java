package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.DocumentPiece;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DocumentPieceRepository extends JpaRepository<DocumentPiece, Long> {
    List<DocumentPiece> findByAgenceIdOrderByIdDesc(Long agenceId);
    List<DocumentPiece> findByContratIdOrderByIdDesc(Long contratId);
}
