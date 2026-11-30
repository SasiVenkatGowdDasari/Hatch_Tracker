package com.hatchtracker.service;
import java.time.*;
public final class ReminderSchedule {
 private ReminderSchedule() {}
 public static final ZoneId IST=ZoneId.of("Asia/Kolkata");
 public static LocalDateTime next(LocalDateTime now,String time){
  var candidate=now.toLocalDate().atTime(LocalTime.parse(time));
  return candidate.isAfter(now)?candidate:candidate.plusDays(1);
 }
 public static LocalDateTime occurrence(LocalDateTime now,String time){return now.toLocalDate().atTime(LocalTime.parse(time==null?"08:00":time));}
}
