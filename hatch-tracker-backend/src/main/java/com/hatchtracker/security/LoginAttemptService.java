
package com.hatchtracker.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Service
public class LoginAttemptService {

    private final int maxAccountAttempts;
    private final int maxIpAttempts;
    private final Duration window;

    private static final int MAX_TRACKED_KEYS = 10000;

    private final Map<String, AttemptRecord> accountAttempts =
        new HashMap<>();

    private final Map<String, AttemptRecord> ipAttempts =
        new HashMap<>();


    // Constructor Injection

    public LoginAttemptService(

        @Value("${app.security.max-account-attempts:5}")
        int maxAccountAttempts,

        @Value("${app.security.max-ip-attempts:20}")
        int maxIpAttempts,

        @Value("${app.security.login-window-minutes:15}")
        long windowMinutes

    ) {

        if (maxAccountAttempts <= 0 ||
            maxIpAttempts <= 0 ||
            windowMinutes <= 0) {

            throw new IllegalArgumentException(
                "Invalid login rate limit configuration"
            );
        }

        this.maxAccountAttempts = maxAccountAttempts;
        this.maxIpAttempts = maxIpAttempts;
        this.window = Duration.ofMinutes(windowMinutes);
    }


    // Internal Attempt Record

    private static class AttemptRecord {

        private int attempts;

        private final Instant expiresAt;

        AttemptRecord(Instant expiresAt) {

            this.attempts = 0;
            this.expiresAt = expiresAt;
        }
    }


    // Rate Limit Result

    public record LoginDecision(
        boolean allowed,
        long retryAfterSeconds
    ) {
    }


    // Check and Reserve Login Attempt

    public synchronized LoginDecision tryLogin(
        String mobileNumber,
        String ipAddress
    ) {

        Instant now = Instant.now();

        removeExpiredRecords(accountAttempts, now);
        removeExpiredRecords(ipAttempts, now);


        // Check IP Address Limit

        AttemptRecord ipRecord = ipAttempts.get(ipAddress);

        if (ipRecord == null) {

            if (ipAttempts.size() >= MAX_TRACKED_KEYS) {

                return new LoginDecision(
                    false,
                    window.toSeconds()
                );
            }

            ipRecord = new AttemptRecord(now.plus(window));

            ipAttempts.put(ipAddress, ipRecord);
        }

        if (ipRecord.attempts >= maxIpAttempts) {

            return new LoginDecision(
                false,
                retryAfter(ipRecord, now)
            );
        }


        // Count Every Login Request From This IP

        ipRecord.attempts++;


        // Check Mobile Number Limit

        AttemptRecord accountRecord =
            accountAttempts.get(mobileNumber);

        if (accountRecord == null) {

            if (accountAttempts.size() >= MAX_TRACKED_KEYS) {

                return new LoginDecision(
                    false,
                    window.toSeconds()
                );
            }

            accountRecord =
                new AttemptRecord(now.plus(window));

            accountAttempts.put(
                mobileNumber,
                accountRecord
            );
        }

        if (accountRecord.attempts >= maxAccountAttempts) {

            return new LoginDecision(
                false,
                retryAfter(accountRecord, now)
            );
        }


        // Reserve Attempt Before Authentication

        accountRecord.attempts++;

        return new LoginDecision(true, 0);
    }


    // Reset Account Counter After Successful Login

    public synchronized void loginSucceeded(
        String mobileNumber
    ) {

        accountAttempts.remove(mobileNumber);
    }


    // Calculate Remaining Waiting Time

    private long retryAfter(
        AttemptRecord record,
        Instant now
    ) {

        long milliseconds = Duration.between(
            now,
            record.expiresAt
        ).toMillis();

        return Math.max(
            1,
            (milliseconds + 999) / 1000
        );
    }


    // Remove Expired Records

    private void removeExpiredRecords(
        Map<String, AttemptRecord> records,
        Instant now
    ) {

        records.entrySet().removeIf(
            entry -> !entry.getValue()
                .expiresAt.isAfter(now)
        );
    }
}
