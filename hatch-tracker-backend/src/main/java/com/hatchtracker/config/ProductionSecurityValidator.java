
package com.hatchtracker.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;

import org.springframework.context.annotation.Profile;

import org.springframework.core.env.Environment;

import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
@Profile("prod")
public class ProductionSecurityValidator
        implements ApplicationRunner {

    private static final Logger logger =
        LoggerFactory.getLogger(
            ProductionSecurityValidator.class
        );

    private final Environment environment;


    // Constructor Injection

    public ProductionSecurityValidator(
        Environment environment
    ) {

        this.environment = environment;
    }


    // Validate Production Configuration

    @Override
    public void run(
        ApplicationArguments args
    ) {

        validateProductionConfiguration();

        logger.info(
            "Production security validation passed."
        );
    }


    public void validateProductionConfiguration() {


        // 1. Secure Session Cookies

        requireProperty(
            "server.servlet.session.cookie.secure",
            "true"
        );


        // 2. HTTP Only Cookies

        requireProperty(
            "server.servlet.session.cookie.http-only",
            "true"
        );


        // 3. Disable SQL Logging

        requireProperty(
            "spring.jpa.show-sql",
            "false"
        );


        // 4. Prevent Automatic Schema Modification

        requireProperty(
            "spring.jpa.hibernate.ddl-auto",
            "validate"
        );


        // 5. Disable Detailed Error Responses

        requireProperty(
            "spring.web.error.include-message",
            "never"
        );

        requireProperty(
            "spring.web.error.include-stacktrace",
            "never"
        );

        requireProperty(
            "spring.web.error.include-binding-errors",
            "never"
        );


        // 6. Disable DevTools Restart

        requireProperty(
            "spring.devtools.restart.enabled",
            "false"
        );


        // 7. Validate Database Credentials

        String username = requireNonBlank(
            "spring.datasource.username"
        );

        requireNonBlank(
            "spring.datasource.password"
        );

        requireNonBlank(
            "spring.datasource.url"
        );


        // 8. Prevent Root Database Usage

        if ("root".equalsIgnoreCase(
                username.trim()
            )) {

            throw new IllegalStateException(
                "Root database account is not allowed "
                + "in production."
            );
        }


        // 9. Validate SameSite Cookie Policy

        String sameSite = requireNonBlank(
            "server.servlet.session.cookie.same-site"
        ).toLowerCase(Locale.ROOT);

        if (!"lax".equals(sameSite) &&
            !"strict".equals(sameSite)) {

            throw new IllegalStateException(
                "Unsafe production SameSite cookie policy."
            );
        }
    }


    // Validate Required Property Value

    private void requireProperty(
        String propertyName,
        String expectedValue
    ) {

        String actualValue =
            environment.getProperty(propertyName);

        if (!expectedValue.equalsIgnoreCase(
                actualValue
            )) {

            throw new IllegalStateException(
                "Unsafe production configuration: "
                + propertyName
                + " must be "
                + expectedValue
            );
        }
    }


    // Validate Required Non-Empty Property

    private String requireNonBlank(
        String propertyName
    ) {

        String value =
            environment.getProperty(propertyName);

        if (value == null || value.isBlank()) {

            throw new IllegalStateException(
                "Missing production configuration: "
                + propertyName
            );
        }

        return value;
    }
}
