package com.bancassurance.v3.security;

import java.util.List;

public record UserPrincipal(
    Long userId,
    String username,
    String profilCode,
    Long agenceId,
    List<String> permissions
) {
    public boolean hasAllAgenciesScope() {
        return permissions != null && permissions.contains("SCOPE_ALL_AGENCIES");
    }
}
