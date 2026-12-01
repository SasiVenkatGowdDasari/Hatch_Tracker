package com.hatchtracker.service;
import java.time.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@Service
public class AccountReminderSettings {
 private final JdbcTemplate db;
 public AccountReminderSettings(JdbcTemplate db){this.db=db;}
 public record Preferences(boolean notificationsEnabled,String reminderTime,boolean candling,boolean hatching,boolean delivery,boolean overdue){}
 public record Settings(Preferences preferences,LocalDateTime effectiveAt){
  public String getNextScheduledAt(){if(!preferences.notificationsEnabled())return null;return ReminderSchedule.nextScheduled(LocalDateTime.now(ReminderSchedule.IST),preferences.reminderTime(),effectiveAt).toString();}
 }
 public Settings get(Long id){
  var rows=db.query("SELECT * FROM admin_notification_settings WHERE admin_id=?",(r,n)->new Settings(new Preferences(r.getBoolean("enabled"),r.getString("reminder_time"),r.getBoolean("candling"),r.getBoolean("hatching"),r.getBoolean("delivery"),r.getBoolean("overdue")),r.getObject("effective_at",LocalDateTime.class)),id);
  return rows.isEmpty()?new Settings(new Preferences(false,"08:00",true,true,true,true),LocalDateTime.of(2000,1,1,0,0)):rows.getFirst();
 }
 public Settings save(Long id,Preferences p){
  if(p==null||p.reminderTime()==null||!p.reminderTime().matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid reminder time");
  var old=get(id); var effective=ReminderSchedule.effectiveForSave(LocalDateTime.now(ReminderSchedule.IST),old.preferences().reminderTime(),old.preferences().notificationsEnabled(),old.effectiveAt(),p.reminderTime(),p.notificationsEnabled());
  db.update("INSERT INTO admin_notification_settings (admin_id,enabled,reminder_time,candling,hatching,delivery,overdue,effective_at) VALUES (?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE enabled=VALUES(enabled),reminder_time=VALUES(reminder_time),candling=VALUES(candling),hatching=VALUES(hatching),delivery=VALUES(delivery),overdue=VALUES(overdue),effective_at=VALUES(effective_at)",id,p.notificationsEnabled(),p.reminderTime(),p.candling(),p.hatching(),p.delivery(),p.overdue(),effective.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));
  return get(id);
 }
 public Settings apply(com.hatchtracker.entity.PushDevice d){var s=get(d.adminId);var p=s.preferences();d.notificationsEnabled=p.notificationsEnabled();d.reminderTime=p.reminderTime();d.scheduleEffectiveAt=ReminderSchedule.effectiveBoundary(s.effectiveAt(),p.reminderTime());d.candling=p.candling();d.hatching=p.hatching();d.delivery=p.delivery();d.overdue=p.overdue();return s;}
}
