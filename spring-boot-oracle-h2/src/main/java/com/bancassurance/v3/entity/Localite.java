package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "REF_LOCALITES")
public class Localite {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "seq_localites")
    @SequenceGenerator(name = "seq_localites", sequenceName = "SEQ_LOCALITES", allocationSize = 1)
    private Long id;

    @Column(name = "CODE_POSTAL", nullable = false, length = 12)
    private String codePostal;

    @Column(name = "VILLE", nullable = false, length = 100)
    private String ville;

    @Column(name = "REGION", nullable = false, length = 100)
    private String region;
}
