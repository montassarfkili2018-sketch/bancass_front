package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "HISTORIQUE_OPERATIONS")
public class HistoriqueOperation {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_hist")
    @SequenceGenerator(name = "seq_hist", sequenceName = "SEQ_HISTORIQUE", allocationSize = 1)
    private Long id;

    @Column(name = "HORODATAGE", nullable = false)
    private LocalDateTime horodatage = LocalDateTime.now();

    @Column(name = "UTILISATEUR_ID", nullable = false)
    private Long utilisateurId;

    @Column(name = "UTILISATEUR_NOM", nullable = false)
    private String utilisateurNom;

    @Column(name = "PROFIL_CODE", nullable = false)
    private String profilCode;

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "AGENCE_LIBELLE", nullable = false)
    private String agenceLibelle;

    @Column(name = "MODULE", nullable = false)
    private String module;

    @Column(name = "ACTION", nullable = false)
    private String action;

    @Column(name = "ENTITE_TYPE", nullable = false)
    private String entiteType;

    @Column(name = "ENTITE_REF", nullable = false)
    private String entiteRef;

    @Column(name = "DETAILS", nullable = false)
    private String details;
}
