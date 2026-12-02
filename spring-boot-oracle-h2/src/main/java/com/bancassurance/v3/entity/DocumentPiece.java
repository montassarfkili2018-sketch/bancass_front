package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "DOCUMENTS")
public class DocumentPiece {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_docs")
    @SequenceGenerator(name = "seq_docs", sequenceName = "SEQ_DOCUMENTS", allocationSize = 1)
    private Long id;

    @Column(name = "CONTRAT_ID", nullable = false)
    private Long contratId;

    @Column(name = "TYPE_PIECE", nullable = false)
    private String typePiece;

    @Column(name = "NOM_FICHIER", nullable = false)
    private String nomFichier;

    @Column(name = "MIME_TYPE", nullable = false)
    private String mimeType;

    @Column(name = "TAILLE_OCTETS", nullable = false)
    private Long tailleOctets;

    @Column(name = "STATUT_VALIDATION", nullable = false)
    private String statutValidation;

    @Lob
    @Column(name = "CONTENU_BASE64", nullable = false)
    private String contenuBase64;

    @Column(name = "COMMENTAIRE")
    private String commentaire;

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "UPLOAD_PAR_USER_ID", nullable = false)
    private Long uploadParUserId;

    @Column(name = "CREATED_AT", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
