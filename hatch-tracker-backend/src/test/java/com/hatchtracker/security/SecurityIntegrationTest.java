
package com.hatchtracker.security;

import com.hatchtracker.config.SecurityConfig;

import com.hatchtracker.controller.AuthController;
import com.hatchtracker.controller.PasswordChangeController;

import com.hatchtracker.dto.auth.ChangePasswordRequest;
import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.exception.GlobalExceptionHandler;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.service.AdminPasswordService;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

import org.springframework.http.MediaType;

import org.springframework.mock.web.MockHttpSession;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.junit.jupiter.web.SpringJUnitWebConfig;

import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import static org.hamcrest.Matchers.containsString;

import static org.springframework.security.test.web.servlet.setup
    .SecurityMockMvcConfigurers.springSecurity;

import static org.springframework.test.web.servlet.request
    .MockMvcRequestBuilders.*;

import static org.springframework.test.web.servlet.result
    .MockMvcResultMatchers.*;


@SpringJUnitWebConfig(
    SecurityIntegrationTest.TestConfig.class
)

@DirtiesContext(
    classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD
)

class SecurityIntegrationTest {


    // ==========================================
    // TEST CONFIGURATION
    // ==========================================

    @Configuration(proxyBeanMethods = false)
    @EnableWebMvc

    @Import({

        SecurityConfig.class,

        AuthController.class,

        PasswordChangeController.class,

        GlobalExceptionHandler.class,

        AdminUserDetailsService.class

    })

    static class TestConfig {


        @Bean
        AdminUserRepository adminUserRepository() {

            return mock(AdminUserRepository.class);
        }
@org.springframework.context.annotation.Bean
public com.hatchtracker.repository.PushDeviceRepository pushDeviceRepository() {
    return org.mockito.Mockito.mock(
        com.hatchtracker.repository.PushDeviceRepository.class
    );
}

        @Bean
        AdminPasswordService adminPasswordService() {

            return mock(AdminPasswordService.class);
        }


        @Bean
        SecurityAuditService securityAuditService() {

            return mock(SecurityAuditService.class);
        }


        @Bean
        LoginAttemptService loginAttemptService() {

            return new LoginAttemptService(
                5,
                20,
                15
            );
        }


        @Bean
        PasswordChangeAttemptService
            passwordChangeAttemptService() {

            return new PasswordChangeAttemptService();
        }
    }


    // ==========================================
    // TEST DEPENDENCIES
    // ==========================================

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private AdminUserRepository repository;

    @Autowired
    private AdminPasswordService passwordService;

    @Autowired
    private SecurityAuditService auditService;


    private MockMvc mockMvc;

    private AdminUser admin;


    // Dummy credentials only

    private static final Long ADMIN_ID = 1L;

    private static final String MOBILE =
        "9000000001";

    private static final String PASSWORD =
        "TestCurrentPassword123!";

    private static final String NEW_PASSWORD =
        "TestNewPassword456!";

    private static final String ADMIN_NAME =
        "Test Administrator";

    private static final long SECURITY_VERSION = 5L;


    // ==========================================
    // TEST SETUP
    // ==========================================

    @BeforeEach
    void setUp() {

        mockMvc = MockMvcBuilders

            .webAppContextSetup(context)

            .apply(springSecurity())

            .build();


        admin = mock(AdminUser.class);


        when(admin.getId())
            .thenReturn(ADMIN_ID);

        when(admin.getName())
            .thenReturn(ADMIN_NAME);

        when(admin.getMobileNumber())
            .thenReturn(MOBILE);

        when(admin.getRole())
            .thenReturn(UserRole.ADMIN);

        when(admin.isEnabled())
            .thenReturn(true);

        when(admin.getSecurityVersion())
            .thenReturn(SECURITY_VERSION);


        // Create a real BCrypt hash.
        // Lower strength is used only for test data.

        String passwordHash =
            new BCryptPasswordEncoder(4)
                .encode(PASSWORD);

        when(admin.getPasswordHash())
            .thenReturn(passwordHash);


        when(repository.findByMobileNumber(MOBILE))
            .thenReturn(Optional.of(admin));

        when(repository.findById(ADMIN_ID))
            .thenReturn(Optional.of(admin));
    }


    // ==========================================
    // 1. PUBLIC CSRF ENDPOINT
    // ==========================================

    @Test
    void shouldAllowPublicCsrfEndpoint()
            throws Exception {

        mockMvc.perform(

            get("/api/auth/csrf")
                .servletPath("/api/auth/csrf")

        )

        .andExpect(status().isOk())

        .andExpect(jsonPath("$.token").isNotEmpty())

        .andExpect(
            jsonPath("$.headerName")
                .value("X-CSRF-TOKEN")
        )

        .andExpect(
            jsonPath("$.parameterName")
                .value("_csrf")
        )

        .andExpect(
            header().string(
                "Cache-Control",
                containsString("no-store")
            )
        );
    }


