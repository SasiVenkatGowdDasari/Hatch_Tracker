package com.hatchtracker.service;

import com.hatchtracker.dto.auth.ChangePasswordRequest;
import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.security.AdminPrincipal;
import com.hatchtracker.security.SecurityAuditService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AdminPasswordServiceTest {

    private AdminUserRepository repository;

    private PasswordEncoder passwordEncoder;

    private SecurityAuditService auditService;

    private AdminPasswordService service;

    private AdminUser admin;

    private AdminPrincipal principal;


    // Dummy test credentials only

    private static final Long ADMIN_ID = 1L;

    private static final String MOBILE =
        "9000000001";

    private static final long SECURITY_VERSION = 5L;

    private static final String CURRENT_PASSWORD =
        "TestCurrentPassword123!";

    private static final String NEW_PASSWORD =
        "TestNewPassword456!";

    private static final String CURRENT_HASH =
        "mock-current-password-hash";

    private static final String NEW_HASH =
        "mock-new-password-hash";


    // ==========================================
    // TEST SETUP
    // ==========================================

    @BeforeEach
    void setUp() {

        repository =
            mock(AdminUserRepository.class);

        passwordEncoder =
            mock(PasswordEncoder.class);

        auditService =
            mock(SecurityAuditService.class);

        service = new AdminPasswordService(
            repository,
            passwordEncoder,
            auditService
        );


        // Mock database administrator

        admin = mock(AdminUser.class);

        when(admin.getId())
            .thenReturn(ADMIN_ID);

        when(admin.getMobileNumber())
            .thenReturn(MOBILE);

        when(admin.getPasswordHash())
            .thenReturn(CURRENT_HASH);

        when(admin.isEnabled())
            .thenReturn(true);

        when(admin.getRole())
            .thenReturn(UserRole.ADMIN);

        when(admin.getSecurityVersion())
            .thenReturn(SECURITY_VERSION);


        // Create authenticated administrator

        principal = new AdminPrincipal(admin);


        // Configure repository response

        when(repository.findByIdForUpdate(ADMIN_ID))
            .thenReturn(Optional.of(admin));


        // Configure password verification

        when(passwordEncoder.matches(
            CURRENT_PASSWORD,
            CURRENT_HASH
        )).thenReturn(true);

        when(passwordEncoder.matches(
            NEW_PASSWORD,
            CURRENT_HASH
        )).thenReturn(false);

        when(passwordEncoder.encode(NEW_PASSWORD))
            .thenReturn(NEW_HASH);


        // Simulate transaction synchronization

        TransactionSynchronizationManager
            .initSynchronization();
    }


    @AfterEach
    void tearDown() {

        if (TransactionSynchronizationManager
                .isSynchronizationActive()) {

            TransactionSynchronizationManager
                .clearSynchronization();
        }
    }


    // ==========================================
    // 1. SUCCESSFUL PASSWORD CHANGE
    // ==========================================

    @Test
    void shouldChangePasswordSuccessfully() {

        service.changePassword(
            principal,
            validRequest()
        );

        verify(admin)
            .changePassword(NEW_HASH);

        verify(repository)
            .save(admin);
    }


    // ==========================================
    // 2. INCORRECT CURRENT PASSWORD
    // ==========================================

    @Test
    void shouldRejectIncorrectCurrentPassword() {

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                "IncorrectPassword123!",
                NEW_PASSWORD,
                NEW_PASSWORD
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 3. SHORT NEW PASSWORD
    // ==========================================

    @Test
    void shouldRejectShortNewPassword() {

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                CURRENT_PASSWORD,
                "short123",
                "short123"
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 4. NULL NEW PASSWORD
    // ==========================================

    @Test
    void shouldRejectNullNewPassword() {

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                CURRENT_PASSWORD,
                null,
                null
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 5. BLANK NEW PASSWORD
    // ==========================================

    @Test
    void shouldRejectBlankNewPassword() {

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                CURRENT_PASSWORD,
                "            ",
                "            "
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 6. PASSWORD EXCEEDING BCRYPT BYTE LIMIT
    // ==========================================

    @Test
    void shouldRejectPasswordBeyond72Bytes() {

        String longPassword =
            "a".repeat(73);

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                CURRENT_PASSWORD,
                longPassword,
                longPassword
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 7. CONFIRMATION MISMATCH
    // ==========================================

    @Test
    void shouldRejectConfirmationMismatch() {

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                CURRENT_PASSWORD,
                NEW_PASSWORD,
                "DifferentPassword789!"
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 8. PASSWORD REUSE
    // ==========================================

    @Test
    void shouldRejectCurrentPasswordReuse() {

        ChangePasswordRequest request =
            new ChangePasswordRequest(
                CURRENT_PASSWORD,
                CURRENT_PASSWORD,
                CURRENT_PASSWORD
            );

        assertThrows(
            IllegalArgumentException.class,
            () -> service.changePassword(
                principal,
                request
            )
        );

        assertNoPasswordUpdate();
    }


    // ==========================================
    // 9. DELETED ADMINISTRATOR
    // ==========================================

    @Test
    void shouldRejectDeletedAdministrator() {

        when(repository.findByIdForUpdate(ADMIN_ID))
            .thenReturn(Optional.empty());

        assertUnauthorized(principal);
    }


    // ==========================================
    // 10. DISABLED ADMINISTRATOR
    // ==========================================

    @Test
    void shouldRejectDisabledAdministrator() {

        when(admin.isEnabled())
            .thenReturn(false);

        assertUnauthorized(principal);
    }


    // ==========================================
    // 11. CHANGED MOBILE NUMBER
    // ==========================================

    @Test
    void shouldRejectChangedMobileNumber() {

        when(admin.getMobileNumber())
            .thenReturn("9000000002");

        assertUnauthorized(principal);
    }


    // ==========================================
    // 12. STALE SECURITY VERSION
    // ==========================================

    @Test
    void shouldRejectStaleSecurityVersion() {

        when(admin.getSecurityVersion())
            .thenReturn(SECURITY_VERSION + 1);

        assertUnauthorized(principal);
    }


    // ==========================================
    // 13. INCORRECT APPLICATION ROLE
    // ==========================================

    @Test
    void shouldRejectIncorrectRole() {

        AdminPrincipal invalidPrincipal =
            mock(AdminPrincipal.class);

        when(invalidPrincipal.getAdminId())
            .thenReturn(ADMIN_ID);

        when(invalidPrincipal.getUsername())
            .thenReturn(MOBILE);

        when(invalidPrincipal.getSecurityVersion())
            .thenReturn(SECURITY_VERSION);

        doReturn(
            List.of(
                new SimpleGrantedAuthority("ROLE_USER")
            )
        ).when(invalidPrincipal).getAuthorities();

        assertUnauthorized(invalidPrincipal);
    }


    // ==========================================
    // 14. VERIFY PASSWORD ENCODING
    // ==========================================

    @Test
    void shouldEncodePasswordBeforeSaving() {

        service.changePassword(
            principal,
            validRequest()
        );

        verify(passwordEncoder)
            .encode(NEW_PASSWORD);

        verify(admin)
            .changePassword(NEW_HASH);

        verify(admin, never())
            .changePassword(NEW_PASSWORD);
    }


    // ==========================================
    // 15. VERIFY LOCKING REPOSITORY METHOD
    // ==========================================

    @Test
    void shouldUseLockingRepositoryMethod() {

        service.changePassword(
            principal,
            validRequest()
        );

        verify(repository)
            .findByIdForUpdate(ADMIN_ID);

        verify(repository, never())
            .findById(ADMIN_ID);
    }


    // ==========================================
    // 16. DO NOT AUDIT BEFORE COMMIT
    // ==========================================

    @Test
    void shouldNotAuditBeforeTransactionCommit() {

        service.changePassword(
            principal,
            validRequest()
        );

        verifyNoInteractions(auditService);

        assertEquals(
            1,
            TransactionSynchronizationManager
                .getSynchronizations()
                .size()
        );
    }


    // ==========================================
    // 17. AUDIT AFTER TRANSACTION COMMIT
    // ==========================================

    @SuppressWarnings("null")
    @Test
    void shouldAuditAfterTransactionCommit() {

        service.changePassword(
            principal,
            validRequest()
        );

        List<TransactionSynchronization>
            synchronizations =
                TransactionSynchronizationManager
                    .getSynchronizations();

        assertEquals(
            1,
            synchronizations.size()
        );

        synchronizations.forEach(
            TransactionSynchronization::afterCommit
        );

        verify(auditService)
            .passwordChanged(ADMIN_ID);
    }


    // ==========================================
    // 18. NO SUCCESS AUDIT AFTER ROLLBACK
    // ==========================================

    @Test
    void shouldNotAuditSuccessfulChangeAfterRollback() {

        service.changePassword(
            principal,
            validRequest()
        );

        TransactionSynchronizationManager
            .getSynchronizations()
            .forEach(
                synchronization ->
                    synchronization.afterCompletion(
                        TransactionSynchronization
                            .STATUS_ROLLED_BACK
                    )
            );

        verifyNoInteractions(auditService);
    }


    // ==========================================
    // 19. VERIFY REAL BCRYPT HASHING
    // ==========================================

    @Test
    void shouldGenerateValidBCryptHash() {

        BCryptPasswordEncoder encoder =
            new BCryptPasswordEncoder(4);

        String hash =
            encoder.encode(NEW_PASSWORD);

        assertNotEquals(
            NEW_PASSWORD,
            hash
        );

        assertTrue(
            encoder.matches(
                NEW_PASSWORD,
                hash
            )
        );

        assertFalse(
            encoder.matches(
                CURRENT_PASSWORD,
                hash
            )
        );

        assertEquals(60, hash.length());
    }


    // ==========================================
    // 20. VERIFY ENTITY SECURITY VERSION UPDATE
    // ==========================================

    @Test
    void shouldIncrementSecurityVersionOnPasswordChange() {

        AdminUser realAdmin =
            new AdminUser(
                "Test Administrator",
                MOBILE,
                CURRENT_HASH
            );

        long previousVersion =
            realAdmin.getSecurityVersion();

        realAdmin.changePassword(NEW_HASH);

        assertEquals(
            previousVersion + 1,
            realAdmin.getSecurityVersion()
        );

        assertEquals(
            NEW_HASH,
            realAdmin.getPasswordHash()
        );

        assertNotNull(
            realAdmin.getPasswordChangedAt()
        );
    }


    // ==========================================
    // 21. DATABASE SAVE FAILURE
    // ==========================================

    @Test
    void shouldNotRegisterSuccessAuditWhenSaveFails() {

        when(repository.save(admin))
            .thenThrow(
                new IllegalStateException(
                    "Simulated database failure"
                )
            );

        assertThrows(
            IllegalStateException.class,
            () -> service.changePassword(
                principal,
                validRequest()
            )
        );

        verifyNoInteractions(auditService);

        assertTrue(
            TransactionSynchronizationManager
                .getSynchronizations()
                .isEmpty()
        );
    }


    // ==========================================
    // REUSABLE HELPER METHODS
    // ==========================================

    private ChangePasswordRequest validRequest() {

        return new ChangePasswordRequest(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD
        );
    }


    private void assertNoPasswordUpdate() {

        verify(admin, never())
            .changePassword(anyString());

        verify(repository, never())
            .save(any(AdminUser.class));

        verify(passwordEncoder, never())
            .encode(anyString());

        verifyNoInteractions(auditService);

        assertTrue(
            TransactionSynchronizationManager
                .getSynchronizations()
                .isEmpty()
        );
    }


    private void assertUnauthorized(
        AdminPrincipal testPrincipal
    ) {

        ResponseStatusException exception =
            assertThrows(
                ResponseStatusException.class,
                () -> service.changePassword(
                    testPrincipal,
                    validRequest()
                )
            );

        assertEquals(
            HttpStatus.UNAUTHORIZED,
            exception.getStatusCode()
        );

        assertNoPasswordUpdate();
    }
}