package com.bancassurance.v3;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Lot 8 — Test d'intégration avec H2 (MODE=Oracle) vérifiant le démarrage du contexte
 * et la protection des routes authentifiées.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class OracleH2IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void endpointsMetierExigentAuthentification() throws Exception {
        mockMvc.perform(get("/api/contrats/recherche"))
            .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/utilisateurs"))
            .andExpect(status().isForbidden());
    }
}
