
package com.hatchtracker.service;

import com.hatchtracker.dto.auth.ChangePasswordRequest;
import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.security.AdminPrincipal;
import com.hatchtracker.security.SecurityAuditService;
import com.hatchtracker.util.PasswordValidator;

import org.springframework.http.HttpStatus;

import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.stereotype.Service;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminPasswordService {


    private final AdminUserRepository adminUserRepository;

    private final PasswordEncoder passwordEncoder;

    private final SecurityAuditService securityAuditService;


    // Constructor Injection

    public AdminPasswordService(

        AdminUserRepository adminUserRepository,

        PasswordEncoder passwordEncoder,

        SecurityAuditService securityAuditService

    ) {

        this.adminUserRepository = adminUserRepository;

        this.passwordEncoder = passwordEncoder;

        this.securityAuditService = securityAuditService;
    }


    // ==========================================
    // SECURE PASSWORD CHANGE
    // ==========================================

    @Transactional
    public void changePassword(

        AdminPrincipal principal,

        ChangePasswordRequest request

    ) {


        // 1. Validate Password Input

        PasswordValidator.validatePasswordByteLength(
            request.currentPassword()
        );

        PasswordValidator.validatePassword(
            request.newPassword()
        );

        PasswordValidator.validateConfirmation(
            request.newPassword(),
            request.confirmPassword()
        );


        // 2. Lock Administrator Database Row

        AdminUser admin = adminUserRepository

            .findByIdForUpdate(
                principal.getAdminId()
            )

            .orElseThrow(
                () -> new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED
                )
            );


        // 3. Recheck Account And Session

        if (!admin.isEnabled() ||

            admin.getSecurityVersion() !=
                principal.getSecurityVersion() ||

            !admin.getMobileNumber().equals(
                principal.getUsername()
            )) {

            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED
            );
        }


        // 4. Verify Current Administrator Role

        
// 4. Verify Current Administrator Role

String expectedRole =
    "ROLE_" + admin.getRole().name();

boolean validRole = principal
    .getAuthorities()
    .stream()
    .map(authority -> authority.getAuthority())
    .filter(authority -> authority != null)
    .filter(authority -> authority.startsWith("ROLE_"))
    .collect(java.util.stream.Collectors.toSet())
    .equals(java.util.Set.of(expectedRole));

if (!validRole) {

    throw new ResponseStatusException(
        HttpStatus.UNAUTHORIZED
    );
}


        // 5. Verify Current Password

        if (!passwordEncoder.matches(

                request.currentPassword(),

                admin.getPasswordHash()

            )) {

            throw new IllegalArgumentException(
                "Current password is incorrect"
            );
        }


        // 6. Prevent Reusing Current Password

        if (passwordEncoder.matches(

                request.newPassword(),

                admin.getPasswordHash()

            )) {

            throw new IllegalArgumentException(
                "New password must be different from current password"
            );
        }


        // 7. Generate New BCrypt Hash

        String newPasswordHash =
            passwordEncoder.encode(
                request.newPassword()
            );


        // 8. Update Password And Security Version

        admin.changePassword(newPasswordHash);


        // 9. Save Changes

        adminUserRepository.save(admin);


        // 10. Record Successful Password Change
        // Only After Database Transaction Commits

        Long adminId = admin.getId();

        TransactionSynchronizationManager
            .registerSynchronization(

                new TransactionSynchronization() {

                    @Override
                    public void afterCommit() {

                        securityAuditService
                            .passwordChanged(adminId);
                    }
                }
            );
    }
}
