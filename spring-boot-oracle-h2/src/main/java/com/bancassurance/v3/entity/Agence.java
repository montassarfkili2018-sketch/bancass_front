package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "AGENCES")
public class Agence {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_agences")
    @SequenceGenerator(name = "seq_agences", sequenceName = "SEQ_AGENCES", allocationSize = 1)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "SOCIETE_ID", nullable = false)
    private Societe societe;

    @Column(name = "CODE_AGENCE", nullable = false, unique = true)
    private String codeAgence;

    @Column(name = "LIBELLE", nullable = false)
    private String libelle;

    @Column(name = "VILLE", nullable = false)
    private String ville;

    @Column(name = "ADRESSE")
    private String adresse;

    @Column(name = "TELEPHONE")
    private String telephone;

    @Column(name = "ACTIF", nullable = false)
    private Boolean actif = true;
}
