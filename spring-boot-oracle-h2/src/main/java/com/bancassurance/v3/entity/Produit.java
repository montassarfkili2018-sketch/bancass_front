package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;

@Data
@Entity
@Table(name = "PRODUITS")
public class Produit {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_produits")
    @SequenceGenerator(name = "seq_produits", sequenceName = "SEQ_PRODUITS", allocationSize = 1)
    private Long id;

    @Column(name = "CODE", nullable = false, unique = true)
    private String code;

    @Column(name = "LIBELLE", nullable = false)
    private String libelle;

    @Column(name = "CATEGORIE", nullable = false)
    private String categorie;

    @Column(name = "TAUX_TAXE", nullable = false, precision = 8, scale = 4)
    private BigDecimal tauxTaxe;

    @Column(name = "FRAIS_DOSSIER", nullable = false, precision = 12, scale = 3)
    private BigDecimal fraisDossier;

    @Column(name = "CAPITAL_MIN", nullable = false, precision = 15, scale = 3)
    private BigDecimal capitalMin;

    @Column(name = "CAPITAL_MAX", nullable = false, precision = 15, scale = 3)
    private BigDecimal capitalMax;

    @Column(name = "ACTIF", nullable = false)
    private Boolean actif = true;
}
