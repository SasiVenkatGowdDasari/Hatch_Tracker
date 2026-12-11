package com.hatchtracker.service;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class SheetsRetryPolicyTest {
    private final Instant now = Instant.parse("2026-12-11T12:00:00Z");
    @Test void manualAndScheduledCallsShareBudget() {
        var policy = new SheetsRetryPolicy();
        for (int i=0;i<8;i++) { assertTrue(policy.canStart(now)); policy.recordStart(now); }
        assertFalse(policy.canStart(now.plusSeconds(59)));
        assertTrue(policy.canStart(now.plusSeconds(60)));
    }
    @Test void rateLimitBlocksFurtherEvents() {
        var policy = new SheetsRetryPolicy();
        policy.blockUntil(now.plusSeconds(180));
        assertFalse(policy.canStart(now.plusSeconds(179)));
        assertTrue(policy.canStart(now.plusSeconds(180)));
    }
    @Test void honorsRetryAfterAndAddsJitter() {
        assertEquals(305, SheetsRetryPolicy.retrySeconds(1,true,"300",now,5));
        assertEquals(120, SheetsRetryPolicy.retrySeconds(1,true,null,now,0));
        assertEquals(120, SheetsRetryPolicy.retrySeconds(1,false,null,now,20));
        assertEquals(181, SheetsRetryPolicy.retrySeconds(1,true,"Fri, 11 Dec 2026 12:03:00 GMT",now,0));
    }
}
