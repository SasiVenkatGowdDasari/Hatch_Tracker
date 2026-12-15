package com.hatchtracker.service;
import com.hatchtracker.entity.Payment;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Called under the existing shared business lock. Protect reconciled opening cash and recorded receipts. */
@Component
public class FinanceHistoryGuard {
    private final JdbcTemplate db;
    public FinanceHistoryGuard(JdbcTemplate db){this.db=db;}
    LocalDate start(){return db.query("SELECT start_date FROM finance_opening WHERE id=1",(r,i)->r.getDate(1).toLocalDate()).stream().findFirst().orElse(null);}
    static List<String> historical(List<Payment.Receipt> receipts,LocalDate start){
        return receipts.stream().filter(r->r.getDate().isBefore(start)).map(r->r.getDate()+"|"+r.getEntryType()+"|"+r.getAmount().stripTrailingZeros().toPlainString()).sorted().toList();
    }
    public void correction(List<Payment.Receipt> before,List<Payment.Receipt> after){
        LocalDate start=start();
        if(start!=null&&!historical(before,start).equals(historical(after,start)))throw new ResponseStatusException(HttpStatus.CONFLICT,"This correction changes reconciled opening history. Review finance before correcting.");
    }
    public void deletion(Payment p){
        if(!p.getReceipts().isEmpty()&&start()!=null)throw new ResponseStatusException(HttpStatus.CONFLICT,"Cannot delete a batch with financial history. Keep its payment records.");
    }
}
