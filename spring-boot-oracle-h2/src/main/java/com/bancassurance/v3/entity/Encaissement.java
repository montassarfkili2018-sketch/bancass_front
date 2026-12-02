package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "ENCAISSEMENTS")
public class Encaissement {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_enc")
    @SequenceGenerator(name = "seq_enc", sequenceName = "SEQ_ENCAISSEMENTS", allocationSize = 1)
    private Long id;

    @Version
    @Column(name = "VERSION", nullable = false)
    private Long version = 0L;

    @Column(name = "IDEMPOTENCY_KEY", unique = true)
    private String idempotencyKey;

    @Column(name = "NUMERO_QUITTANCE", nullable = false, unique = true)
    private String numeroQuittance;

    @Column(name = "CONTRAT_ID", nullable = false)
    private Long contratId;

    @Column(name = "TYPE_OPERATION", nullable = false)
    private String typeOperation;

    @Column(name = "MODE_PAIEMENT", nullable = false)
    private String modePaiement;

    @Column(name = "MONTANT", nullable = false, precision = 15, scale = 3)
    private BigDecimal montant;

    @Column(name = "REFERENCE_BANCAIRE", nullable = false)
    private String referenceBancaire;

    @Column(name = "DATE_VALEUR", nullable = false)
    private LocalDate dateValeur;

    @Column(name = "STATUT", nullable = false)
    private String statut;

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "OPERATEUR_ID", nullable = false)
    private Long operateurId;

    @Column(name = "CREATED_AT", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
