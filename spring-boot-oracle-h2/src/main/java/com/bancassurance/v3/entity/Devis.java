package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "DEVIS")
public class Devis {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_devis")
    @SequenceGenerator(name = "seq_devis", sequenceName = "SEQ_DEVIS", allocationSize = 1)
    private Long id;

    @Version
    @Column(name = "VERSION", nullable = false)
    private Long version = 0L;

    @Column(name = "NUMERO_DEVIS", nullable = false, unique = true)
    private String numeroDevis;

    @Column(name = "PRODUIT_CODE", nullable = false)
    private String produitCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "CLIENT_ID", nullable = false)
    private Client client;

    @Column(name = "DATE_EFFET", nullable = false)
    private LocalDate dateEffet;

    @Column(name = "DATE_ECHEANCE", nullable = false)
    private LocalDate dateEcheance;

    @Column(name = "CAPITAL_ASSURE", nullable = false, precision = 15, scale = 3)
    private BigDecimal capitalAssure;

    @Column(name = "PRIME_NETTE", nullable = false, precision = 15, scale = 3)
    private BigDecimal primeNette;

    @Column(name = "TAXES", nullable = false, precision = 15, scale = 3)
    private BigDecimal taxes;

    @Column(name = "FRAIS_DOSSIER", nullable = false, precision = 15, scale = 3)
    private BigDecimal fraisDossier;

    @Column(name = "PRIME_TTC", nullable = false, precision = 15, scale = 3)
    private BigDecimal primeTtc;

    @Column(name = "RIB_BANCAIRE", nullable = false)
    private String ribBancaire;

    @Lob
    @Column(name = "DETAILS_JSON")
    private String detailsJson;

    @Column(name = "STATUT", nullable = false)
    private String statut; // BROUILLON, VALIDE, TRANSFORME, EXPIRE

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "CREE_PAR_USER_ID", nullable = false)
    private Long creeParUserId;

    @Column(name = "CREATED_AT", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
