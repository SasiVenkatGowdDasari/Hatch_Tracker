package com.hatchtracker.service;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ReminderScheduleRegressionTest {
    private static LocalDateTime at(String s){return LocalDateTime.parse(s);}
    @Test void morningAfterTimePassed(){
        assertEquals(at("2026-12-02T08:00"),ReminderSchedule.nextScheduled(at("2026-12-01T17:30"),"08:00",null));
    }
    @Test void eveningSameDay(){
        assertEquals(at("2026-12-01T21:00"),ReminderSchedule.nextScheduled(at("2026-12-01T17:30"),"21:00",null));
    }
    @Test void mismatchedEffectiveAtNeverLeaksIntoDisplay(){
        var corrupt=at("2026-12-01T15:30");
        assertFalse(ReminderSchedule.aligned(corrupt,"08:00"));
        assertEquals(at("2026-12-02T08:00"),ReminderSchedule.effectiveBoundary(corrupt,"08:00"));
        assertEquals(at("2026-12-02T08:00"),ReminderSchedule.nextScheduled(at("2026-12-01T17:30"),"08:00",corrupt));
    }
    @Test void alignedFutureBoundaryIsPreserved(){
        var future=at("2026-12-03T08:00");
        assertTrue(ReminderSchedule.aligned(future,"08:00"));
        assertEquals(future,ReminderSchedule.nextScheduled(at("2026-12-01T17:30"),"08:00",future));
    }
    @Test void earlyCorruptBoundaryRoundsForwardSameDay(){
        assertEquals(at("2026-12-01T08:00"),ReminderSchedule.effectiveBoundary(at("2026-12-01T02:30"),"08:00"));
    }
    @Test void resavingSameTimeRepairsCorruptBoundary(){
        assertEquals(at("2026-12-02T08:00"),ReminderSchedule.effectiveForSave(at("2026-12-01T17:30"),"08:00",true,at("2026-12-01T15:30"),"08:00",true));
    }
    @Test void resavingAlignedPreferenceDoesNotResetOccurrence(){
        var previous=at("2026-12-01T08:00");
        assertEquals(previous,ReminderSchedule.effectiveForSave(at("2026-12-01T17:30"),"08:00",true,previous,"08:00",true));
    }
    @Test void refreshDoesNotChangeDailyTime(){
        var boundary=at("2026-12-02T08:00");
        for(int hour=17;hour<=23;hour++)assertEquals(boundary,ReminderSchedule.nextScheduled(at("2026-12-01T17:30").withHour(hour),"08:00",boundary));
        assertEquals(boundary,ReminderSchedule.nextScheduled(at("2026-12-02T07:00"),"08:00",boundary));
        assertEquals(at("2026-12-03T08:00"),ReminderSchedule.nextScheduled(at("2026-12-02T08:30"),"08:00",boundary));
    }
}
