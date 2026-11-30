package com.hatchtracker.service;
import com.hatchtracker.entity.PushDevice;
import com.hatchtracker.repository.*;
import java.time.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.security.Security;
import nl.martijndwars.webpush.*;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component @EnableScheduling
public class DeviceReminderScheduler {
 private static final ZoneId IST=ZoneId.of("Asia/Kolkata");
 private static final Logger log=LoggerFactory.getLogger(DeviceReminderScheduler.class);
 private final PushDeviceRepository devices;
 private final AdminUserRepository admins;
 private final BusinessService business;
 private final JdbcTemplate db;
 private final AccountReminderSettings settings;
 @Value("${HATCH_VAPID_PUBLIC:}") String pub;
 @Value("${HATCH_VAPID_PRIVATE:}") String priv;
 @Value("${HATCH_VAPID_SUBJECT:}") String subject;
 public DeviceReminderScheduler(PushDeviceRepository devices,AdminUserRepository admins,BusinessService business,JdbcTemplate db,AccountReminderSettings settings){this.settings=settings;this.devices=devices;this.admins=admins;this.business=business;this.db=db;}
 @Scheduled(fixedDelay=60000,initialDelay=15000)
 public void tick(){
  if(pub.isBlank()||priv.isBlank()||subject.isBlank())return;
  for(var device:devices.findAll())try{evaluate(device.id);}catch(Exception e){log.warn("Reminder evaluation failed: {}",e.getClass().getSimpleName());}
 }
 private boolean due(PushDevice d,ZonedDateTime now){var occurrence=ReminderSchedule.occurrence(now.toLocalDateTime(),d.reminderTime);return !Boolean.FALSE.equals(d.notificationsEnabled)&&!now.toLocalDateTime().isBefore(occurrence)&&(d.scheduleEffectiveAt==null||!occurrence.isBefore(d.scheduleEffectiveAt));}
 private boolean valid(PushDevice d){return admins.findById(d.adminId).filter(a->a.isEnabled()&&a.getSecurityVersion()==d.securityVersion).isPresent();}
 private void evaluate(String deviceId) throws Exception {
  var d=devices.findById(deviceId).orElse(null); var now=ZonedDateTime.now(IST);
  if(d==null||!valid(d))return;
  settings.apply(d);if(!due(d,now))return;
  var occurrence=ReminderSchedule.occurrence(now.toLocalDateTime(),d.reminderTime);
  String legacy=deviceId+":"+now.toLocalDate();
  if(d.scheduleEffectiveAt==null && Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM notification_history WHERE id=?)",Boolean.class,legacy)))return;
  String id=com.hatchtracker.controller.PushController.hash(deviceId+":"+occurrence);
  // Atomic persistent claim: only one process may send a scheduled occurrence.
  db.update("INSERT IGNORE INTO notification_history (id,device_id,reminder_date,state,attempts,updated_at) VALUES (?,?,?,'READY',0,?)",id,deviceId,now.toLocalDate(),now.toLocalDateTime());
  int claimed=db.update("UPDATE notification_history SET state='SENDING',attempts=attempts+1,updated_at=? WHERE id=? AND attempts<3 AND (state='READY' OR (state='RETRY' AND updated_at<=?))",now.toLocalDateTime(),id,now.minusMinutes(5).toLocalDateTime());
  if(claimed==0)return;
  // No transaction spans the external network call. Each dashboard invocation reads current committed data.
  try {
   d=devices.findById(deviceId).orElse(null); now=ZonedDateTime.now(IST);
   if(d==null||!valid(d)){finish(id,"SKIPPED");return;}
   settings.apply(d);
   if(!due(d,now)||!occurrence.equals(ReminderSchedule.occurrence(now.toLocalDateTime(),d.reminderTime))){finish(id,"SKIPPED");return;}
   final PushDevice current=d;
   var reminders=business.dashboard().reminders().stream().filter(r->eligible(current,r)).toList();
   if(reminders.isEmpty()){finish(id,"SKIPPED");return;}
   long candle=reminders.stream().filter(r->r.action().equals("CANDLE")).count();
   long hatch=reminders.stream().filter(r->r.action().equals("HATCH")).count();
   long delivery=reminders.size()-candle-hatch;
   String body="Pending batches: "+candle+" candling, "+hatch+" hatching, "+delivery+" delivery/clearance. Open dashboard for current details.";
   if(Security.getProvider("BC")==null)Security.addProvider(new BouncyCastleProvider());
   var service=new PushService(pub,priv,subject);
   var response=service.send(new Notification(d.endpoint,d.p256dh,d.auth,("{\"title\":\"Hatch Tracker reminders\",\"body\":\""+body+"\"}").getBytes(StandardCharsets.UTF_8)));
   int code=response.getStatusLine().getStatusCode();
   if(code>=200&&code<300)finish(id,"ACCEPTED");
   else if(code==404||code==410){devices.deleteById(deviceId);finish(id,"EXPIRED");}
   else if(code==429||code==503){finish(id,"RETRY");}
   else finish(id,"REJECTED");
  }catch(Exception e){finish(id,"UNKNOWN");log.warn("Reminder outcome uncertain: {}",e.getClass().getSimpleName());}
 }
 static boolean eligible(PushDevice d,BusinessService.Reminder r){
  if("OVERDUE".equals(r.timing())&&!d.overdue)return false;
  return switch(r.action()){case "CANDLE"->d.candling;case "HATCH"->d.hatching;case "CLEAR","DELIVER"->d.delivery;default->false;};
 }
 private void finish(String id,String state){db.update("UPDATE notification_history SET state=CASE WHEN ?='RETRY' AND attempts>=3 THEN 'REJECTED' ELSE ? END,updated_at=? WHERE id=?",state,state,LocalDateTime.now(IST),id);}
}
