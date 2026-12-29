
package com.hatchtracker.config;

import com.hatchtracker.repository.AdminUserRepository;

import com.hatchtracker.security.AdminPrincipal;
import com.hatchtracker.security.AdminUserDetailsService;
import com.hatchtracker.security.LoginAttemptService;
import com.hatchtracker.security.LoginRateLimitFilter;
import com.hatchtracker.security.SessionValidationFilter;
import com.hatchtracker.security.SecurityAuditService;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;

import org.springframework.security.authentication.dao.DaoAuthenticationProvider;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;

import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;

import org.springframework.security.config.http.SessionCreationPolicy;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.security.web.SecurityFilterChain;

import org.springframework.security.web.access.intercept.AuthorizationFilter;

import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;

import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;

import java.io.IOException;

@Configuration
@EnableWebSecurity
public class SecurityConfig {


    // ==========================================
    // PASSWORD ENCODER
    // ==========================================

    @Bean
    public PasswordEncoder passwordEncoder() {

        return new BCryptPasswordEncoder(12);
    }


    // ==========================================
    // AUTHENTICATION PROVIDER
    // ==========================================

    @Bean
    public DaoAuthenticationProvider
        authenticationProvider(

            AdminUserDetailsService
                userDetailsService,

            PasswordEncoder passwordEncoder

        ) {

        DaoAuthenticationProvider provider =
            new DaoAuthenticationProvider(
                userDetailsService
            );

        provider.setPasswordEncoder(
            passwordEncoder
        );

        return provider;
    }


    // ==========================================
    // SECURITY FILTER CHAIN
    // ==========================================