    // ==========================================
    // 2. UNAUTHENTICATED PROTECTED ENDPOINT
    // ==========================================

    @Test
    void shouldRejectUnauthenticatedProfileRequest()
            throws Exception {

        mockMvc.perform(

            get("/api/auth/me")
                .servletPath("/api/auth/me")

        )

        .andExpect(status().isUnauthorized())

        .andExpect(
            jsonPath("$.message")
                .value("Authentication required")
        );
    }


    // ==========================================
    // 3. LOGIN WITHOUT CSRF
    // ==========================================

    @Test
    void shouldRejectLoginWithoutCsrf()
            throws Exception {

        mockMvc.perform(

            post("/api/auth/login")

                .servletPath("/api/auth/login")

                .contentType(
                    MediaType.APPLICATION_FORM_URLENCODED
                )

                .param("mobileNumber", MOBILE)

                .param("password", PASSWORD)

        )

        .andExpect(status().isForbidden());

        verifyNoInteractions(repository);
    }


    // ==========================================
    // 4. INVALID CSRF TOKEN
    // ==========================================

    @Test
    void shouldRejectInvalidCsrfToken()
            throws Exception {

        CsrfData csrf = fetchCsrf(null);

        mockMvc.perform(

            post("/api/auth/login")

                .servletPath("/api/auth/login")

                .session(csrf.session())

                .header(
                    csrf.headerName(),
                    "invalid-csrf-token"
                )

                .contentType(
                    MediaType.APPLICATION_FORM_URLENCODED
                )

                .param("mobileNumber", MOBILE)

                .param("password", PASSWORD)

        )

        .andExpect(status().isForbidden());

        verifyNoInteractions(repository);
    }


    // ==========================================
    // 5. INCORRECT PASSWORD
    // ==========================================

    @Test
    void shouldRejectIncorrectLoginPassword()
            throws Exception {

        performLogin(
            MOBILE,
            "IncorrectPassword123!"
        )

        .andExpect(status().isUnauthorized())

        .andExpect(
            jsonPath("$.authenticated")
                .value(false)
        )

        .andExpect(
            jsonPath("$.message")
                .value("Invalid login credentials")
        );

        verify(auditService).loginFailed();
    }


    // ==========================================
    // 6. SUCCESSFUL LOGIN
    // ==========================================

    @Test
    void shouldLoginSuccessfully()
            throws Exception {

        loginSuccessfully();

        verify(auditService)
            .loginSucceeded(ADMIN_ID);
    }


    // ==========================================
    // 7. AUTHENTICATED ADMINISTRATOR PROFILE
    // ==========================================

    @Test
    void shouldReturnAuthenticatedAdminProfile()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        mockMvc.perform(

            get("/api/auth/me")

                .servletPath("/api/auth/me")

                .session(session)

        )

        .andExpect(status().isOk())

        .andExpect(
            jsonPath("$.authenticated").value(true)
        )

        .andExpect(
            jsonPath("$.id").value(1)
        )

        .andExpect(
            jsonPath("$.name").value(ADMIN_NAME)
        )

        .andExpect(
            jsonPath("$.mobileNumber").value(MOBILE)
        )

        .andExpect(
            jsonPath("$.role").value("ADMIN")
        )

        .andExpect(
            jsonPath("$.passwordHash").doesNotExist()
        )

        .andExpect(
            jsonPath("$.securityVersion").doesNotExist()
        );
    }


    // ==========================================
    // 8. SESSION FIXATION PROTECTION
    // ==========================================
