
package com.hatchtracker.security;

import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Service
public class PasswordChangeAttemptService {

    private static final int MAX_ATTEMPTS = 5;

    private static final Duration WINDOW = Duration.ofMinutes(15);

    private final Map<Long, AttemptRecord> attempts = new HashMap<>();

    private static class AttemptRecord {

        private int count;

        private final Instant expiresAt;

        AttemptRecord(Instant expiresAt) {

            this.expiresAt = expiresAt;
        }
    }

    public synchronized long reserveAttempt(
            Long adminId) {

        Instant now = Instant.now();

        attempts.entrySet().removeIf(
                entry -> !entry.getValue().expiresAt.isAfter(now));

        AttemptRecord record = attempts.computeIfAbsent(
                adminId,
                id -> new AttemptRecord(
                        now.plus(WINDOW)));

        if (record.count >= MAX_ATTEMPTS) {

            long milliseconds = Duration.between(
                    now,
                    record.expiresAt).toMillis();

            return Math.max(
                    1,
                    (milliseconds + 999) / 1000);
        }

        record.count++;

        return 0;
    }

    public synchronized void reset(
            Long adminId) {

        attempts.remove(adminId);
    }
}
