package com.bancassurance.v3.entity;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "REF_TYPES_RUE")
public class TypeRue {
    @Id
    @Column(name = "CODE", length = 20)
    private String code;

    @Column(name = "LIBELLE", nullable = false, length = 80)
    private String libelle;
}
