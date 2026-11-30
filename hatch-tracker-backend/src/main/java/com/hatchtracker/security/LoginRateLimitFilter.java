
package com.hatchtracker.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

public class LoginRateLimitFilter
        extends OncePerRequestFilter {

    private final LoginAttemptService loginAttemptService;

    private final SecurityAuditService securityAuditService;


    // Constructor Injection

    public LoginRateLimitFilter(
        LoginAttemptService loginAttemptService,
        SecurityAuditService securityAuditService
    ) {

        this.loginAttemptService = loginAttemptService;

        this.securityAuditService = securityAuditService;
    }


    // Filter Only Login Requests

    @Override
    protected boolean shouldNotFilter(
        HttpServletRequest request
    ) {

        return !(
            "POST".equalsIgnoreCase(request.getMethod()) &&
            "/api/auth/login".equals(request.getServletPath())
        );
    }


    // Execute Rate Limit Validation

    @Override
    protected void doFilterInternal(

        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain

    ) throws ServletException, IOException {


        // 1. Retrieve Submitted Mobile Number

        String mobileNumber =
            request.getParameter("mobileNumber");

        if (mobileNumber == null) {

            mobileNumber = "";
        }

        mobileNumber = mobileNumber.trim();


        // 2. Normalize Invalid Mobile Numbers

        if (!mobileNumber.matches("[6-9][0-9]{9}")) {

            mobileNumber = "INVALID_MOBILE";
        }


        // 3. Retrieve Client IP Address

        String ipAddress = request.getRemoteAddr();


        // 4. Check Login Limits

        LoginAttemptService.LoginDecision decision =
            loginAttemptService.tryLogin(
                mobileNumber,
                ipAddress
            );


        // 5. Reject Excessive Login Attempts

        if (!decision.allowed()) {


            // Record Security Audit Event

            securityAuditService.loginRateLimited();


            response.setStatus(429);

            response.setContentType("application/json");

            response.setCharacterEncoding("UTF-8");

            response.setHeader(
                "Cache-Control",
                "no-store"
            );

            response.setHeader(
                "Retry-After",
                String.valueOf(
                    decision.retryAfterSeconds()
                )
            );

            response.getWriter().write(
                """
                {
                    "authenticated": false,
                    "message": "Too many login attempts. Please try again later."
                }
                """
            );

            return;
        }


        // 6. Continue Spring Security Authentication

        filterChain.doFilter(request, response);
    }
}
