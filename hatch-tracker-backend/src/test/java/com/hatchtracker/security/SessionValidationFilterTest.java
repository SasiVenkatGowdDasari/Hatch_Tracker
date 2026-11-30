package com.hatchtracker.security;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.repository.AdminUserRepository;

import jakarta.servlet.FilterChain;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;

import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SessionValidationFilterTest {

    private AdminUserRepository adminUserRepository;

    private SecurityAuditService securityAuditService;

    private SessionValidationFilter filter;

    private MockHttpServletRequest request;

    private MockHttpServletResponse response;

    private FilterChain filterChain;

    private AdminUser admin;

    private AdminPrincipal principal;


    private static final Long ADMIN_ID = 1L;

    private static final String MOBILE_NUMBER =
        "9000000001";

    private static final long SECURITY_VERSION = 5L;


    // ==========================================
    // TEST SETUP
    // ==========================================

    @BeforeEach
    void setUp() {

        SecurityContextHolder.clearContext();

        adminUserRepository =
            mock(AdminUserRepository.class);

        securityAuditService =
            mock(SecurityAuditService.class);

        filterChain =
            mock(FilterChain.class);

        filter = new SessionValidationFilter(
            adminUserRepository,
            securityAuditService
        );

        request = new MockHttpServletRequest();

        request.setMethod("GET");

        request.setServletPath("/api/auth/me");

        response = new MockHttpServletResponse();


        // Mock administrator database record

        admin = mock(AdminUser.class);

        when(admin.getId())
            .thenReturn(ADMIN_ID);

        when(admin.getMobileNumber())
            .thenReturn(MOBILE_NUMBER);

        when(admin.getPasswordHash())
            .thenReturn("dummy-test-password-hash");

        when(admin.isEnabled())
            .thenReturn(true);

        when(admin.getRole())
            .thenReturn(UserRole.ADMIN);

        when(admin.getSecurityVersion())
            .thenReturn(SECURITY_VERSION);


        // Create authenticated principal

        principal = new AdminPrincipal(admin);


        // Mock repository response

        when(adminUserRepository.findById(ADMIN_ID))
            .thenReturn(Optional.of(admin));
    }


    // Clear authentication after every test

    @AfterEach
    void tearDown() {

        SecurityContextHolder.clearContext();
    }


    // ==========================================
    // 1. VALID ADMINISTRATOR
    // ==========================================

    @Test
    void shouldAllowValidAdministrator()
            throws Exception {

        authenticate("ROLE_ADMIN");

        filter.doFilter(
            request,
            response,
            filterChain
        );

        verify(filterChain)
            .doFilter(request, response);

        assertEquals(200, response.getStatus());

        verifyNoInteractions(securityAuditService);
    }


    // ==========================================
    // 2. SPRING SECURITY PASSWORD FACTOR
    // ==========================================

    @Test
    void shouldAllowAdminWithPasswordFactor()
            throws Exception {

        authenticate(
            "ROLE_ADMIN",
            "FACTOR_PASSWORD"
        );

        filter.doFilter(
            request,
            response,
            filterChain
        );

        verify(filterChain)
            .doFilter(request, response);

        assertEquals(200, response.getStatus());

        verifyNoInteractions(securityAuditService);
    }


    // ==========================================
    // 3. DISABLED ADMINISTRATOR
    // ==========================================

    @Test
    void shouldRejectDisabledAdministrator()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(admin.isEnabled())
            .thenReturn(false);

        assertSessionRevoked();
    }


    // ==========================================
    // 4. DELETED ADMINISTRATOR
    // ==========================================

    @Test
    void shouldRejectDeletedAdministrator()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(adminUserRepository.findById(ADMIN_ID))
            .thenReturn(Optional.empty());

        assertSessionRevoked();
    }


    // ==========================================
    // 5. MOBILE NUMBER CHANGED
    // ==========================================

    @Test
    void shouldRejectChangedMobileNumber()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(admin.getMobileNumber())
            .thenReturn("9000000002");

        assertSessionRevoked();
    }


    // ==========================================
    // 6. SECURITY VERSION CHANGED
    // ==========================================

    @Test
    void shouldRejectChangedSecurityVersion()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(admin.getSecurityVersion())
            .thenReturn(SECURITY_VERSION + 1);

        assertSessionRevoked();
    }


    // ==========================================
    // 7. INCORRECT APPLICATION ROLE
    // ==========================================

    @Test
    void shouldRejectIncorrectRole()
            throws Exception {

        authenticate("ROLE_USER");

        assertSessionRevoked();
    }


    // ==========================================
    // 8. ADDITIONAL UNAUTHORIZED ROLE
    // ==========================================

    @Test
    void shouldRejectAdditionalApplicationRole()
            throws Exception {

        authenticate(
            "ROLE_ADMIN",
            "ROLE_USER",
            "FACTOR_PASSWORD"
        );

        assertSessionRevoked();
    }


    // ==========================================
    // 9. PASSWORD FACTOR WITHOUT ADMIN ROLE
    // ==========================================

    @Test
    void shouldRejectPasswordFactorWithoutRole()
            throws Exception {

        authenticate("FACTOR_PASSWORD");

        assertSessionRevoked();
    }


    // ==========================================
    // 10. EMPTY AUTHORITIES
    // ==========================================

    @Test
    void shouldRejectEmptyAuthorities()
            throws Exception {

        authenticate();

        assertSessionRevoked();
    }


    // ==========================================
    // 11. NULL DATABASE ROLE
    // ==========================================

    @Test
    void shouldRejectNullDatabaseRole()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(admin.getRole())
            .thenReturn(null);

        assertSessionRevoked();
    }


    // ==========================================
    // 12. INVALID PRINCIPAL TYPE
    // ==========================================

    @Test
    void shouldRejectUnexpectedPrincipal()
            throws Exception {

        Authentication authentication =
            UsernamePasswordAuthenticationToken
                .authenticated(
                    "unexpected-principal",
                    null,
                    List.of(
                        new SimpleGrantedAuthority(
                            "ROLE_ADMIN"
                        )
                    )
                );

        SecurityContextHolder.getContext()
            .setAuthentication(authentication);

        filter.doFilter(
            request,
            response,
            filterChain
        );

        assertEquals(401, response.getStatus());

        verifyNoInteractions(filterChain);

        verify(securityAuditService)
            .invalidPrincipalDetected();

        verifyNoInteractions(adminUserRepository);
    }


    // ==========================================
    // 13. NO AUTHENTICATION
    // ==========================================

    @Test
    void shouldContinueWithoutAuthentication()
            throws Exception {

        SecurityContextHolder.clearContext();

        filter.doFilter(
            request,
            response,
            filterChain
        );

        verify(filterChain)
            .doFilter(request, response);

        verifyNoInteractions(adminUserRepository);

        verifyNoInteractions(securityAuditService);
    }


    // ==========================================
    // 14. ANONYMOUS AUTHENTICATION
    // ==========================================

    @Test
    void shouldContinueAnonymousAuthentication()
            throws Exception {

        Authentication authentication =
            new AnonymousAuthenticationToken(
                "test-key",
                "anonymousUser",
                List.of(
                    new SimpleGrantedAuthority(
                        "ROLE_ANONYMOUS"
                    )
                )
            );

        SecurityContextHolder.getContext()
            .setAuthentication(authentication);

        filter.doFilter(
            request,
            response,
            filterChain
        );

        verify(filterChain)
            .doFilter(request, response);

        verifyNoInteractions(adminUserRepository);
    }


    // ==========================================
    // 15. UNAUTHENTICATED TOKEN
    // ==========================================

    @Test
    void shouldContinueUnauthenticatedToken()
            throws Exception {

        Authentication authentication =
            UsernamePasswordAuthenticationToken
                .unauthenticated(
                    MOBILE_NUMBER,
                    null
                );

        SecurityContextHolder.getContext()
            .setAuthentication(authentication);

        filter.doFilter(
            request,
            response,
            filterChain
        );

        verify(filterChain)
            .doFilter(request, response);

        verifyNoInteractions(adminUserRepository);
    }


    // ==========================================
    // 16. HEALTH ENDPOINT
    // ==========================================

    @Test
    void shouldSkipHealthEndpoint()
            throws Exception {

        assertPublicEndpointSkipped(
            "GET",
            "/api/health"
        );
    }


    // ==========================================
    // 17. CSRF ENDPOINT
    // ==========================================

    @Test
    void shouldSkipCsrfEndpoint()
            throws Exception {

        assertPublicEndpointSkipped(
            "GET",
            "/api/auth/csrf"
        );
    }


    // ==========================================
    // 18. PUBLIC HISTORY ENDPOINT
    // ==========================================

    @Test
    void shouldSkipPublicEndpoint()
            throws Exception {

        assertPublicEndpointSkipped(
            "GET",
            "/api/public/history"
        );
    }


    // ==========================================
    // 19. LOGIN ENDPOINT
    // ==========================================

    @Test
    void shouldSkipLoginEndpoint()
            throws Exception {

        assertPublicEndpointSkipped(
            "POST",
            "/api/auth/login"
        );
    }


    // ==========================================
    // 20. PUBLIC POST MUST NOT BE SKIPPED
    // ==========================================

    @Test
    void shouldValidatePublicPostRequest()
            throws Exception {

        request.setMethod("POST");

        request.setServletPath(
            "/api/public/history"
        );

        authenticate("ROLE_ADMIN");

        when(admin.isEnabled())
            .thenReturn(false);

        assertSessionRevoked();
    }


    // ==========================================
    // 21. INVALIDATE EXISTING SESSION
    // ==========================================

    @Test
    void shouldInvalidateExistingSession()
            throws Exception {

        MockHttpSession session =
            new MockHttpSession();

        request.setSession(session);

        authenticate("ROLE_ADMIN");

        when(admin.isEnabled())
            .thenReturn(false);

        assertSessionRevoked();

        assertTrue(session.isInvalid());

        assertNull(
            SecurityContextHolder.getContext()
                .getAuthentication()
        );
    }


    // ==========================================
    // 22. CLEAR SESSION COOKIE
    // ==========================================

    @Test
    void shouldClearSessionCookie()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(admin.isEnabled())
            .thenReturn(false);

        assertSessionRevoked();

        var cookie =
            response.getCookie("JSESSIONID");

        assertNotNull(cookie);

        assertEquals(0, cookie.getMaxAge());
    }


    // ==========================================
    // 23. VERIFY SECURITY RESPONSE
    // ==========================================

    @Test
    void shouldReturnSecureUnauthorizedResponse()
            throws Exception {

        authenticate("ROLE_ADMIN");

        when(admin.isEnabled())
            .thenReturn(false);

        assertSessionRevoked();

        assertEquals(
            "no-store",
            response.getHeader("Cache-Control")
        );

        assertNotNull(response.getContentType());

        assertTrue(
            response.getContentType()
                .startsWith("application/json")
        );

        assertEquals(
            "UTF-8",
            response.getCharacterEncoding()
        );

        String body =
            response.getContentAsString();

        assertTrue(
            body.contains("\"authenticated\": false")
        );

        assertTrue(
            body.contains(
                "Session expired. Please log in again."
            )
        );
    }


    // ==========================================
    // REUSABLE HELPER METHODS
    // ==========================================

    private void authenticate(
        String... authorities
    ) {

        List<SimpleGrantedAuthority> grantedAuthorities =
            Arrays.stream(authorities)

                .map(SimpleGrantedAuthority::new)

                .toList();

        Authentication authentication =
            UsernamePasswordAuthenticationToken
                .authenticated(
                    principal,
                    null,
                    grantedAuthorities
                );

        SecurityContextHolder.getContext()
            .setAuthentication(authentication);
    }


    private void assertSessionRevoked()
            throws Exception {

        filter.doFilter(
            request,
            response,
            filterChain
        );

        assertEquals(401, response.getStatus());

        verifyNoInteractions(filterChain);

        verify(securityAuditService)
            .sessionRevoked(ADMIN_ID);
    }


    private void assertPublicEndpointSkipped(
        String method,
        String path
    ) throws Exception {

        request.setMethod(method);

        request.setServletPath(path);

        authenticate("ROLE_ADMIN");

        filter.doFilter(
            request,
            response,
            filterChain
        );

        verify(filterChain)
            .doFilter(request, response);

        verifyNoInteractions(adminUserRepository);

        verifyNoInteractions(securityAuditService);
    }
}