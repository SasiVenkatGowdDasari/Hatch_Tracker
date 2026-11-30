
package com.hatchtracker.controller;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.security.AdminPrincipal;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AdminUserRepository adminUserRepository;

    // Constructor Injection

    public AuthController(
            AdminUserRepository adminUserRepository) {

        this.adminUserRepository = adminUserRepository;
    }

    // ==========================================
    // RETRIEVE CSRF TOKEN
    // ==========================================

    @GetMapping("/csrf")
    public ResponseEntity<Map<String, String>> getCsrfToken(CsrfToken csrfToken) {

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(Map.of(

                        "token",
                        csrfToken.getToken(),

                        "headerName",
                        csrfToken.getHeaderName(),

                        "parameterName",
                        csrfToken.getParameterName()));
    }

    // ==========================================
    // RETRIEVE CURRENT ADMINISTRATOR
    // ==========================================

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getCurrentAdmin(
            Authentication authentication) {

        // 1. Validate Authentication

        if (authentication == null ||

                !authentication.isAuthenticated() ||

                !(authentication.getPrincipal() instanceof AdminPrincipal principal)) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        // 2. Retrieve Administrator By ID

        AdminUser admin = adminUserRepository

                .findById(principal.getAdminId())

                .orElseThrow(
                        () -> new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED));

        // 3. Verify Current Account State

        if (!admin.isEnabled() ||

                admin.getSecurityVersion() != principal.getSecurityVersion() ||

                !admin.getMobileNumber().equals(
                        principal.getUsername())) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        // 4. Verify Current Administrator Role

        String expectedRole = "ROLE_" + admin.getRole().name();
        boolean validRole = authentication
                .getAuthorities()
                .stream()
                .map(authority -> authority.getAuthority())
                .filter(authority -> authority != null)
                .filter(authority -> authority.startsWith("ROLE_"))
                .collect(java.util.stream.Collectors.toSet())
                .equals(java.util.Set.of(expectedRole));

        if (!validRole) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        // 5. Return Safe Administrator Details

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(Map.of(

                        "authenticated", true,

                        "id", admin.getId(),

                        "name", admin.getName(),

                        "mobileNumber", admin.getMobileNumber(),

                        "role", admin.getRole().name()));
    }
}