@Test
void shouldChangeSessionIdAfterLogin()
        throws Exception {

    CsrfData csrf = fetchCsrf(null);

    String previousSessionId =
        csrf.session().getId();


    MvcResult result = mockMvc.perform(

        post("/api/auth/login")

            .servletPath("/api/auth/login")

            .session(csrf.session())

            // Simulate a valid existing browser session

            .with(request -> {

                request.setRequestedSessionId(
                    previousSessionId
                );

                request.setRequestedSessionIdValid(
                    true
                );

                request.setRequestedSessionIdFromCookie(
                    true
                );

                return request;
            })

            .header(
                csrf.headerName(),
                csrf.token()
            )

            .contentType(
                MediaType.APPLICATION_FORM_URLENCODED
            )

            .param("mobileNumber", MOBILE)

            .param("password", PASSWORD)

    )

    .andExpect(status().isOk())

    .andExpect(
        jsonPath("$.authenticated").value(true)
    )

    .andReturn();


    MockHttpSession authenticatedSession =
        (MockHttpSession)
            result.getRequest().getSession(false);


    assertNotNull(authenticatedSession);


    assertNotEquals(

        previousSessionId,

        authenticatedSession.getId(),

        "Session ID must change after successful login"
    );
}

    // ==========================================
    // 9. DISABLED ADMINISTRATOR LOGIN
    // ==========================================

    @Test
    void shouldRejectDisabledAdministratorLogin()
            throws Exception {

        when(admin.isEnabled())
            .thenReturn(false);

        performLogin(MOBILE, PASSWORD)

            .andExpect(status().isUnauthorized())

            .andExpect(
                jsonPath("$.authenticated")
                    .value(false)
            );

        verify(auditService).loginFailed();
    }


    // ==========================================
    // 10. REVOKE DISABLED ACCOUNT SESSION
    // ==========================================

    @Test
    void shouldRevokeDisabledAdministratorSession()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        when(admin.isEnabled())
            .thenReturn(false);

        mockMvc.perform(

            get("/api/auth/me")

                .servletPath("/api/auth/me")

                .session(session)

        )

        .andExpect(status().isUnauthorized())

        .andExpect(
            jsonPath("$.authenticated").value(false)
        )

        .andExpect(
            cookie().maxAge("JSESSIONID", 0)
        );

        assertTrue(session.isInvalid());

        verify(auditService)
            .sessionRevoked(ADMIN_ID);
    }


    // ==========================================
    // 11. REVOKE STALE SECURITY VERSION
    // ==========================================

    @Test
    void shouldRevokeStaleSecurityVersion()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        when(admin.getSecurityVersion())
            .thenReturn(SECURITY_VERSION + 1);

        mockMvc.perform(

            get("/api/auth/me")

                .servletPath("/api/auth/me")

                .session(session)

        )

        .andExpect(status().isUnauthorized());

        assertTrue(session.isInvalid());

        verify(auditService)
            .sessionRevoked(ADMIN_ID);
    }


    // ==========================================
    // 12. LOGIN RATE LIMITING
    // ==========================================

    @Test
    void shouldBlockSixthFailedLoginAttempt()
            throws Exception {

        for (int i = 0; i < 5; i++) {

            performLogin(
                MOBILE,
                "IncorrectPassword123!"
            )

            .andExpect(status().isUnauthorized());
        }


        MvcResult result = performLogin(
            MOBILE,
            "IncorrectPassword123!"
        )

        .andExpect(status().isTooManyRequests())

        .andExpect(header().exists("Retry-After"))

        .andReturn();


        long retryAfter = Long.parseLong(

            result.getResponse()
                .getHeader("Retry-After")
        );

        assertTrue(retryAfter > 0);

        assertTrue(retryAfter <= 900);

        verify(auditService, times(5))
            .loginFailed();

        verify(auditService)
            .loginRateLimited();
    }


    // ==========================================
    // 13. PASSWORD CHANGE WITHOUT CSRF
    // ==========================================

    @Test
    void shouldRejectPasswordChangeWithoutCsrf()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        mockMvc.perform(

            post("/api/auth/change-password")

                .servletPath(
                    "/api/auth/change-password"
                )

                .session(session)

                .contentType(MediaType.APPLICATION_JSON)

                .content(validPasswordJson())

        )

        .andExpect(status().isForbidden());

        verifyNoInteractions(passwordService);
    }


    // ==========================================
    // 14. INVALID PASSWORD CHANGE REQUEST
    // ==========================================

    @Test
    void shouldRejectInvalidPasswordChangeRequest()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        performPasswordChange(
            session,
            "{}"
        )

        .andExpect(status().isBadRequest())

        .andExpect(
            jsonPath("$.success").value(false)
        )

        .andExpect(
            jsonPath("$.status").value(400)
        )

        .andExpect(
            jsonPath("$.message")
                .value("Request validation failed")
        )

        .andExpect(
            jsonPath("$.errors.currentPassword")
                .exists()
        )

        .andExpect(
            jsonPath("$.errors.newPassword")
                .exists()
        )

        .andExpect(
            jsonPath("$.errors.confirmPassword")
                .exists()
        );

        verifyNoInteractions(passwordService);
    }


    // ==========================================
    // 15. MALFORMED JSON
    // ==========================================

    @Test
    void shouldRejectMalformedPasswordJson()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        performPasswordChange(
            session,
            "{\"currentPassword\":"
        )

        .andExpect(status().isBadRequest())

        .andExpect(
            jsonPath("$.message").value(
                "Invalid or missing JSON request body"
            )
        );

        verifyNoInteractions(passwordService);
    }


    // ==========================================
    // 16. INCORRECT CURRENT PASSWORD
    // ==========================================

    @Test
    void shouldRejectIncorrectCurrentPassword()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        doThrow(
            new IllegalArgumentException(
                "Current password is incorrect"
            )
        )

        .when(passwordService)

        .changePassword(
            any(AdminPrincipal.class),
            any(ChangePasswordRequest.class)
        );


        performPasswordChange(
            session,
            validPasswordJson()
        )

        .andExpect(status().isBadRequest())

        .andExpect(
            jsonPath("$.success").value(false)
        )

        .andExpect(
            jsonPath("$.message")
                .value("Current password is incorrect")
        );


        assertFalse(session.isInvalid());

        verify(auditService)
            .passwordChangeRejected(ADMIN_ID);
    }


    // ==========================================
    // 17. PASSWORD CHANGE RATE LIMITING
    // ==========================================

    @Test
    void shouldBlockSixthPasswordChangeAttempt()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        doThrow(
            new IllegalArgumentException(
                "Current password is incorrect"
            )
        )

        .when(passwordService)

        .changePassword(
            any(AdminPrincipal.class),
            any(ChangePasswordRequest.class)
        );


        for (int i = 0; i < 5; i++) {

            performPasswordChange(
                session,
                validPasswordJson()
            )

            .andExpect(status().isBadRequest());
        }


        MvcResult result = performPasswordChange(

            session,

            validPasswordJson()

        )

        .andExpect(status().isTooManyRequests())

        .andExpect(header().exists("Retry-After"))

        .andExpect(
            jsonPath("$.success").value(false)
        )

        .andReturn();


        long retryAfter = Long.parseLong(

            result.getResponse()
                .getHeader("Retry-After")
        );

        assertTrue(retryAfter > 0);

        assertTrue(retryAfter <= 900);


        verify(passwordService, times(5))

            .changePassword(

                any(AdminPrincipal.class),

                any(ChangePasswordRequest.class)
            );


        verify(auditService, times(5))
            .passwordChangeRejected(ADMIN_ID);

        verify(auditService)
            .passwordChangeRateLimited(ADMIN_ID);
    }


    // ==========================================
    // 18. SUCCESSFUL PASSWORD CHANGE RESPONSE
    // ==========================================

    @Test
    void shouldInvalidateSessionAfterPasswordChange()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        performPasswordChange(
            session,
            validPasswordJson()
        )

        .andExpect(status().isOk())

        .andExpect(
            jsonPath("$.success").value(true)
        )

        .andExpect(
            jsonPath("$.authenticated").value(false)
        )

        .andExpect(
            cookie().maxAge("JSESSIONID", 0)
        );


        assertTrue(session.isInvalid());


        verify(passwordService)

            .changePassword(

                any(AdminPrincipal.class),

                eq(new ChangePasswordRequest(

                    PASSWORD,

                    NEW_PASSWORD,

                    NEW_PASSWORD
                ))
            );
    }


    // ==========================================
    // 19. LOGOUT WITHOUT CSRF
    // ==========================================

    @Test
    void shouldRejectLogoutWithoutCsrf()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        mockMvc.perform(

            post("/api/auth/logout")

                .servletPath("/api/auth/logout")

                .session(session)

        )

        .andExpect(status().isForbidden());

        assertFalse(session.isInvalid());
    }


    // ==========================================
    // 20. SUCCESSFUL LOGOUT
    // ==========================================

    @Test
    void shouldLogoutSuccessfully()
            throws Exception {

        MockHttpSession session =
            loginSuccessfully();

        CsrfData csrf = fetchCsrf(session);

        mockMvc.perform(

            post("/api/auth/logout")

                .servletPath("/api/auth/logout")

                .session(session)

                .header(
                    csrf.headerName(),
                    csrf.token()
                )

        )

        .andExpect(status().isOk())

        .andExpect(
            jsonPath("$.authenticated").value(false)
        )

        .andExpect(
            jsonPath("$.message")
                .value("Logout successful")
        )

        .andExpect(
            cookie().maxAge("JSESSIONID", 0)
        );


        assertTrue(session.isInvalid());

        verify(auditService)
            .logoutSucceeded(ADMIN_ID);


        mockMvc.perform(

            get("/api/auth/me")

                .servletPath("/api/auth/me")

        )

        .andExpect(status().isUnauthorized());
    }


    // ==========================================
    // 21. SECURITY RESPONSE HEADERS
    // ==========================================

    @Test
    void shouldReturnSecurityHeaders()
            throws Exception {

        mockMvc.perform(

            get("/api/auth/csrf")

                .servletPath("/api/auth/csrf")

        )

        .andExpect(status().isOk())

        .andExpect(
            header().string(
                "X-Content-Type-Options",
                "nosniff"
            )
        )

        .andExpect(
            header().string(
                "X-Frame-Options",
                "DENY"
            )
        )

        .andExpect(
            header().string(
                "Referrer-Policy",
                "no-referrer"
            )
        )

        .andExpect(
            header().string(
                "Content-Security-Policy",
                containsString("default-src 'none'")
            )
        )

        .andExpect(
            header().string(
                "Permissions-Policy",
                containsString("camera=()")
            )
        )

        .andExpect(
            header().string(
                "Cache-Control",
                containsString("no-store")
            )
        );
    }


    // ==========================================
    // 22. HSTS ON SECURE REQUEST
    // ==========================================

    @Test
    void shouldReturnHstsForHttpsRequest()
            throws Exception {

        mockMvc.perform(

            get("/api/auth/csrf")

                .servletPath("/api/auth/csrf")

                .secure(true)

        )

        .andExpect(status().isOk())

        .andExpect(
            header().string(
                "Strict-Transport-Security",
                containsString("max-age=31536000")
            )
        );
    }


    // ==========================================
    // 23. NO HSTS ON INSECURE HTTP
    // ==========================================

    @Test
    void shouldNotReturnHstsForHttpRequest()
            throws Exception {

        mockMvc.perform(

            get("/api/auth/csrf")

                .servletPath("/api/auth/csrf")

                .secure(false)

        )

        .andExpect(status().isOk())

        .andExpect(
            header().doesNotExist(
                "Strict-Transport-Security"
            )
        );
    }


    // ==========================================
    // REUSABLE HELPER METHODS
    // ==========================================


    private record CsrfData(

        MockHttpSession session,

        String token,

        String headerName

    ) {}


    // Retrieve actual CSRF token from controller

    private CsrfData fetchCsrf(
        MockHttpSession session
    ) throws Exception {

        var request = get("/api/auth/csrf")

            .servletPath("/api/auth/csrf");

        if (session != null) {

            request.session(session);
        }


        MvcResult result = mockMvc.perform(request)

            .andExpect(status().isOk())

            .andReturn();


        String body = result.getResponse()
            .getContentAsString();


        String token = JsonPath.read(
            body,
            "$.token"
        );

        String headerName = JsonPath.read(
            body,
            "$.headerName"
        );


        MockHttpSession csrfSession =
            (MockHttpSession)
                result.getRequest().getSession(false);

        assertNotNull(csrfSession);


        return new CsrfData(

            csrfSession,

            token,

            headerName
        );
    }


    // Perform login with actual CSRF token

    private ResultActions performLogin(

        String mobileNumber,

        String password

    ) throws Exception {

        CsrfData csrf = fetchCsrf(null);

        return mockMvc.perform(

            post("/api/auth/login")

                .servletPath("/api/auth/login")

                .session(csrf.session())

                .header(
                    csrf.headerName(),
                    csrf.token()
                )

                .contentType(
                    MediaType.APPLICATION_FORM_URLENCODED
                )

                .param("mobileNumber", mobileNumber)

                .param("password", password)
        );
    }


    // Authenticate and return active session

    private MockHttpSession loginSuccessfully()
            throws Exception {

        MvcResult result = performLogin(
            MOBILE,
            PASSWORD
        )

        .andExpect(status().isOk())

        .andExpect(
            jsonPath("$.authenticated").value(true)
        )

        .andReturn();


        MockHttpSession session =
            (MockHttpSession)
                result.getRequest().getSession(false);

        assertNotNull(session);

        return session;
    }


    // Perform password change using fresh CSRF

    private ResultActions performPasswordChange(

        MockHttpSession session,

        String json

    ) throws Exception {

        CsrfData csrf = fetchCsrf(session);

        return mockMvc.perform(

            post("/api/auth/change-password")

                .servletPath(
                    "/api/auth/change-password"
                )

                .session(csrf.session())

                .header(
                    csrf.headerName(),
                    csrf.token()
                )

                .contentType(MediaType.APPLICATION_JSON)

                .content(json)
        );
    }


    // Valid dummy password change JSON

    private String validPasswordJson() {

        return """
            {
                "currentPassword": "%s",
                "newPassword": "%s",
                "confirmPassword": "%s"
            }
            """.formatted(

                PASSWORD,

                NEW_PASSWORD,

                NEW_PASSWORD
            );
    }
}