    @Bean
    public SecurityFilterChain securityFilterChain(

        HttpSecurity http,

        DaoAuthenticationProvider provider,

        LoginAttemptService loginAttemptService,

        AdminUserRepository adminUserRepository,

        SecurityAuditService securityAuditService,
        com.hatchtracker.repository.PushDeviceRepository pushDevices

    ) throws Exception {


        http

            .authenticationProvider(provider)


            // LOGIN RATE LIMITING

            .addFilterBefore(

                new LoginRateLimitFilter(
                    loginAttemptService,
                    securityAuditService
                ),

                UsernamePasswordAuthenticationFilter.class
            )


            // SESSION VALIDATION

            .addFilterBefore(

                new SessionValidationFilter(
                    adminUserRepository,
                    securityAuditService
                ),

                AuthorizationFilter.class
            )


            // CSRF PROTECTION

            .csrf(csrf -> csrf

                .csrfTokenRepository(
                    new HttpSessionCsrfTokenRepository()
                )
            )


            // SECURITY HEADERS

            .headers(headers -> headers

                .contentTypeOptions(
                    options -> {}
                )

                .frameOptions(
                    frame -> frame.deny()
                )

                .contentSecurityPolicy(csp -> csp

                    .policyDirectives(
                        "default-src 'none'; " +
                        "frame-ancestors 'none'; " +
                        "base-uri 'none'; " +
                        "form-action 'self'"
                    )
                )

                .referrerPolicy(referrer -> referrer

                    .policy(
                        ReferrerPolicyHeaderWriter
                            .ReferrerPolicy.NO_REFERRER
                    )
                )

                .permissionsPolicyHeader(
                    permissions -> permissions.policy(
                        "camera=(), " +
                        "microphone=(), " +
                        "geolocation=()"
                    )
                )

                .httpStrictTransportSecurity(hsts -> hsts

                    .includeSubDomains(false)

                    .maxAgeInSeconds(31536000)
                )
            )


            // API AUTHORIZATION

            .authorizeHttpRequests(auth -> auth

                .requestMatchers(

                    HttpMethod.GET,

                    "/api/health",

                    "/api/public/**",

                    "/api/auth/csrf"

                ).permitAll()


                .requestMatchers(

                    HttpMethod.POST,

                    "/api/auth/login"

                ).permitAll()


                .requestMatchers(HttpMethod.GET,"/api/finance").hasAnyRole("OWNER","ADMIN")
                .requestMatchers(HttpMethod.POST,"/api/finance/expense-requests").hasRole("ADMIN")
                .requestMatchers("/api/finance", "/api/finance/**", "/api/payments", "/api/payments/**").hasRole("OWNER")
                .requestMatchers("/api/admins", "/api/admins/**", "/api/batches/*/payment-correction", "/api/batches/*/discount-correction", "/api/batches/*/payment-audit", "/api/backup/**").hasRole("OWNER")
                .anyRequest()
                .hasAnyRole("OWNER", "ADMIN")
            )


            // SESSION MANAGEMENT

            .sessionManagement(session -> session

                .sessionCreationPolicy(
                    SessionCreationPolicy.IF_REQUIRED
                )

                .sessionFixation(
                    fixation -> fixation.changeSessionId()
                )
            )


            // LOGIN CONFIGURATION

            .formLogin(form -> form

                .loginPage("/login")

                .loginProcessingUrl(
                    "/api/auth/login"
                )

                .usernameParameter(
                    "mobileNumber"
                )

                .passwordParameter(
                    "password"
                )


                // LOGIN SUCCESS

                .successHandler(
                    (request, response, authentication) -> {

                        loginAttemptService.loginSucceeded(
                            authentication.getName()
                        );

                        if (authentication.getPrincipal()
                                instanceof AdminPrincipal principal) {

                            securityAuditService.loginSucceeded(
                                principal.getAdminId()
                            );
                        }

                        writeJson(
                            response,
                            HttpServletResponse.SC_OK,
                            """
                            {
                                "authenticated": true,
                                "message": "Login successful"
                            }
                            """
                        );
                    }
                )


                // LOGIN FAILURE

                .failureHandler(
                    (request, response, exception) -> {

                        securityAuditService.loginFailed();

                        writeJson(
                            response,
                            HttpServletResponse.SC_UNAUTHORIZED,
                            """
                            {
                                "authenticated": false,
                                "message": "Invalid login credentials"
                            }
                            """
                        );
                    }
                )
            )


            // LOGOUT CONFIGURATION

            .logout(logout -> logout

                .logoutUrl(
                    "/api/auth/logout"
                )

                .invalidateHttpSession(true)

                .clearAuthentication(true)

                .deleteCookies("JSESSIONID")


                .logoutSuccessHandler(
                    (request, response, authentication) -> {

                        if (authentication != null &&

                            authentication.getPrincipal()
                                instanceof AdminPrincipal principal) {

                            if (request.getRequestedSessionId() != null) pushDevices.deleteByAdminIdAndSessionHash(principal.getAdminId(), com.hatchtracker.controller.PushController.hash(request.getRequestedSessionId()));
                            securityAuditService.logoutSucceeded(
                                principal.getAdminId()
                            );
                        }

                        writeJson(
                            response,
                            HttpServletResponse.SC_OK,
                            """
                            {
                                "authenticated": false,
                                "message": "Logout successful"
                            }
                            """
                        );
                    }
                )
            )


            // SECURITY ERROR HANDLING

            .exceptionHandling(exception -> exception

                .authenticationEntryPoint(
                    (request, response, error) -> {

                        writeJson(
                            response,
                            HttpServletResponse.SC_UNAUTHORIZED,
                            """
                            {
                                "message": "Authentication required"
                            }
                            """
                        );
                    }
                )

                .accessDeniedHandler(
                    (request, response, error) -> {

                        writeJson(
                            response,
                            HttpServletResponse.SC_FORBIDDEN,
                            """
                            {
                                "message": "Access denied"
                            }
                            """
                        );
                    }
                )
            )


            // DISABLE UNUSED AUTHENTICATION METHODS

            .httpBasic(
                AbstractHttpConfigurer::disable
            )

            .requestCache(
                AbstractHttpConfigurer::disable
            );


        return http.build();
    }


    // ==========================================
    // JSON RESPONSE HELPER
    // ==========================================

    private static void writeJson(

        HttpServletResponse response,

        int status,

        String body

    ) throws IOException {


        response.setStatus(status);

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

        response.getWriter().write(body);
    }
}

