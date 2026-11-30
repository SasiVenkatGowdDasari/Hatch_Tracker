
package com.hatchtracker.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class LoginAttemptServiceTest {

    private LoginAttemptService service;

    private static final String MOBILE = "9876543210";

    private static final String IP = "192.168.1.10";


    @BeforeEach
    void setUp() {

        service = new LoginAttemptService(
            5,
            20,
            15
        );
    }


    @Test
    void shouldAllowFirstLoginAttempt() {

        assertTrue(
            service.tryLogin(MOBILE, IP).allowed()
        );
    }


    @Test
    void shouldAllowFiveAccountAttempts() {

        for (int i = 0; i < 5; i++) {

            assertTrue(
                service.tryLogin(MOBILE, IP).allowed()
            );
        }
    }


    @Test
    void shouldBlockSixthAccountAttempt() {

        for (int i = 0; i < 5; i++) {

            service.tryLogin(MOBILE, IP);
        }

        assertFalse(
            service.tryLogin(MOBILE, IP).allowed()
        );
    }


    @Test
    void shouldReturnRetryAfterWhenBlocked() {

        for (int i = 0; i < 5; i++) {

            service.tryLogin(MOBILE, IP);
        }

        LoginAttemptService.LoginDecision decision =
            service.tryLogin(MOBILE, IP);

        assertFalse(decision.allowed());

        assertTrue(
            decision.retryAfterSeconds() > 0
        );

        assertTrue(
            decision.retryAfterSeconds() <= 900
        );
    }


    @Test
    void shouldResetAccountAfterSuccessfulLogin() {

        for (int i = 0; i < 4; i++) {

            service.tryLogin(MOBILE, IP);
        }

        service.loginSucceeded(MOBILE);

        for (int i = 0; i < 5; i++) {

            assertTrue(
                service.tryLogin(MOBILE, IP).allowed()
            );
        }
    }


    @Test
    void shouldTrackDifferentAccountsSeparately() {

        for (int i = 0; i < 5; i++) {

            service.tryLogin(MOBILE, IP);
        }

        assertTrue(
            service.tryLogin(
                "9876543211",
                IP
            ).allowed()
        );
    }


    @Test
    void shouldBlockAccountAcrossDifferentIpAddresses() {

        for (int i = 0; i < 5; i++) {

            service.tryLogin(MOBILE, IP);
        }

        assertFalse(
            service.tryLogin(
                MOBILE,
                "192.168.1.20"
            ).allowed()
        );
    }


    @Test
    void shouldBlockExcessiveIpRequests() {

        for (int i = 0; i < 20; i++) {

            String mobile = String.format(
                "9%09d",
                i
            );

            assertTrue(
                service.tryLogin(mobile, IP).allowed()
            );
        }

        assertFalse(
            service.tryLogin(
                "9999999999",
                IP
            ).allowed()
        );
    }


    @Test
    void shouldTrackDifferentIpAddressesSeparately() {

        for (int i = 0; i < 20; i++) {

            String mobile = String.format(
                "9%09d",
                i
            );

            service.tryLogin(mobile, IP);
        }

        assertTrue(
            service.tryLogin(
                "9999999999",
                "192.168.1.20"
            ).allowed()
        );
    }


    @Test
    void shouldNotResetIpCounterAfterSuccessfulLogin() {

        for (int i = 0; i < 20; i++) {

            assertTrue(
                service.tryLogin(MOBILE, IP).allowed()
            );

            service.loginSucceeded(MOBILE);
        }

        assertFalse(
            service.tryLogin(MOBILE, IP).allowed()
        );
    }


    @Test
    void shouldRejectInvalidConfiguration() {

        assertThrows(
            IllegalArgumentException.class,
            () -> new LoginAttemptService(
                0,
                20,
                15
            )
        );
    }
}
