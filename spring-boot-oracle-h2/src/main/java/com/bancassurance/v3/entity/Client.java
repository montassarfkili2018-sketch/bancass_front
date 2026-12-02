package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "CLIENTS")
public class Client {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_clients")
    @SequenceGenerator(name = "seq_clients", sequenceName = "SEQ_CLIENTS", allocationSize = 1)
    private Long id;

    @Version
    @Column(name = "VERSION", nullable = false)
    private Long version = 0L;

    @Column(name = "TYPE_PIECE_IDENTITE", nullable = false)
    private String typePieceIdentite; // CIN, PASSEPORT, RC

    @Column(name = "NUMERO_PIECE_IDENTITE", nullable = false, unique = true)
    private String numeroPieceIdentite;

    @Column(name = "NOM_COMPLET", nullable = false)
    private String nomComplet;

    @Column(name = "TELEPHONE", nullable = false)
    private String telephone;

    @Column(name = "EMAIL")
    private String email;

    @Column(name = "PROFESSION_CODE")
    private String professionCode;

    @Column(name = "TYPE_RUE_CODE")
    private String typeRueCode;

    @Column(name = "ADRESSE_LIGNE")
    private String adresseLigne;

    @Column(name = "CODE_POSTAL")
    private String codePostal;

    @Column(name = "VILLE")
    private String ville;

    @Column(name = "AGENCE_ID", nullable = false)
    private Long agenceId;

    @Column(name = "SOCIETE_ID", nullable = false)
    private Long societeId;

    @Column(name = "CREATED_AT", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
