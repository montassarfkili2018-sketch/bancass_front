package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "REF_PROFESSIONS")
public class Profession {
    @Id
    @Column(name = "CODE", length = 30)
    private String code;

    @Column(name = "LIBELLE", nullable = false, length = 120)
    private String libelle;

    @Column(name = "ACTIF", nullable = false)
    private Boolean actif = true;
}
