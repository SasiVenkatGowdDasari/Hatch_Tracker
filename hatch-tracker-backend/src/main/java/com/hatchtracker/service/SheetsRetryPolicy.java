package com.hatchtracker.service;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.ArrayDeque;

/** Per-worker conservative event budget. Each event uses at most four Sheets reads and two writes. */
final class SheetsRetryPolicy {
    private final ArrayDeque<Instant> starts = new ArrayDeque<>();
    private Instant blockedUntil = Instant.EPOCH;
    boolean canStart(Instant now) {
        while (!starts.isEmpty() && !starts.peekFirst().plusSeconds(60).isAfter(now)) starts.removeFirst();
        return !now.isBefore(blockedUntil) && starts.size() < 8;
    }
    void recordStart(Instant now) { starts.addLast(now); }
    void blockUntil(Instant time) { if (time.isAfter(blockedUntil)) blockedUntil = time; }
    static long retrySeconds(int attempts, boolean rateLimited, String retryAfter, Instant now, int jitter) {
        long backoff = Math.min(3600, 60L * (1L << Math.max(0, Math.min(attempts, 5))));
        if (!rateLimited) return backoff;
        long server = 0;
        if (retryAfter != null) {
            try { server = Math.max(0, Long.parseLong(retryAfter.trim())); }
            catch (RuntimeException ignored) {
                try { server = Math.max(0, Duration.between(now, ZonedDateTime.parse(retryAfter.trim(), DateTimeFormatter.RFC_1123_DATE_TIME).toInstant()).toSeconds() + 1); }
                catch (RuntimeException invalid) { server = 0; }
            }
        }
        // Clamp pathological response values to avoid timestamp overflow.
        return Math.max(Math.max(120, backoff), Math.min(server, 86400)) + Math.max(0, Math.min(30, jitter));
    }
}
