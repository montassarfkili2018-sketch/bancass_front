package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "QUITTANCES")
public class Quittance {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_quittances")
    @SequenceGenerator(name = "seq_quittances", sequenceName = "SEQ_QUITTANCES", allocationSize = 1)
    private Long id;

    @Version
    @Column(name = "VERSION", nullable = false)
    private Long version = 0L;

    @Column(name = "NUMERO_QUITTANCE", nullable = false, unique = true)
    private String numeroQuittance;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "CONTRAT_ID", nullable = false)
    private Contrat contrat;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ENCAISSEMENT_ID", unique = true)
    private Encaissement encaissement;

    @Column(name = "MONTANT_TTC", nullable = false, precision = 15, scale = 3)
    private BigDecimal montantTtc;

    @Column(name = "DATE_EMISSION", nullable = false)
    private LocalDate dateEmission;

    @Column(name = "STATUT", nullable = false)
    private String statut; // EMISE, PAYEE, ANNULEE

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "CREATED_AT", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
