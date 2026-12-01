package com.hatchtracker.service;
import java.time.*;
public final class ReminderSchedule {
 private ReminderSchedule() {}
 public static final ZoneId IST=ZoneId.of("Asia/Kolkata");
 public static LocalDateTime next(LocalDateTime now,String time){
  var candidate=now.toLocalDate().atTime(LocalTime.parse(time));
  return candidate.isAfter(now)?candidate:candidate.plusDays(1);
 }
 // DATETIME values represent business wall-clock time in IST, not instants.
 public static boolean aligned(LocalDateTime effective,String time){
  return effective!=null && effective.toLocalTime().equals(LocalTime.parse(time));
 }
 // Old mismatched effective dates are rounded forward to a valid occurrence.
 // Never move an effective boundary backwards or invent a different daily time.
 public static LocalDateTime effectiveBoundary(LocalDateTime effective,String time){
  if(effective==null)return null;
  var candidate=occurrence(effective,time);
  return candidate.isBefore(effective)?candidate.plusDays(1):candidate;
 }
 public static LocalDateTime effectiveForSave(LocalDateTime now,String previousTime,boolean previouslyEnabled,LocalDateTime previousEffective,String time,boolean enabled){
  return !previousTime.equals(time)||(!previouslyEnabled&&enabled)||!aligned(previousEffective,time)?next(now,time):previousEffective;
 }
 public static LocalDateTime nextScheduled(LocalDateTime now,String time,LocalDateTime effective){
  var next=next(now,time);
  var boundary=effectiveBoundary(effective,time);
  return boundary!=null && next.isBefore(boundary)?boundary:next;
 }
 public static LocalDateTime occurrence(LocalDateTime now,String time){return now.toLocalDate().atTime(LocalTime.parse(time==null?"08:00":time));}
}
