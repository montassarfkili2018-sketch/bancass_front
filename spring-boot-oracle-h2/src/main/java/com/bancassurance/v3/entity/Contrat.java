package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "CONTRATS")
public class Contrat {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_contrats")
    @SequenceGenerator(name = "seq_contrats", sequenceName = "SEQ_CONTRATS", allocationSize = 1)
    private Long id;

    @Version
    @Column(name = "VERSION", nullable = false)
    private Long version = 0L;

    @Column(name = "NUMERO_POLICE", nullable = false, unique = true)
    private String numeroPolice;

    @Column(name = "PRODUIT_CODE", nullable = false)
    private String produitCode;

    @Column(name = "DEVIS_ID")
    private Long devisId;

    @Column(name = "CLIENT_ID")
    private Long clientId;

    @Column(name = "SOUSCRIPTEUR_NOM", nullable = false)
    private String souscripteurNom;

    @Column(name = "SOUSCRIPTEUR_CIN", nullable = false)
    private String souscripteurCin;

    @Column(name = "SOUSCRIPTEUR_TEL", nullable = false)
    private String souscripteurTel;

    @Column(name = "SOUSCRIPTEUR_EMAIL")
    private String souscripteurEmail;

    @Column(name = "RIB_BANCAIRE", nullable = false)
    private String ribBancaire;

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

    @Column(name = "MONTANT_ENCAISSE", nullable = false, precision = 15, scale = 3)
    private BigDecimal montantEncaisse = BigDecimal.ZERO;

    @Column(name = "STATUT", nullable = false)
    private String statut;

    @Lob
    @Column(name = "DETAILS_JSON")
    private String detailsJson;

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "SOCIETE_ID", nullable = false)
    private Long societeId;

    @Column(name = "CREE_PAR_USER_ID", nullable = false)
    private Long creeParUserId;

    @Column(name = "MOTIF_ANNULATION")
    private String motifAnnulation;

    @Column(name = "DATE_ANNULATION")
    private LocalDate dateAnnulation;

    @Column(name = "CREATED_AT", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
