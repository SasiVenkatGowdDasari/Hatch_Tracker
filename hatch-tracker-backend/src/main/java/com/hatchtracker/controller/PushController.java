package com.hatchtracker.controller;
import com.hatchtracker.entity.PushDevice;
import com.hatchtracker.repository.*;
import com.hatchtracker.security.AdminPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import nl.martijndwars.webpush.*;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import java.security.*;
import java.nio.charset.StandardCharsets;
import java.net.URI;
import java.util.*;
import java.time.*;
import com.hatchtracker.service.ReminderSchedule;
import org.springframework.jdbc.core.JdbcTemplate;
@RestController @RequestMapping("/api/push")
public class PushController {
 private final PushDeviceRepository devices;
 private final AdminUserRepository admins;
 private final JdbcTemplate db;
 private final com.hatchtracker.service.AccountReminderSettings settings;
 @Value("${HATCH_VAPID_PUBLIC:}") String pub;
 @Value("${HATCH_VAPID_PRIVATE:}") String priv;
 @Value("${HATCH_VAPID_SUBJECT:}") String subject;
 public PushController(PushDeviceRepository devices,AdminUserRepository admins,JdbcTemplate db,com.hatchtracker.service.AccountReminderSettings settings){this.settings=settings;this.devices=devices;this.admins=admins;this.db=db;}
 public static String hash(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
 private boolean configured(){return !pub.isBlank()&&!priv.isBlank()&&!subject.isBlank();}
 @GetMapping("/key") public ResponseEntity<?> key(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("configured",configured(),"publicKey",pub));}
 public record Input(String endpoint,String p256dh,String auth,boolean candling,boolean hatching,boolean delivery,boolean overdue,String deviceName,String reminderTime,Boolean notificationsEnabled){}
 public record Endpoint(String endpoint){}
 private String validate(String endpoint){try{URI u=URI.create(endpoint);String host=u.getHost();if(endpoint.length()>2048||!"https".equals(u.getScheme())||u.getUserInfo()!=null||u.getFragment()!=null||u.getPort()!=-1||host==null||!(host.equals("fcm.googleapis.com")||host.equals("updates.push.services.mozilla.com")||host.equals("web.push.apple.com")))throw new Exception();return hash(endpoint);}catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unsupported push endpoint");}}
 private void keyBytes(String key,int size){try{if(Base64.getUrlDecoder().decode(key).length!=size)throw new Exception();}catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid subscription key");}}
 private PushDevice owned(String endpoint,AdminPrincipal p,HttpServletRequest req){return devices.findById(validate(endpoint)).filter(d->d.adminId.equals(p.getAdminId())&&d.securityVersion==p.getSecurityVersion()&&d.sessionHash.equals(hash(req.getSession().getId()))).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Register this device first"));}
 @PostMapping("/subscribe") public Map<String,Object> subscribe(@RequestBody Input in,@AuthenticationPrincipal AdminPrincipal p,HttpServletRequest req){if(!configured())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Push keys not configured");String id=validate(in.endpoint());keyBytes(in.p256dh(),65);keyBytes(in.auth(),16);PushDevice d=devices.findById(id).orElseGet(PushDevice::new); if(d.adminId!=null&&!d.adminId.equals(p.getAdminId()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Device already registered");
 d.id=id;d.adminId=p.getAdminId();d.securityVersion=p.getSecurityVersion();d.sessionHash=hash(req.getSession().getId());d.endpoint=in.endpoint();d.p256dh=in.p256dh();d.auth=in.auth();d.deviceName="Connected browser";settings.apply(d);devices.save(d);return view(d);}
 @GetMapping("/preferences") public ResponseEntity<?> preferences(@AuthenticationPrincipal AdminPrincipal p){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(settings.get(p.getAdminId()));}
 @PutMapping("/preferences") public ResponseEntity<?> preferences(@AuthenticationPrincipal AdminPrincipal p,@RequestBody com.hatchtracker.service.AccountReminderSettings.Preferences input){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(settings.save(p.getAdminId(),input));}
 @PostMapping("/status") public Map<String,Object> status(@RequestBody Endpoint in,@AuthenticationPrincipal AdminPrincipal p,HttpServletRequest req){try{PushDevice d=owned(in.endpoint(),p,req);return view(d);}catch(ResponseStatusException e){if(e.getStatusCode().value()==404)return Map.of("registered",false);throw e;}}
 private Map<String,Object> view(PushDevice d){
 settings.apply(d);
  Map<String,Object> out=new HashMap<>(Map.of("registered",true,"candling",d.candling,"hatching",d.hatching,"delivery",d.delivery,"overdue",d.overdue,"deviceName",d.deviceName==null?"My device":d.deviceName,"reminderTime",d.reminderTime==null?"08:00":d.reminderTime,"notificationsEnabled",!Boolean.FALSE.equals(d.notificationsEnabled)));
  var now=LocalDateTime.now(ReminderSchedule.IST); var occurrence=ReminderSchedule.occurrence(now,d.reminderTime);
  String key=hash(d.id+":"+occurrence); String legacy=d.id+":"+now.toLocalDate();
  var history=db.queryForList("SELECT state,updated_at FROM notification_history WHERE device_id=? ORDER BY updated_at DESC LIMIT 1",d.id);
  if(!history.isEmpty()){out.put("lastState",history.getFirst().get("state"));out.put("lastProcessedAt",history.getFirst().get("updated_at").toString());}
  var rows=db.queryForList("SELECT state FROM notification_history WHERE id=? OR id=?",key,d.scheduleEffectiveAt==null?legacy:key);
  if(!Boolean.FALSE.equals(d.notificationsEnabled)){
   var next=occurrence;
   if(d.scheduleEffectiveAt!=null&&next.isBefore(d.scheduleEffectiveAt))next=d.scheduleEffectiveAt;
   else if(!rows.isEmpty())next=occurrence.plusDays(1);
   out.put("nextScheduledAt",next.toString());
  }
  return out;
 }
 @PostMapping("/remove") public Map<String,Object> remove(@RequestBody Endpoint in,@AuthenticationPrincipal AdminPrincipal p,HttpServletRequest req){devices.delete(owned(in.endpoint(),p,req));return Map.of("registered",false);}
 private final java.util.concurrent.ConcurrentHashMap<Long,Long> lastTest=new java.util.concurrent.ConcurrentHashMap<>();
 @PostMapping("/test") public Map<String,Object> test(@RequestBody Endpoint in,@AuthenticationPrincipal AdminPrincipal p,HttpServletRequest req){PushDevice d=owned(in.endpoint(),p,req);settings.apply(d);if(!Boolean.TRUE.equals(d.notificationsEnabled))throw new ResponseStatusException(HttpStatus.CONFLICT,"Enable account reminders first");long now=System.currentTimeMillis();synchronized(lastTest){if(now-lastTest.getOrDefault(p.getAdminId(),0L)<10000)throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Wait ten seconds");lastTest.put(p.getAdminId(),now);}send(d);return Map.of("accepted",true);}
 private void send(PushDevice d){if(!configured())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Push keys not configured");if(admins.findById(d.adminId).filter(a->a.isEnabled()&&a.getSecurityVersion()==d.securityVersion).isEmpty()){devices.delete(d);throw new ResponseStatusException(HttpStatus.GONE,"Subscription revoked");}try{if(Security.getProvider("BC")==null)Security.addProvider(new BouncyCastleProvider());PushService service=new PushService(pub,priv,subject);var response=service.send(new Notification(d.endpoint,d.p256dh,d.auth,"{\"title\":\"Hatch Tracker\",\"body\":\"Server push test successful.\"}".getBytes(StandardCharsets.UTF_8)));int code=response.getStatusLine().getStatusCode();if(code==404||code==410){devices.delete(d);throw new ResponseStatusException(HttpStatus.GONE,"Subscription expired; enable again");}if(code<200||code>=300)throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Push provider rejected request");}catch(ResponseStatusException e){throw e;}catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Push delivery failed");}}
}
