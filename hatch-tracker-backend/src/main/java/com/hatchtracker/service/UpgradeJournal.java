package com.hatchtracker.service;
import com.hatchtracker.entity.Payment;
import com.hatchtracker.security.AdminPrincipal;
import java.time.*;
import java.util.*;
import java.sql.Timestamp;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@Component
public class UpgradeJournal {
    private final JdbcTemplate db;
    private final RecoveryMirror mirror;
    private final JsonMapper json=JsonMapper.builder().build();
    public UpgradeJournal(JdbcTemplate db,RecoveryMirror mirror){this.db=db;this.mirror=mirror;}
    static AdminPrincipal actor(){
        var auth=SecurityContextHolder.getContext().getAuthentication();
        if(auth==null||!auth.isAuthenticated()||!(auth.getPrincipal() instanceof AdminPrincipal p)||auth.getAuthorities().stream().noneMatch(a->Set.of("ROLE_OWNER","ROLE_ADMIN").contains(a.getAuthority())))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Authenticated administrator required.");
        return p;
    }
    static void owner(){if(actor().getAuthorities().stream().noneMatch(a->a.getAuthority().equals("ROLE_OWNER")))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Owner permission required.");}
    static String reason(String value){if(value==null||value.isBlank()||value.strip().length()>500)throw new IllegalArgumentException("Enter a correction reason (maximum 500 characters).");return value.strip();}
    Map<String,Object> snapshot(Payment p){
        Map<String,Object> m=new LinkedHashMap<>();m.put("status",p.getPaymentStatus().name());m.put("rate",p.getPricePerEgg());m.put("payable",p.getTotalAmount());m.put("waived",p.getWaivedAmount());m.put("discount",p.getDiscountAmount());m.put("collected",p.getReceivedAmount());m.put("billingDate",String.valueOf(p.getBillingDate()));m.put("paidDate",p.getPaidDate()==null?null:p.getPaidDate().toString());
        m.put("totalEggs",p.getBatch().getTotalEggs());m.put("occupiedEggs",p.getBatch().getOccupiedEggs());m.put("batchCode",p.getBatch().getBatchCode());m.put("receivedDate",p.getBatch().getReceivedDate().toString());m.put("incubationStartDate",p.getBatch().getIncubationStartDate()==null?null:p.getBatch().getIncubationStartDate().toString());
        m.put("receipts",p.getReceipts().stream().map(r->Map.of("amount",r.getAmount(),"date",r.getDate().toString(),"type",r.getEntryType())).toList());return m;
    }
    void payment(Payment p,String operation,String why,Map<String,Object> before){
        long actor=actor().getAdminId(); var after=snapshot(p);var now=Timestamp.from(Instant.now());
        db.update("INSERT INTO payment_audit_history(payment_id,batch_id,actor_admin_id,action_type,reason,before_state,after_state,occurred_at) VALUES(?,?,?,?,?,?,?,?)",p.getId(),p.getBatch().getId(),actor,operation,why,json.writeValueAsString(before),json.writeValueAsString(after),now);
        mirror.payment(p.getBatch().getId(),p.getBatch().getCustomer().getId(),operation,why,actor,before,after);
    }
    void dates(Long batch,LocalDate oldReceived,LocalDate received,LocalDate oldStart,LocalDate start,String why){db.update("INSERT INTO batch_date_audit_history(batch_id,actor_admin_id,reason,old_received_date,new_received_date,old_start_date,new_start_date,occurred_at) VALUES(?,?,?,?,?,?,?,?)",batch,actor().getAdminId(),why,oldReceived,received,oldStart,start,Timestamp.from(Instant.now()));}
    void candling(Long batch,int oldCount,int newCount,int oldOccupied,int newOccupied,String why){
        var p=actor();
        db.update("INSERT INTO candling_audit_history(batch_id,actor_admin_id,old_veined_eggs,new_veined_eggs,old_occupied_eggs,new_occupied_eggs,reason,occurred_at) VALUES(?,?,?,?,?,?,?,?)",batch,p.getAdminId(),oldCount,newCount,oldOccupied,newOccupied,why,Timestamp.from(Instant.now()));
    }
    Object candlingAudit(Long id){
        return db.queryForList("SELECT audit_id,actor_admin_id,old_veined_eggs,new_veined_eggs,old_occupied_eggs,new_occupied_eggs,reason,occurred_at FROM candling_audit_history WHERE batch_id=? ORDER BY audit_id DESC",id);
    }
    // Reuse the existing JSON batch/payment correction journal, isolated from payment history.
    void hatching(Payment p,int old,int corrected,String why){
        long actor=actor().getAdminId();var before=Map.of("hatchedChicks",old);var after=Map.of("hatchedChicks",corrected);
        var now=Timestamp.from(Instant.now());
        db.update("INSERT INTO payment_audit_history(payment_id,batch_id,actor_admin_id,action_type,reason,before_state,after_state,occurred_at) VALUES(?,?,?,?,?,?,?,?)",p.getId(),p.getBatch().getId(),actor,"HATCH_COUNT",why,json.writeValueAsString(before),json.writeValueAsString(after),now);
        mirror.hatchCorrection(p.getBatch().getId(),actor,why,old,corrected,now);
    }
    Object hatchAudit(Long id){return db.queryForList("SELECT audit_id,actor_admin_id,reason,before_state,after_state,occurred_at FROM payment_audit_history WHERE batch_id=? AND action_type='HATCH_COUNT' ORDER BY audit_id DESC",id);}
    Object paymentAudit(Long id){return db.queryForList("SELECT audit_id,actor_admin_id,action_type,reason,before_state,after_state,occurred_at FROM payment_audit_history WHERE batch_id=? AND action_type<>'HATCH_COUNT' ORDER BY audit_id DESC",id);}
}

