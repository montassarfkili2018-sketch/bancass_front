package com.bancassurance.v3.service;

import com.bancassurance.v3.entity.HistoriqueOperation;
import com.bancassurance.v3.repository.HistoriqueOperationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final HistoriqueOperationRepository repository;

    public AuditService(HistoriqueOperationRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void enregistrer(
        Long userId,
        String userNom,
        String profilCode,
        Long agenceId,
        String agenceLibelle,
        String module,
        String action,
        String entiteType,
        String entiteRef,
        String details
    ) {
        HistoriqueOperation op = new HistoriqueOperation();
        op.setUtilisateurId(userId);
        op.setUtilisateurNom(userNom);
        op.setProfilCode(profilCode);
        op.setAgenceId(agenceId);
        op.setAgenceLibelle(agenceLibelle);
        op.setModule(module);
        op.setAction(action);
        op.setEntiteType(entiteType);
        op.setEntiteRef(entiteRef);
        op.setDetails(details);
        repository.save(op);
    }
}
