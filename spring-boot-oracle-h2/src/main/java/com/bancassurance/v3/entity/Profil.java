package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "PROFILS")
public class Profil {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_profils")
    @SequenceGenerator(name = "seq_profils", sequenceName = "SEQ_PROFILS", allocationSize = 1)
    private Long id;

    @Column(name = "CODE", nullable = false, unique = true)
    private String code;

    @Column(name = "LIBELLE", nullable = false)
    private String libelle;

    @Column(name = "DESCRIPTION")
    private String description;

    @Column(name = "NIVEAU_ACCES", nullable = false)
    private Integer niveauAcces;

    @Lob
    @Column(name = "PERMISSIONS_JSON", nullable = false)
    private String permissionsJson;
}
