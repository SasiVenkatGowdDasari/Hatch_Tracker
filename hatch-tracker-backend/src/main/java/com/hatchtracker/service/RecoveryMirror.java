package com.hatchtracker.service;

import com.hatchtracker.service.BusinessService.BatchView;
import com.hatchtracker.service.BusinessService.CustomerView;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.PKCS8EncodedKeySpec;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

/** One-way, transactional outbox. Never rebuild or clear the remote workbook from a database scan. */
@Component
public class RecoveryMirror {
    private final JdbcTemplate db;
    private final JsonMapper json=JsonMapper.builder().build();
    private final RestClient http;
    @Value("${HT_SHEETS_ENABLED:false}") private boolean enabled;
    @Value("${HT_SHEETS_ID:}") private String sheetId;
    @Value("${HT_SHEETS_SERVICE_ACCOUNT_JSON:}") private String credential;
    private String token="";
    private Instant tokenExpiry=Instant.EPOCH;
    // Shared by manual and scheduled drains; drain() is synchronized.
    private final SheetsRetryPolicy sheetsRetryPolicy = new SheetsRetryPolicy();
    public RecoveryMirror(JdbcTemplate db){this.db=db;var f=new org.springframework.http.client.SimpleClientHttpRequestFactory();f.setConnectTimeout(5000);f.setReadTimeout(10000);http=RestClient.builder().requestFactory(f).build();}
    public boolean enabled(){return enabled;}
    private static String now(){return ZonedDateTime.now(ZoneId.of("Asia/Kolkata")).toString();}
    private static Object v(Object x){return x==null?"":x instanceof Number?x:x.toString();}
    private static List<Object> row(Object... xs){return Arrays.stream(xs).map(RecoveryMirror::v).toList();}
    private void queue(String type,long id,String event,List<Object> values){
        if(!enabled)return;
        var stamp=Timestamp.from(Instant.now());
        db.update("INSERT INTO backup_sync_outbox(event_id,aggregate_type,aggregate_id,event_type,payload,status,created_at,next_attempt_at) VALUES(?,?,?,?,?,'PENDING',?,?)",UUID.randomUUID().toString(),type,id,event,json.writeValueAsString(values),stamp,stamp);
    }
    public void customer(CustomerView c,String event){if(!enabled)return;queue("CUSTOMER",c.id(),event,row(c.id().toString(),c.firstName(),c.lastName(),c.phoneNumber(),c.alternativePhoneNumber(),c.village(),event,now()));}
    public void batch(BatchView b,String event){
        if(!enabled)return;
        var c=b.customer(); var gross=b.pricePerEgg()==null?null:b.pricePerEgg().multiply(BigDecimal.valueOf(b.totalEggs()));
        var waived=gross==null||b.totalAmount()==null?BigDecimal.ZERO:gross.subtract(b.totalAmount());
        queue("BATCH",b.id(),event,row(b.id().toString(),c.id().toString(),b.batchCode(),c.firstName(),c.lastName(),c.phoneNumber(),c.alternativePhoneNumber(),c.village(),b.status(),b.receivedDate(),b.incubationStartDate(),b.totalEggs(),b.occupiedEggs(),b.scheduledCandlingDate(),b.candlingDate(),b.veinedEggs(),b.veinedEggs()==null?null:b.totalEggs()-b.veinedEggs(),b.scheduledHatchingDate(),b.hatchingDate(),b.hatchedChicks(),b.hatchRate(),b.clearedAt(),b.deliveryDate(),b.deliveredChicks(),b.pricePerEgg(),gross,waived,b.totalAmount(),b.receivedAmount(),b.remainingAmount(),b.paymentStatus(),b.paidDate(),"",now(),b.eggsPlacedDownDate()));
        // Full effective receipt ledger retained per event, including date and refund sign.
        queue("PAYMENT",b.id(),"LEDGER",row("",b.id(),c.id(),"LEDGER","",b.receivedAmount(),b.paymentStatus(),"","",now(),json.writeValueAsString(b.receipts().stream().map(r->Map.of("date",r.getDate().toString(),"amount",r.getAmount(),"type",r.getEntryType())).toList())));
    }
    public void payment(long batch,long customer,String event,String why,long actor,Map<String,Object> before,Map<String,Object> after){
        if(!enabled)return;queue("PAYMENT",batch,event,row("",batch,customer,event,"",after.get("collected"),after.get("status"),why,actor,now(),json.writeValueAsString(before),json.writeValueAsString(after)));
    }
    public void hatchCorrection(long batch,long actor,String reason,int old,int corrected,Timestamp time){
        if(!enabled)return;queue("HATCH_AUDIT",batch,"HATCH_COUNT",row(batch,actor,reason,old,corrected,time.toString()));
    }
    // Finance events are stored in the existing atomic recovery journal. No new remote tab is required.
    private Map<String,Object> financeSnapshot(Map<String,Object> input){
        Map<String,Object> out=new LinkedHashMap<>();input.forEach((k,x)->out.put(k,x==null?null:x instanceof Number?x:x.toString()));return out;
    }
    public void financeOpening(Map<String,Object> opening){
        if(!enabled)return;queue("FINANCE",1,"OPENING",row("OPENING",1,json.writeValueAsString(financeSnapshot(opening)),"",now()));
    }
    public void financeExpenseRequest(Map<String,Object> request,String event){
        if(!enabled)return;long id=((Number)request.get("request_id")).longValue();queue("FINANCE",id,event,row(event,id,json.writeValueAsString(financeSnapshot(request)),"",now()));
    }
    public void financeEntry(Map<String,Object> entry,String event,Map<String,Object> audit){
        if(!enabled)return;long id=((Number)entry.get("entry_id")).longValue();queue("FINANCE",id,event,row(event,id,json.writeValueAsString(financeSnapshot(entry)),audit==null?"":json.writeValueAsString(financeSnapshot(audit)),now()));
    }
    public Map<String,Object> status(){
        if(!enabled)return Map.of("enabled",false,"pending",0,"synced",0);
        Map<String,Object> m=new LinkedHashMap<>();m.put("enabled",true);m.put("configured",sheetId!=null&&!sheetId.isBlank()&&credential!=null&&!credential.isBlank());
        m.put("pending",db.queryForObject("SELECT COUNT(*) FROM backup_sync_outbox WHERE status<>'SYNCED'",Long.class));m.put("synced",db.queryForObject("SELECT COUNT(*) FROM backup_sync_outbox WHERE status='SYNCED'",Long.class));
        m.put("lastSync",db.queryForObject("SELECT MAX(synced_at) FROM backup_sync_outbox",Timestamp.class));
        m.put("lastError",db.queryForList("SELECT last_error FROM backup_sync_outbox WHERE status<>'SYNCED' ORDER BY outbox_id LIMIT 1").stream().findFirst().map(x->Objects.toString(x.get("last_error"),"")).orElse(""));
        m.put("sheetUrl",sheetId.matches("[A-Za-z0-9_-]+")?"https://docs.google.com/spreadsheets/d/"+sheetId+"/edit":"");return m;
    }
    @org.springframework.beans.factory.annotation.Autowired(required=false)
    private org.springframework.scheduling.TaskScheduler taskScheduler;
    private final java.util.concurrent.atomic.AtomicBoolean manualDrainRequested=new java.util.concurrent.atomic.AtomicBoolean();
    /** Request processing of existing events only, not a new full snapshot. */
    public boolean requestDrain(){
        if(!enabled||sheetId.isBlank()||credential.isBlank()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Recovery backup is not configured.");
        if(taskScheduler==null) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,"Backup scheduler is unavailable.");
        Long pending=db.queryForObject("SELECT COUNT(*) FROM backup_sync_outbox WHERE status<>'SYNCED'",Long.class);
        if(pending==null||pending==0)return false;
        if(!manualDrainRequested.compareAndSet(false,true))return true;
        try{
            taskScheduler.schedule(()->{try{drain();}finally{manualDrainRequested.set(false);}},Instant.now());
        }catch(RuntimeException ex){manualDrainRequested.set(false);throw ex;}
        return true;
    }
    @Scheduled(fixedDelayString="${HT_SHEETS_WORKER_DELAY_MS:60000}",initialDelayString="${HT_SHEETS_WORKER_INITIAL_MS:30000}")
    public synchronized void drain(){
        if(!enabled || sheetId.isBlank()||credential.isBlank())return;
        // Only the oldest outstanding event is eligible; retain ordering across retries.
        for(int i=0;i<8;i++){
            if(!sheetsRetryPolicy.canStart(Instant.now()))return;
            var rows=db.queryForList("SELECT outbox_id,event_id,aggregate_type,aggregate_id,event_type,payload,attempt_count FROM backup_sync_outbox WHERE status<>'SYNCED' ORDER BY outbox_id LIMIT 1");
            if(rows.isEmpty())return;var e=rows.get(0);long id=((Number)e.get("outbox_id")).longValue();String lease=UUID.randomUUID().toString();Instant time=Instant.now();
            int claimed=db.update("UPDATE backup_sync_outbox SET status='SENDING',lease_token=?,lease_until=?,attempt_count=attempt_count+1 WHERE outbox_id=? AND next_attempt_at<=? AND (status='PENDING' OR (status='SENDING' AND lease_until<?))",lease,Timestamp.from(time.plusSeconds(600)),id,Timestamp.from(time),Timestamp.from(time));
            if(claimed!=1)return;
            sheetsRetryPolicy.recordStart(Instant.now());
            try{writeEvent(e);db.update("UPDATE backup_sync_outbox SET status='SYNCED',synced_at=?,lease_token=NULL,lease_until=NULL,last_error=NULL WHERE outbox_id=? AND lease_token=?",Timestamp.from(Instant.now()),id,lease);}
            catch(Exception ex){
                boolean rateLimited=ex instanceof org.springframework.web.client.RestClientResponseException response && response.getStatusCode().value()==429;
                String retryAfter=null;
                if(rateLimited && ex instanceof org.springframework.web.client.RestClientResponseException response && response.getResponseHeaders()!=null)
                    retryAfter=response.getResponseHeaders().getFirst("Retry-After");
                if(!rateLimited)tokenExpiry=Instant.EPOCH;
                int attempts=((Number)e.get("attempt_count")).intValue()+1;
                Instant failedAt=Instant.now();
                long delay=SheetsRetryPolicy.retrySeconds(attempts,rateLimited,retryAfter,failedAt,java.util.concurrent.ThreadLocalRandom.current().nextInt(31));
                Instant next=failedAt.plusSeconds(delay);
                if(rateLimited)sheetsRetryPolicy.blockUntil(next);
                db.update("UPDATE backup_sync_outbox SET status='PENDING',next_attempt_at=?,lease_token=NULL,lease_until=NULL,last_error=? WHERE outbox_id=? AND lease_token=?",Timestamp.from(next),rateLimited?"TooManyRequests":ex.getClass().getSimpleName(),id,lease);
                return;
            }
        }
    }
    private String base(){if(!sheetId.matches("[A-Za-z0-9_-]+"))throw new IllegalStateException("Invalid sheet ID");return "https://sheets.googleapis.com/v4/spreadsheets/"+sheetId;}
    private static String enc(String s){return URLEncoder.encode(s,StandardCharsets.UTF_8).replace("+","%20");}
    private static String range(String name,String cells){return "'"+name+"'!"+cells;}
    private Map<?,?> get(String path){return http.get().uri(URI.create(path)).headers(h->h.setBearerAuth(accessToken())).retrieve().body(Map.class);}
    private Map<?,?> post(String path,Object body){return http.post().uri(URI.create(path)).headers(h->h.setBearerAuth(accessToken())).contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);}
    private String accessToken(){
        if(Instant.now().isBefore(tokenExpiry))return token;
        try{
            Map<?,?> account=json.readValue(credential,Map.class);String email=Objects.toString(account.get("client_email"),"");String pem=Objects.toString(account.get("private_key"),"").replace("-----BEGIN PRIVATE KEY-----","").replace("-----END PRIVATE KEY-----","").replaceAll("\\s","");
            var key=KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(pem)));long ts=Instant.now().getEpochSecond();
            var b64=Base64.getUrlEncoder().withoutPadding();String unsigned=b64.encodeToString("{\"alg\":\"RS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8))+"."+b64.encodeToString(json.writeValueAsString(Map.of("iss",email,"scope","https://www.googleapis.com/auth/spreadsheets","aud","https://oauth2.googleapis.com/token","iat",ts,"exp",ts+3600)).getBytes(StandardCharsets.UTF_8));
            var signer=Signature.getInstance("SHA256withRSA");signer.initSign(key);signer.update(unsigned.getBytes(StandardCharsets.UTF_8));String assertion=unsigned+"."+b64.encodeToString(signer.sign());
            var form=new LinkedMultiValueMap<String,String>();form.add("grant_type","urn:ietf:params:oauth:grant-type:jwt-bearer");form.add("assertion",assertion);
            var response=http.post().uri("https://oauth2.googleapis.com/token").contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(Map.class);
            if(response==null||!(response.get("access_token") instanceof String t)||t.isBlank())throw new IllegalStateException("Token unavailable");token=t;tokenExpiry=Instant.now().plusSeconds(Math.min(3300,((Number)response.get("expires_in")).longValue()-60));return token;
        }catch(Exception ex){throw new IllegalStateException("Google Sheets authentication failed");}
    }
    private void ensureGrid(Map<String,Integer> needed){
        var response=get(base()+"?fields=sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)) )".replace(" ",""));
        if(response==null||!(response.get("sheets") instanceof List<?> sheets))throw new IllegalStateException("Workbook metadata unavailable");
        List<Object> changes=new ArrayList<>();Set<String> found=new HashSet<>();
        for(Object item:sheets){var props=(Map<?,?>)((Map<?,?>)item).get("properties");String title=String.valueOf(props.get("title"));if(!needed.containsKey(title))continue;found.add(title);var grid=(Map<?,?>)props.get("gridProperties");int rows=((Number)grid.get("rowCount")).intValue(),columns=((Number)grid.get("columnCount")).intValue();int required=needed.get(title);int width=title.equals("Update History")?39:title.equals("Payment History")?12:title.equals("Customers")?8:title.equals("Sync Status")?2:34;
            if(required>50000)throw new IllegalStateException("Rotate recovery workbook before row limit");
            if(rows<required)changes.add(Map.of("appendDimension",Map.of("sheetId",props.get("sheetId"),"dimension","ROWS","length",Math.max(100,required-rows))));
            if(columns<width)changes.add(Map.of("appendDimension",Map.of("sheetId",props.get("sheetId"),"dimension","COLUMNS","length",width-columns)));
        }
        if(!found.containsAll(needed.keySet()))throw new IllegalStateException("Required recovery tabs missing");if(!changes.isEmpty())post(base()+":batchUpdate",Map.of("requests",changes));
    }
    private String cell(String sheet,int row){var data=get(base()+"/values/"+enc(range(sheet,"A"+row)));if(data==null||!(data.get("values") instanceof List<?> rs)||rs.isEmpty()||!(rs.get(0) instanceof List<?> cells)||cells.isEmpty())return "";return String.valueOf(cells.get(0));}
    private static String column(int n){StringBuilder b=new StringBuilder();while(n>0){n--;b.append((char)('A'+n%26));n/=26;}return b.reverse().toString();}
    private static Map<String,Object> valueRange(String sheet,int row,List<?> values){return Map.of("range",range(sheet,"A"+row+":"+column(values.size())+row),"majorDimension","ROWS","values",List.of(values));}
    private List<String> ids(String sheet,String expected){
        var response=get(base()+"/values/"+enc(range(sheet,"A:A"))+"?valueRenderOption=UNFORMATTED_VALUE");
        if(response==null||!(response.get("values") instanceof List<?> rows)||rows.isEmpty())throw new IllegalStateException("Missing recovery header");
        List<String> out=new ArrayList<>();
        for(Object item:rows){var r=(List<?>)item;String v=r.isEmpty()?"":String.valueOf(r.get(0));if(v.matches("[0-9]+\\.0"))v=v.substring(0,v.length()-2);out.add(v);}
        if(!expected.equals(out.get(0)))throw new IllegalStateException("Unexpected recovery header");return out;
    }
    private static int findRow(List<String> ids,String id){int index=ids.indexOf(id);if(index>=0 && ids.lastIndexOf(id)!=index)throw new IllegalStateException("Duplicate recovery key");return index<0?0:index+1;}
    private static int nextRow(List<String> ids){return ids.size()+1;}
    private void writeEvent(Map<String,Object> e){
        long revision=((Number)e.get("outbox_id")).longValue();String key=String.valueOf(e.get("aggregate_id"));String id=String.valueOf(e.get("event_id")),type=String.valueOf(e.get("aggregate_type")),event=String.valueOf(e.get("event_type"));
        List<String> historyIds=ids("Update History","Event ID");
        if(findRow(historyIds,id)!=0)return; // previous atomic write succeeded, local acknowledgment failed
        if(historyIds.size()>1){String last=historyIds.get(historyIds.size()-1);Long known=db.queryForObject("SELECT COUNT(*) FROM backup_sync_outbox WHERE event_id=?",Long.class,last);if(known==null||known!=1)throw new IllegalStateException("Recovery history not present locally; stop synchronization");}
        int history=nextRow(historyIds);
        List<?> parsed=json.readValue(String.valueOf(e.get("payload")),List.class);List<Object> values=new ArrayList<>(parsed);Map<String,Integer> grids=new HashMap<>();grids.put("Update History",history);grids.put("Sync Status",15);
        List<Object> updates=new ArrayList<>();List<Object> historyValues=new ArrayList<>(row(id,type+":"+event,now(),event));
        if(type.equals("BATCH")){
            var active=ids("Active Batches","Batch ID");var completed=ids("Completed Batches","Batch ID");int a=findRow(active,key),c=findRow(completed,key);
            if(event.equals("CREATED")&&(a!=0||c!=0))throw new IllegalStateException("Reused batch ID; stop sync and investigate");
            // Preserve existing workbook columns and older queued snapshots.
            // The last history cell carries the extra Day 19 recovery field.
            Object placement=values.size()>34?values.removeLast():null;
            values.set(32,Long.toString(revision));values.set(33,now());historyValues.addAll(values);
            historyValues.add(placement==null?"":json.writeValueAsString(Map.of("eggsPlacedDownDate",placement)));
            boolean delivered="DELIVERED".equals(values.get(8));boolean deleted=event.equals("DELETED");
            if(delivered||deleted){int target=c==0?nextRow(completed):c;grids.put("Completed Batches",target);if(deleted)values.set(8,"DELETED");updates.add(valueRange("Completed Batches",target,values));if(a!=0){grids.put("Active Batches",a);updates.add(valueRange("Active Batches",a,Collections.nCopies(34,"")));}}
            else {if(c!=0)throw new IllegalStateException("Previously archived batch reappeared active; manual recovery required");int target=a==0?nextRow(active):a;grids.put("Active Batches",target);updates.add(valueRange("Active Batches",target,values));}
        }else if(type.equals("CUSTOMER")){
            var list=ids("Customers","Customer ID");int target=findRow(list,key);if(event.equals("CREATED")&&target!=0)throw new IllegalStateException("Reused customer ID; stop sync and investigate");if(target==0)target=nextRow(list);grids.put("Customers",target);updates.add(valueRange("Customers",target,values));
            historyValues.addAll(Collections.nCopies(34,""));historyValues.add(json.writeValueAsString(values));
        }else if(type.equals("FINANCE")||type.equals("HATCH_AUDIT")){
            historyValues.addAll(Collections.nCopies(34,""));historyValues.add(json.writeValueAsString(values));
        }else{
            var list=ids("Payment History","Event ID");if(findRow(list,id)!=0)throw new IllegalStateException("Payment history exists without update event");int target=nextRow(list);grids.put("Payment History",target);values.set(0,id);while(values.size()<12)values.add("");updates.add(valueRange("Payment History",target,values));historyValues.addAll(Collections.nCopies(34,""));historyValues.add(json.writeValueAsString(values));
        }
        ensureGrid(grids);
        updates.add(valueRange("Update History",history,historyValues));updates.add(valueRange("Sync Status",15,row("Last successful sync (IST)",now())));
        // Atomic batch values update with RAW input prevents formula injection and partial sheet updates.
        post(base()+"/values:batchUpdate",Map.of("valueInputOption","RAW","data",updates));
    }
}


