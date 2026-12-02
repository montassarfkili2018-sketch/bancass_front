# Rapport d'exécution — Lots de correction Bancassurance V3 (v3.9.4)

| Lot | Périmètre | Livrables principaux |
| --- | --- | --- |
| **Lot 1** | Sécurité critique | `SecurityConfiguration.java` (CORS explicite, H2 restreint au profil `h2`, BCrypt 12), `AuthController.java`, `Dockerfile`, `docker-compose.yml` |
| **Lot 2** | API & Validation DTO | `UserCreateRequest.java`, `UserUpdateRequest.java`, `ApiDtos.java`, `UserController.java`, `EncaissementsController.java`, pagination bornée `<= 100` |
| **Lot 3** | Produits d'assurance | `MrhController.java`, `AssistanceVoyageController.java`, `AvenirJeunesseController.java`, `HayyaController.java`, `Devis.java`, `ProduitContratService.java` |
| **Lot 4** | Encaissements & Quittances | `Encaissement.java` (`@Version`, `IDEMPOTENCY_KEY`), `Quittance.java`, `EncaissementsService.java`, `QuittanceRepository.java` |
| **Lot 5** | Utilisateurs & Habilitations | `UserService.java`, `UserRepository.java`, `UserProfileRepository.java`, `AgencyRepository.java`, `AuditService.java`, verrouillage `VERROUILLE` |
| **Lot 6** | Clients & Référentiels | `Client.java`, `ClientController.java`, `Profession.java`, `TypeRue.java`, `Localite.java`, `ReferentielController.java` |
| **Lot 7** | Compatibilité Oracle & Perf. | `schema-oracle-h2.sql` (séquences, colonnes `VERSION`, index), `@EntityGraph` anti-N+1, suppression des `findAll()` non bornés |
| **Lot 8** | Qualité, Tests & Ops | `GlobalExceptionHandler.java`, `EncaissementsServiceTest.java`, `OracleH2IntegrationTest.java`, build Docker multi-étapes |
