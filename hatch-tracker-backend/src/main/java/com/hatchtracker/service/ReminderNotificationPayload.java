package com.hatchtracker.service;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Presentation only: does not alter reminder eligibility, delivery or scheduling. */
public final class ReminderNotificationPayload {
    static final int MAX_BYTES = 3000;
    private ReminderNotificationPayload() {}

    private static final class Group {
        final String kind;
        final List<BusinessService.Reminder> all = new ArrayList<>();
        final List<BusinessService.Reminder> shown = new ArrayList<>();
        Group(String kind) { this.kind = kind; }
    }

    public static byte[] test() {
        return ("{\"kind\":\"test\",\"title\":" + quote("Notifications connected | నోటిఫికేషన్లు సిద్ధం")
                + ",\"body\":" + quote("HatchTrack is ready to send incubation reminders.\nగుడ్ల పొదిగింపు రిమైండర్లు అందుకోవడానికి సిద్ధంగా ఉంది.")
                + "}").getBytes(StandardCharsets.UTF_8);
    }

    public static byte[] reminders(List<BusinessService.Reminder> reminders) {
        var groups = List.of(new Group("CANDLE"), new Group("HATCH"), new Group("DELIVERY"), new Group("PLACE_DOWN"));
        for (var reminder : reminders) {
            switch (reminder.action()) {
                case "CANDLE" -> groups.get(0).all.add(reminder);
                case "HATCH" -> groups.get(1).all.add(reminder);
                case "PLACE_DOWN" -> groups.get(3).all.add(reminder);
                case "CLEAR", "DELIVER" -> groups.get(2).all.add(reminder);
                default -> { /* Scheduler already excludes unsupported actions. */ }
            }
        }
        // Allocate space fairly across categories, preserving the scheduler's order.
        // Keep one bounded push per occurrence, with explicit omitted counts in the UI.
        for (int index = 0; ; index++) {
            boolean added = false;
            for (var group : groups) {
                if (index >= group.all.size()) continue;
                group.shown.add(group.all.get(index));
                if (render(groups).length > MAX_BYTES) {
                    group.shown.removeLast();
                } else {
                    added = true;
                }
            }
            if (!added) break;
        }
        return render(groups);
    }

    private static byte[] render(List<Group> groups) {
        int total = groups.stream().mapToInt(g -> g.all.size()).sum();
        String title = "HatchTrack reminders | రిమైండర్లు";
        String body = total + " pending/upcoming tasks | " + total + " పనులు\nOpen dashboard for details. / వివరాలకు డ్యాష్‌బోర్డ్ తెరవండి.";
        var out = new StringBuilder("{\"title\":").append(quote(title))
                .append(",\"body\":").append(quote(body)).append(",\"groups\":[");
        boolean firstGroup = true;
        for (var g : groups) {
            if (g.all.isEmpty()) continue;
            if (!firstGroup) out.append(',');
            firstGroup = false;
            long overdue = g.all.stream().filter(r -> "OVERDUE".equals(r.timing())).count();
            out.append("{\"kind\":").append(quote(g.kind)).append(",\"count\":").append(g.all.size())
                    .append(",\"overdue\":").append(overdue).append(",\"rows\":[");
            boolean firstRow = true;
            for (var r : g.shown) {
                if (!firstRow) out.append(',');
                firstRow = false;
                // Intentionally exclude customer names, villages, phones and other private fields.
                out.append('[').append(quote(r.batchCode())).append(',')
                        .append(quote(r.dueDate().toString())).append(',').append(r.count()).append(',')
                        .append(quote(r.timing())).append(',').append(quote(r.action())).append(']');
            }
            out.append("]}");
        }
        return out.append("]}").toString().getBytes(StandardCharsets.UTF_8);
    }

    // Encode only JSON strings; numerical fields are Java integers/longs.
    private static String quote(String value) {
        var out = new StringBuilder("\"");
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c == '"' || c == '\\') out.append('\\').append(c);
            else if (c < 0x20 || Character.isSurrogate(c)) out.append(String.format("\\u%04x", (int)c));
            else out.append(c);
        }
        return out.append('"').toString();
    }
}

