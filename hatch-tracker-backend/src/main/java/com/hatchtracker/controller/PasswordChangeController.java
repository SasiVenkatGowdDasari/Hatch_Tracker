
package com.hatchtracker.controller;

import com.hatchtracker.dto.auth.ChangePasswordRequest;

import com.hatchtracker.security.AdminPrincipal;
import com.hatchtracker.security.PasswordChangeAttemptService;
import com.hatchtracker.security.SecurityAuditService;

import com.hatchtracker.service.AdminPasswordService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.core.Authentication;

import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class PasswordChangeController {

    private final AdminPasswordService
        adminPasswordService;

    private final PasswordChangeAttemptService
        passwordChangeAttemptService;

    private final SecurityAuditService
        securityAuditService;


    // ==========================================
    // CONSTRUCTOR INJECTION
    // ==========================================

    public PasswordChangeController(

        AdminPasswordService adminPasswordService,

        PasswordChangeAttemptService
            passwordChangeAttemptService,

        SecurityAuditService securityAuditService

    ) {

        this.adminPasswordService =
            adminPasswordService;

        this.passwordChangeAttemptService =
            passwordChangeAttemptService;

        this.securityAuditService =
            securityAuditService;
    }


    // ==========================================
    // CHANGE ADMINISTRATOR PASSWORD
    // ==========================================

    @PostMapping("/change-password")
    public ResponseEntity<Map<String, Object>>
        changePassword(

            @Valid
            @RequestBody
            ChangePasswordRequest passwordRequest,

            Authentication authentication,

            HttpServletRequest request,

            HttpServletResponse response

        ) {


        // 1. Validate Authentication

        if (authentication == null ||

            !authentication.isAuthenticated() ||

            !(authentication.getPrincipal()
                instanceof AdminPrincipal principal)) {

            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED
            );
        }


        // 2. Retrieve Administrator ID

        Long adminId = principal.getAdminId();


        // 3. Reserve Password Change Attempt

        long retryAfterSeconds =
            passwordChangeAttemptService
                .reserveAttempt(adminId);


        // 4. Reject Rate Limited Requests

        if (retryAfterSeconds > 0) {

            securityAuditService
                .passwordChangeRateLimited(adminId);

            return ResponseEntity

                .status(HttpStatus.TOO_MANY_REQUESTS)

                .header(
                    HttpHeaders.RETRY_AFTER,
                    String.valueOf(retryAfterSeconds)
                )

                .cacheControl(
                    CacheControl.noStore()
                )

                .body(Map.of(

                    "success", false,

                    "message",
                    "Too many password change attempts. "
                    + "Please try again later."
                ));
        }


        // 5. Execute Secure Password Change

        try {

            adminPasswordService.changePassword(

                principal,

                passwordRequest
            );

        } catch (IllegalArgumentException exception) {

            securityAuditService
                .passwordChangeRejected(adminId);

            return ResponseEntity

                .badRequest()

                .cacheControl(
                    CacheControl.noStore()
                )

                .body(Map.of(

                    "success", false,

                    "message",
                    exception.getMessage() == null
                        ? "Password change rejected"
                        : exception.getMessage()
                ));

        } catch (ResponseStatusException exception) {

            securityAuditService
                .passwordChangeRejected(adminId);

            if (exception.getStatusCode().value()
                    == 401) {

                invalidateSession(
                    request,
                    response,
                    authentication
                );
            }

            throw exception;
        }


        // 6. Reset Password Change Attempt Counter

        passwordChangeAttemptService.reset(
            adminId
        );


        // 7. Invalidate Current Session

        invalidateSession(

            request,

            response,

            authentication
        );


        // 8. Return Successful Response

        return ResponseEntity.ok()

            .cacheControl(
                CacheControl.noStore()
            )

            .body(Map.of(

                "success", true,

                "authenticated", false,

                "message",
                "Password changed successfully. "
                + "Please log in again."
            ));
    }


    // ==========================================
    // SECURE SESSION INVALIDATION
    // ==========================================

    private void invalidateSession(

        HttpServletRequest request,

        HttpServletResponse response,

        Authentication authentication

    ) {

        SecurityContextLogoutHandler logoutHandler =
            new SecurityContextLogoutHandler();

        logoutHandler.logout(

            request,

            response,

            authentication
        );


        CookieClearingLogoutHandler cookieHandler =
            new CookieClearingLogoutHandler(
                "JSESSIONID"
            );

        cookieHandler.logout(

            request,

            response,

            authentication
        );
    }
}
