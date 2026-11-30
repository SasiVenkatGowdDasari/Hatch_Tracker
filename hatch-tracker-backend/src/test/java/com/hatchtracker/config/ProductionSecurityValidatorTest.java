package com.hatchtracker.config;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.*;

class ProductionSecurityValidatorTest {

    private MockEnvironment environment;

    private ProductionSecurityValidator validator;


    @BeforeEach
    void setUp() {

        environment = new MockEnvironment()

            .withProperty(
                "server.servlet.session.cookie.secure",
                "true"
            )

            .withProperty(
                "server.servlet.session.cookie.http-only",
                "true"
            )

            .withProperty(
                "server.servlet.session.cookie.same-site",
                "lax"
            )

            .withProperty(
                "spring.jpa.show-sql",
                "false"
            )

            .withProperty(
                "spring.jpa.hibernate.ddl-auto",
                "validate"
            )

            .withProperty(
                "spring.web.error.include-message",
                "never"
            )

            .withProperty(
                "spring.web.error.include-stacktrace",
                "never"
            )

            .withProperty(
                "spring.web.error.include-binding-errors",
                "never"
            )

            .withProperty(
                "spring.devtools.restart.enabled",
                "false"
            )

            .withProperty(
                "spring.datasource.username",
                "hatch_app"
            )

            .withProperty(
                "spring.datasource.password",
                "test-only-password"
            )

            .withProperty(
                "spring.datasource.url",
                "jdbc:mysql://localhost:3306/hatch_tracker"
            );


        validator =
            new ProductionSecurityValidator(environment);
    }


    // 1. Valid Production Configuration

    @Test
    void shouldAcceptValidProductionConfiguration() {

        assertDoesNotThrow(
            validator::validateProductionConfiguration
        );
    }


    // 2. Reject Insecure Session Cookies

    @Test
    void shouldRejectInsecureSessionCookie() {

        assertRejected(
            "server.servlet.session.cookie.secure",
            "false"
        );
    }


    // 3. Reject Non-HttpOnly Cookies

    @Test
    void shouldRejectNonHttpOnlyCookie() {

        assertRejected(
            "server.servlet.session.cookie.http-only",
            "false"
        );
    }


    // 4. Reject Enabled SQL Logging

    @Test
    void shouldRejectEnabledSqlLogging() {

        assertRejected(
            "spring.jpa.show-sql",
            "true"
        );
    }


    // 5. Reject Automatic Schema Updates

    @Test
    void shouldRejectSchemaUpdate() {

        assertRejected(
            "spring.jpa.hibernate.ddl-auto",
            "update"
        );
    }


    // 6. Reject Schema Recreation

    @Test
    void shouldRejectCreateDrop() {

        assertRejected(
            "spring.jpa.hibernate.ddl-auto",
            "create-drop"
        );
    }


    // 7. Reject Exposed Error Messages

    @Test
    void shouldRejectExposedErrorMessages() {

        assertRejected(
            "spring.web.error.include-message",
            "always"
        );
    }


    // 8. Reject Exposed Stack Traces

    @Test
    void shouldRejectExposedStackTraces() {

        assertRejected(
            "spring.web.error.include-stacktrace",
            "always"
        );
    }


    // 9. Reject Exposed Binding Errors

    @Test
    void shouldRejectExposedBindingErrors() {

        assertRejected(
            "spring.web.error.include-binding-errors",
            "always"
        );
    }


    // 10. Reject DevTools Restart

    @Test
    void shouldRejectEnabledDevToolsRestart() {

        assertRejected(
            "spring.devtools.restart.enabled",
            "true"
        );
    }


    // 11. Reject MySQL Root User

    @Test
    void shouldRejectRootDatabaseUser() {

        assertRejected(
            "spring.datasource.username",
            "root"
        );
    }


    // 12. Reject Root With Extra Spaces

    @Test
    void shouldRejectRootWithWhitespace() {

        assertRejected(
            "spring.datasource.username",
            " ROOT "
        );
    }


    // 13. Reject Empty Database Username

    @Test
    void shouldRejectEmptyDatabaseUsername() {

        assertRejected(
            "spring.datasource.username",
            ""
        );
    }


    // 14. Reject Empty Database Password

    @Test
    void shouldRejectEmptyDatabasePassword() {

        assertRejected(
            "spring.datasource.password",
            ""
        );
    }


    // 15. Reject Blank Database Password

    @Test
    void shouldRejectBlankDatabasePassword() {

        assertRejected(
            "spring.datasource.password",
            "   "
        );
    }


    // 16. Reject Empty Database URL

    @Test
    void shouldRejectEmptyDatabaseUrl() {

        assertRejected(
            "spring.datasource.url",
            ""
        );
    }


    // 17. Reject SameSite None

    @Test
    void shouldRejectSameSiteNone() {

        assertRejected(
            "server.servlet.session.cookie.same-site",
            "none"
        );
    }


    // 18. Reject Invalid SameSite Value

    @Test
    void shouldRejectInvalidSameSiteValue() {

        assertRejected(
            "server.servlet.session.cookie.same-site",
            "invalid"
        );
    }


    // 19. Accept SameSite Strict

    @Test
    void shouldAcceptSameSiteStrict() {

        environment.setProperty(
            "server.servlet.session.cookie.same-site",
            "strict"
        );

        assertDoesNotThrow(
            validator::validateProductionConfiguration
        );
    }


    // 20. Reject Missing Database Password

    @Test
    void shouldRejectMissingDatabasePassword() {

        environment.getPropertySources()
            .iterator()
            .forEachRemaining(source -> {

                if (source instanceof
                    org.springframework.mock.env.MockPropertySource
                        mockSource) {

                    mockSource.getSource().remove(
                        "spring.datasource.password"
                    );
                }
            });

        assertThrows(
            IllegalStateException.class,
            validator::validateProductionConfiguration
        );
    }


    // Reusable Test Helper

    private void assertRejected(
        String property,
        String value
    ) {

        environment.setProperty(
            property,
            value
        );

        assertThrows(
            IllegalStateException.class,
            validator::validateProductionConfiguration
        );
    }
}