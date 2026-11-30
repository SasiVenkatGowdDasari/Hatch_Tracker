package com.hatchtracker.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

class PasswordChangeAttemptServiceTest {

    private PasswordChangeAttemptService service;

    private static final Long ADMIN_ID = 1L;

    private static final Long OTHER_ADMIN_ID = 2L;


    @BeforeEach
    void setUp() {

        service = new PasswordChangeAttemptService();
    }


    // 1. Allow First Password Change Attempt

    @Test
    void shouldAllowFirstAttempt() {

        assertEquals(
            0L,
            service.reserveAttempt(ADMIN_ID)
        );
    }


    // 2. Allow Maximum Five Attempts

    @Test
    void shouldAllowFirstFiveAttempts() {

        for (int i = 0; i < 5; i++) {

            assertEquals(
                0L,
                service.reserveAttempt(ADMIN_ID)
            );
        }
    }


    // 3. Block Sixth Attempt

    @Test
    void shouldBlockSixthAttempt() {

        exhaustAttempts(ADMIN_ID);

        long retryAfter =
            service.reserveAttempt(ADMIN_ID);

        assertTrue(retryAfter > 0);
    }


    // 4. Continue Blocking Additional Attempts

    @Test
    void shouldContinueBlockingAdditionalAttempts() {

        exhaustAttempts(ADMIN_ID);

        for (int i = 0; i < 10; i++) {

            assertTrue(
                service.reserveAttempt(ADMIN_ID) > 0
            );
        }
    }


    // 5. Validate Retry After Duration

    @Test
    void shouldReturnValidRetryAfterDuration() {

        exhaustAttempts(ADMIN_ID);

        long retryAfter =
            service.reserveAttempt(ADMIN_ID);

        assertTrue(retryAfter >= 1);

        assertTrue(retryAfter <= 900);
    }


    // 6. Blocked Requests Must Not Extend Window

    @Test
    void shouldNotExtendBlockingWindow() {

        exhaustAttempts(ADMIN_ID);

        long firstRetry =
            service.reserveAttempt(ADMIN_ID);

        long secondRetry =
            service.reserveAttempt(ADMIN_ID);

        assertTrue(firstRetry > 0);

        assertTrue(secondRetry > 0);

        assertTrue(secondRetry <= firstRetry);
    }


    // 7. Different Administrators Are Independent

    @Test
    void shouldTrackAdministratorsIndependently() {

        exhaustAttempts(ADMIN_ID);

        assertTrue(
            service.reserveAttempt(ADMIN_ID) > 0
        );

        assertEquals(
            0L,
            service.reserveAttempt(OTHER_ADMIN_ID)
        );
    }


    // 8. Reset Blocked Administrator

    @Test
    void shouldAllowAttemptAfterReset() {

        exhaustAttempts(ADMIN_ID);

        assertTrue(
            service.reserveAttempt(ADMIN_ID) > 0
        );

        service.reset(ADMIN_ID);

        assertEquals(
            0L,
            service.reserveAttempt(ADMIN_ID)
        );
    }


    // 9. Restore Complete Attempt Allowance

    @Test
    void shouldRestoreAllFiveAttemptsAfterReset() {

        exhaustAttempts(ADMIN_ID);

        service.reset(ADMIN_ID);

        exhaustAttempts(ADMIN_ID);

        assertTrue(
            service.reserveAttempt(ADMIN_ID) > 0
        );
    }


    // 10. Reset Must Not Affect Other Administrators

    @Test
    void shouldNotResetOtherAdministrators() {

        exhaustAttempts(ADMIN_ID);

        exhaustAttempts(OTHER_ADMIN_ID);

        service.reset(ADMIN_ID);

        assertEquals(
            0L,
            service.reserveAttempt(ADMIN_ID)
        );

        assertTrue(
            service.reserveAttempt(OTHER_ADMIN_ID) > 0
        );
    }


    // 11. Reset Unknown Administrator Safely

    @Test
    void shouldSafelyResetUnknownAdministrator() {

        assertDoesNotThrow(
            () -> service.reset(999L)
        );

        assertEquals(
            0L,
            service.reserveAttempt(999L)
        );
    }


    // 12. Repeated Reset Must Be Safe

    @Test
    void shouldSafelyResetMultipleTimes() {

        exhaustAttempts(ADMIN_ID);

        service.reset(ADMIN_ID);

        service.reset(ADMIN_ID);

        service.reset(ADMIN_ID);

        exhaustAttempts(ADMIN_ID);

        assertTrue(
            service.reserveAttempt(ADMIN_ID) > 0
        );
    }


    // 13. Concurrent Requests Must Respect Limit

    @Test
    void shouldAllowOnlyFiveConcurrentAttempts()
            throws Exception {

        ExecutorService executor =
            Executors.newFixedThreadPool(10);

        try {

            List<Callable<Long>> tasks =
                new ArrayList<>();

            for (int i = 0; i < 20; i++) {

                tasks.add(
                    () -> service.reserveAttempt(
                        ADMIN_ID
                    )
                );
            }

            List<Future<Long>> results =
                executor.invokeAll(
                    tasks,
                    5,
                    TimeUnit.SECONDS
                );

            int allowed = 0;

            int blocked = 0;

            for (Future<Long> result : results) {

                long retryAfter = result.get();

                if (retryAfter == 0) {

                    allowed++;

                } else {

                    assertTrue(retryAfter > 0);

                    blocked++;
                }
            }

            assertEquals(5, allowed);

            assertEquals(15, blocked);

        } finally {

            executor.shutdownNow();
        }
    }


    // Reusable Test Helper

    private void exhaustAttempts(Long adminId) {

        for (int i = 0; i < 5; i++) {

            assertEquals(
                0L,
                service.reserveAttempt(adminId)
            );
        }
    }
}