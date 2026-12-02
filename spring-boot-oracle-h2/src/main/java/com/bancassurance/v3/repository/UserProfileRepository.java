package com.bancassurance.v3.repository;

import com.bancassurance.v3.entity.Profil;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserProfileRepository extends JpaRepository<Profil, Long> {
    Optional<Profil> findByCode(String code);
}
