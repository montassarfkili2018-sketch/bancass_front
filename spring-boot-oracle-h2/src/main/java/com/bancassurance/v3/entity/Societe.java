package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "SOCIETES")
public class Societe {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_societes")
    @SequenceGenerator(name = "seq_societes", sequenceName = "SEQ_SOCIETES", allocationSize = 1)
    private Long id;

    @Column(name = "CODE", nullable = false, unique = true)
    private String code;

    @Column(name = "RAISON_SOCIALE", nullable = false)
    private String raisonSociale;

    @Column(name = "TYPE_ETABLISSEMENT", nullable = false)
    private String typeEtablissement;

    @Column(name = "ACTIF", nullable = false)
    private Boolean actif = true;
}
