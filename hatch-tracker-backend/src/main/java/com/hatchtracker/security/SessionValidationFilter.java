
package com.hatchtracker.security;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.repository.AdminUserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.AnonymousAuthenticationToken;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;

import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

public class SessionValidationFilter
        extends OncePerRequestFilter {


    private final AdminUserRepository
        adminUserRepository;

    private final SecurityAuditService
        securityAuditService;


    public SessionValidationFilter(

        AdminUserRepository adminUserRepository,

        SecurityAuditService securityAuditService

    ) {

        this.adminUserRepository =
            adminUserRepository;

        this.securityAuditService =
            securityAuditService;
    }


    @Override
    protected boolean shouldNotFilter(
        HttpServletRequest request
    ) {

        String path = request.getServletPath();

        boolean publicGet =

            "GET".equalsIgnoreCase(
                request.getMethod()
            ) &&

            (
                path.equals("/api/health") ||
                path.equals("/api/auth/csrf") ||
                path.startsWith("/api/public/")
            );


        boolean loginRequest =

            "POST".equalsIgnoreCase(
                request.getMethod()
            ) &&

            path.equals("/api/auth/login");


        return publicGet || loginRequest;
    }


    @Override
    protected void doFilterInternal(

        HttpServletRequest request,

        HttpServletResponse response,

        FilterChain filterChain

    ) throws ServletException, IOException {


        Authentication authentication =
            SecurityContextHolder
                .getContext()
                .getAuthentication();


        // 1. Allow anonymous requests to reach
        // Spring Security authorization.

        if (authentication == null ||

            !authentication.isAuthenticated() ||

            authentication instanceof
                AnonymousAuthenticationToken) {

            filterChain.doFilter(
                request,
                response
            );

            return;
        }


        // 2. Reject unexpected principal types.

        if (!(authentication.getPrincipal()
                instanceof AdminPrincipal principal)) {

            securityAuditService
                .invalidPrincipalDetected();

            invalidateSession(
                request,
                response,
                authentication
            );

            return;
        }


        // 3. Retrieve current administrator.

        AdminUser admin = adminUserRepository

            .findById(principal.getAdminId())

            .orElse(null);



        // 4. Validate administrator state.

        boolean validSession =

            admin != null &&

            admin.isEnabled() &&

            admin.getMobileNumber().equals(
                principal.getUsername()
            ) &&

            admin.getSecurityVersion() ==
                principal.getSecurityVersion() &&

            hasCurrentRole(
                authentication,
                admin
            );


        // 5. Reject invalid sessions.

        if (!validSession) {

            securityAuditService.sessionRevoked(
                principal.getAdminId()
            );

            invalidateSession(
                request,
                response,
                authentication
            );

            return;
        }


        // 6. Continue authorized request.

        filterChain.doFilter(
            request,
            response
        );
    }

private boolean hasCurrentRole(

    Authentication authentication,

    AdminUser admin

) {

    if (admin.getRole() == null) {

        return false;
    }

    String expectedRole =
        "ROLE_" + admin.getRole().name();

    return authentication
        .getAuthorities()
        .stream()
        .map(authority -> authority.getAuthority())
        .filter(authority -> authority != null)
        .filter(authority -> authority.startsWith("ROLE_"))
        .collect(java.util.stream.Collectors.toSet())
        .equals(java.util.Set.of(expectedRole));
}
    private void invalidateSession(

        HttpServletRequest request,

        HttpServletResponse response,

        Authentication authentication

    ) throws IOException {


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


        response.setStatus(
            HttpServletResponse.SC_UNAUTHORIZED
        );

        response.setContentType(
            "application/json"
        );

        response.setCharacterEncoding(
            "UTF-8"
        );

        response.setHeader(
            "Cache-Control",
            "no-store"
        );


        response.getWriter().write(
            """
            {
                "authenticated": false,
                "message": "Session expired. Please log in again."
            }
            """
        );
    }
}
