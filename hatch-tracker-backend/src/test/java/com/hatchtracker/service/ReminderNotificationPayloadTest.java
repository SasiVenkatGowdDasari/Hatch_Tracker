package com.hatchtracker.service;

import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import static org.junit.jupiter.api.Assertions.*;

class ReminderNotificationPayloadTest {
    private static BusinessService.Reminder row(long id, String code, String action, String timing, int count) {
        return new BusinessService.Reminder(id, code,
                new BusinessService.CustomerView(1L, "Private customer", "Private village", "9999999999", "Private", "Customer"),
                action, LocalDate.of(2026, 12, 1), count, timing);
    }
    private static String text(byte[] bytes) { return new String(bytes, StandardCharsets.UTF_8); }

    @Test void groupsSeparateAndPreserveFullDetailsWithoutCustomerData() {
        String json = text(ReminderNotificationPayload.reminders(List.of(
                row(1,"HT-01","CANDLE","TODAY",120), row(2,"HT-02","HATCH","OVERDUE",80),
                row(3,"HT-03","CLEAR","TODAY",45), row(4,"HT-04","DELIVER","UPCOMING",35))));
        assertTrue(json.contains("\"kind\":\"CANDLE\",\"count\":1,\"overdue\":0"));
        assertTrue(json.contains("\"kind\":\"HATCH\",\"count\":1,\"overdue\":1"));
        assertTrue(json.contains("\"kind\":\"DELIVERY\",\"count\":2"));
        assertTrue(json.contains("[\"HT-01\",\"2026-12-01\",120,\"TODAY\",\"CANDLE\"]"));
        assertTrue(json.contains("\"CLEAR\""));
        assertTrue(json.contains("\"DELIVER\""));
        assertFalse(json.contains("Private"));
        assertFalse(json.contains("9999999999"));
    }
    @Test void includesSeparateDay19Group() {
        String json = text(ReminderNotificationPayload.reminders(List.of(row(1,"DAY19","PLACE_DOWN","TODAY",15))));
        assertTrue(json.contains("\"kind\":\"PLACE_DOWN\",\"count\":1"));
        assertTrue(json.contains("[\"DAY19\",\"2026-12-01\",15,\"TODAY\",\"PLACE_DOWN\"]"));
    }
    @Test void emptyCategoriesAreOmitted() {
        String json = text(ReminderNotificationPayload.reminders(List.of(row(1,"A","HATCH","TODAY",5))));
        assertFalse(json.contains("\"kind\":\"CANDLE\""));
        assertFalse(json.contains("\"kind\":\"DELIVERY\""));
    }
    @Test void boundedPayloadRetainsAllCategoryTotals() {
        var rows = IntStream.range(0,2000).mapToObj(i -> row(i,"BATCH-"+i,
                i%3==0?"CANDLE":i%3==1?"HATCH":"DELIVER","OVERDUE",1)).toList();
        byte[] bytes = ReminderNotificationPayload.reminders(rows);
        assertTrue(bytes.length <= ReminderNotificationPayload.MAX_BYTES);
        String json = text(bytes);
        assertTrue(json.contains("\"kind\":\"CANDLE\",\"count\":667,\"overdue\":667"));
        assertTrue(json.contains("\"kind\":\"HATCH\",\"count\":667,\"overdue\":667"));
        assertTrue(json.contains("\"kind\":\"DELIVERY\",\"count\":666,\"overdue\":666"));
        assertTrue(json.contains("BATCH-0")); assertTrue(json.contains("BATCH-1")); assertTrue(json.contains("BATCH-2"));
    }
    @Test void escapesJsonSpecialCharacters() {
        String json = text(ReminderNotificationPayload.reminders(List.of(row(1,"A\"\\\n","CANDLE","TODAY",1))));
        assertTrue(json.contains("A\\\"\\\\\\u000a"));
    }
    @Test void bilingualTestPayload() {
        String json = text(ReminderNotificationPayload.test());
        assertTrue(json.contains("\"kind\":\"test\""));
        assertTrue(json.contains("Notifications connected"));
        assertTrue(json.contains("నోటిఫికేషన్లు"));
    }
}

