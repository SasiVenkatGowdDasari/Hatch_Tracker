package com.hatchtracker.service;

import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.repository.PaymentRepository;
import java.math.BigDecimal;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional(isolation=Isolation.READ_COMMITTED)
public class FinanceService {
    private final JdbcTemplate db;
    private final PaymentRepository payments;
    private final AdminUserRepository admins;
    private final RecoveryMirror mirror;
    private final JsonMapper json=JsonMapper.builder().build();
    private static final BigDecimal Z=FinanceMath.ZERO;
    private static final Set<String> PARTNERS=Set.of("Nagababu","Sasi");
    private static final Set<String> TYPES=Set.of("EXPENSE","WITHDRAWAL","INVESTMENT","PERSONAL_EXPENSE","REIMBURSEMENT");
    public FinanceService(JdbcTemplate db,PaymentRepository payments,AdminUserRepository admins,RecoveryMirror mirror){this.db=db;this.payments=payments;this.admins=admins;this.mirror=mirror;}
    public record Opening(LocalDate startDate,BigDecimal bankBalance,BigDecimal nagababuShare,BigDecimal sasiShare){}
    public record Setup(LocalDate startDate,BigDecimal bankBalance,BigDecimal nagababuShare,BigDecimal sasiShare,boolean confirmed){}
    public record HistoricalSetup(BigDecimal actualBankBalance,boolean confirmed){}
    public record Input(String requestKey,String type,String partner,BigDecimal amount,LocalDate date,String reason,String notes,BigDecimal reserve){}
    public record Correction(Long expectedVersion,BigDecimal amount,LocalDate date,String reason,String notes,String correctionReason){}
    public record Settlement(String requestKey,LocalDate date,BigDecimal reserve,boolean confirmed,BigDecimal expectedNagababu,BigDecimal expectedSasi){}
    public record Entry(String key,Long id,Long version,String type,String partner,String name,String batchCode,BigDecimal amount,LocalDate date,String notes,boolean included,BigDecimal balance){}
    public record Partner(String name,BigDecimal allocated,BigDecimal withdrawn,BigDecimal remaining,BigDecimal reimbursementDue){}
    public record Summary(boolean configured,boolean owner,Opening opening,BigDecimal balance,BigDecimal collections,BigDecimal refunds,BigDecimal expenses,BigDecimal profit,BigDecimal withdrawals,BigDecimal outstanding,BigDecimal liabilities,List<Partner> partners,List<Entry> entries){}
    private void guard(){UpgradeJournal.actor();if(admins.lockCapacityGuard().isEmpty())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Finance lock unavailable.");}
    private boolean isOwner(){return UpgradeJournal.actor().getAuthorities().stream().anyMatch(a->a.getAuthority().equals("ROLE_OWNER"));}
    private LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
    private Opening opening(){return db.query("SELECT start_date,bank_balance,nagababu_share,sasi_share FROM finance_opening WHERE id=1",(r,i)->new Opening(r.getDate(1).toLocalDate(),r.getBigDecimal(2),r.getBigDecimal(3),r.getBigDecimal(4))).stream().findFirst().orElse(null);}
    private Opening required(){var o=opening();if(o==null)throw new ResponseStatusException(HttpStatus.CONFLICT,"Set up the opening bank balance first.");return o;}
    private void date(LocalDate d,Opening o){if(d==null||d.isBefore(o.startDate())||d.isAfter(today()))throw new IllegalArgumentException("Date must be within the finance period and not in the future.");}
    private String str(String s,int max,boolean required){s=s==null?"":s.strip();if(s.length()>max||(required&&s.isBlank()))throw new IllegalArgumentException("Enter valid transaction details.");return s;}
    private String key(String k){if(k==null||!k.matches("[a-zA-Z0-9-]{16,64}"))throw new IllegalArgumentException("Invalid request identifier.");return k;}
    public Summary historicalSetup(HistoricalSetup in){
        UpgradeJournal.owner();guard();
        if(!in.confirmed())throw new IllegalArgumentException("Confirm no previous expenses, investments or distributions.");
        var history=summaryInternal();if(history.configured())throw new ResponseStatusException(HttpStatus.CONFLICT,"Already configured.");
        BigDecimal net=history.entries().stream().map(this::cash).reduce(Z,BigDecimal::add);
        if(FinanceMath.amount(in.actualBankBalance(),true).compareTo(net)!=0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Bank balance does not match historical collections less refunds.");
        var first=history.entries().stream().map(Entry::date).min(LocalDate::compareTo).orElse(today());
        return setup(new Setup(first,Z,Z,Z,true));
    }
    public Summary setup(Setup in){
        UpgradeJournal.owner();guard();
        if(opening()!=null)throw new ResponseStatusException(HttpStatus.CONFLICT,"Opening balance already configured.");
        if(!in.confirmed()||in.startDate()==null||in.startDate().isAfter(today())||in.startDate().getYear()<2000)throw new IllegalArgumentException("Confirm the opening balance as of the start of the selected day.");
        var bank=FinanceMath.amount(in.bankBalance(),true);var n=FinanceMath.amount(in.nagababuShare(),true);var s=FinanceMath.amount(in.sasiShare(),true);
        if(n.add(s).compareTo(bank)>0)throw new IllegalArgumentException("Opening unpaid shares cannot exceed the opening bank balance.");
        db.update("INSERT INTO finance_opening(id,start_date,bank_balance,nagababu_share,sasi_share,actor_admin_id,created_at) VALUES(1,?,?,?,?,?,?)",in.startDate(),bank,n,s,UpgradeJournal.actor().getAdminId(),Timestamp.from(Instant.now()));mirror.financeOpening(db.queryForMap("SELECT * FROM finance_opening WHERE id=1"));return summaryInternal();
    }
    private List<Entry> manual(){return db.query("SELECT entry_id,version,entry_type,partner,amount,transaction_date,reason,notes FROM finance_entries",(r,i)->new Entry("F:"+r.getLong(1),r.getLong(1),r.getLong(2),r.getString(3),r.getString(4),r.getString(7),null,r.getBigDecimal(5),r.getDate(6).toLocalDate(),r.getString(8),true,null));}
    private BigDecimal sum(List<Entry> rows,String type,String partner){return rows.stream().filter(e->e.included()&&e.type().equals(type)&&(partner==null||partner.equals(e.partner()))).map(Entry::amount).reduce(Z,BigDecimal::add);}
    private BigDecimal cash(Entry e){return switch(e.type()){case "COLLECTION","INVESTMENT"->e.amount();case "REFUND","EXPENSE","WITHDRAWAL","REIMBURSEMENT"->e.amount().negate();default->Z;};}
    public Summary summary(){guard();return summaryInternal();}
    private Summary summaryInternal(){
        Opening o=opening();boolean owner=isOwner();var rows=new ArrayList<Entry>();BigDecimal outstanding=Z;
        for(var p:payments.findAllForOverview()){
            outstanding=outstanding.add(p.getRemainingAmount());int i=0;
            for(var r:p.getReceipts()){var d=r.getDate();if(d==null)throw new IllegalStateException("Payment date missing; finance requires reconciliation.");
                rows.add(new Entry("P:"+p.getId()+":"+(i++),null,null,r.getAmount().signum()<0?"REFUND":"COLLECTION",null,p.getBatch().getCustomer().getName(),p.getBatch().getBatchCode(),r.getAmount().abs(),d,"Customer payment",o!=null&&!d.isBefore(o.startDate()),null));}
        }
        if(o==null)return new Summary(false,owner,null,Z,Z,Z,Z,Z,Z,outstanding,Z,List.of(),List.copyOf(rows));
        rows.addAll(manual());rows.sort(Comparator.comparing(Entry::date).thenComparing(e->e.id()==null?0:1).thenComparing(e->e.id()==null?0L:e.id()).thenComparing(Entry::key));
        var collections=sum(rows,"COLLECTION",null);var refunds=sum(rows,"REFUND",null);var expenses=sum(rows,"EXPENSE",null).add(sum(rows,"PERSONAL_EXPENSE",null));var profit=collections.subtract(refunds).subtract(expenses);
        var half=FinanceMath.half(profit);var withdrawals=sum(rows,"WITHDRAWAL",null);
        var partners=new ArrayList<Partner>();BigDecimal liabilities=Z;
        for(String p:List.of("Nagababu","Sasi")){
            var allocated=p.equals("Nagababu")?o.nagababuShare().add(half):o.sasiShare().add(profit.subtract(half));
            var withdrawn=sum(rows,"WITHDRAWAL",p);var due=sum(rows,"PERSONAL_EXPENSE",p).subtract(sum(rows,"REIMBURSEMENT",p));liabilities=liabilities.add(due.max(Z));
            partners.add(new Partner(p,allocated,withdrawn,allocated.subtract(withdrawn),due));
        }
        BigDecimal balance=o.bankBalance();var result=new ArrayList<Entry>();
        for(var e:rows){if(e.included())balance=balance.add(cash(e));result.add(new Entry(e.key(),e.id(),e.version(),e.type(),e.partner(),e.name(),e.batchCode(),e.amount(),e.date(),e.notes(),e.included(),e.included()?balance:null));}
        return new Summary(true,owner,owner?o:new Opening(o.startDate(),o.bankBalance(),null,null),balance,collections,refunds,expenses,profit,withdrawals,outstanding,liabilities,owner?List.copyOf(partners):List.of(),List.copyOf(result));
    }
    private Partner partner(Summary s,String p){return s.partners().stream().filter(x->x.name().equals(p)).findFirst().orElseThrow(()->new IllegalArgumentException("Select a valid partner."));}
    private void validate(String type,String partner,BigDecimal amount,Summary s,BigDecimal reserve){
        if(type==null||!TYPES.contains(type))throw new IllegalArgumentException("Invalid transaction type.");
        if(!type.equals("EXPENSE")){UpgradeJournal.owner();if(partner==null||!PARTNERS.contains(partner))throw new IllegalArgumentException("Select a partner.");}
        if(type.equals("WITHDRAWAL"))FinanceMath.validateWithdrawal(amount,partner(s,partner).remaining(),FinanceMath.available(s.balance(),s.liabilities(),reserve));
        if(type.equals("REIMBURSEMENT")&&(amount.compareTo(partner(s,partner).reimbursementDue())>0||amount.compareTo(s.balance())>0))throw new IllegalArgumentException("Reimbursement exceeds amount due or bank balance.");
    }
    private boolean existing(String k){return Boolean.TRUE.equals(db.queryForObject("SELECT COUNT(*)>0 FROM finance_entries WHERE request_key=?",Boolean.class,k));}
    private void insert(String k,String type,String partner,BigDecimal amount,LocalDate date,String reason,String notes){
        db.update("INSERT INTO finance_entries(request_key,entry_type,partner,amount,transaction_date,reason,notes,actor_admin_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)",k,type,partner,amount,date,reason,notes,UpgradeJournal.actor().getAdminId(),Timestamp.from(Instant.now()));
        mirror.financeEntry(db.queryForMap("SELECT * FROM finance_entries WHERE request_key=?",k),"CREATED",null);
    }
    public Summary add(Input in){guard();var o=required();var k=key(in.requestKey());if(!"EXPENSE".equals(in.type()))UpgradeJournal.owner();
        if(existing(k))throw new ResponseStatusException(HttpStatus.CONFLICT,"Request already recorded; refresh the passbook.");
        var amount=FinanceMath.amount(in.amount(),false);date(in.date(),o);var reserve=FinanceMath.amount(in.reserve()==null?Z:in.reserve(),true);
        validate(in.type(),in.partner(),amount,summaryInternal(),reserve);
        insert(k,in.type(),"EXPENSE".equals(in.type())?null:in.partner(),amount,in.date(),str(in.reason(),200,true),str(in.notes(),500,false));return summaryInternal();}
    public Summary settle(Settlement in){UpgradeJournal.owner();guard();var o=required();var k=key(in.requestKey());date(in.date(),o);if(!in.confirmed())throw new IllegalArgumentException("Confirm the actual transfers.");
        if(existing(k+"-N")||existing(k+"-S"))throw new ResponseStatusException(HttpStatus.CONFLICT,"Settlement already recorded.");
        var reserve=FinanceMath.amount(in.reserve()==null?Z:in.reserve(),true);var s=summaryInternal();var n=partner(s,"Nagababu").remaining().max(Z);var a=partner(s,"Sasi").remaining().max(Z);
        if(in.expectedNagababu()==null||in.expectedSasi()==null||n.compareTo(in.expectedNagababu())!=0||a.compareTo(in.expectedSasi())!=0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Shares changed. Refresh and review before settlement.");
        if(n.add(a).signum()==0||n.add(a).compareTo(FinanceMath.available(s.balance(),s.liabilities(),reserve))>0)throw new IllegalArgumentException("Full settlement unavailable; record individual withdrawals instead.");
        if(n.signum()>0)insert(k+"-N","WITHDRAWAL","Nagababu",n,in.date(),"Full profit settlement","");
        if(a.signum()>0)insert(k+"-S","WITHDRAWAL","Sasi",a,in.date(),"Full profit settlement","");
        return summaryInternal();}
    public Summary correct(long id,Correction in){UpgradeJournal.owner();guard();var o=required();var before=manual().stream().filter(e->e.id()==id).findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Transaction not found."));
        if(!Objects.equals(in.expectedVersion(),before.version()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Transaction changed. Refresh before editing.");
        var amount=FinanceMath.amount(in.amount(),false);date(in.date(),o);var why=UpgradeJournal.reason(in.correctionReason());var reason=str(in.reason(),200,true);var notes=str(in.notes(),500,false);
        db.update("UPDATE finance_entries SET amount=?,transaction_date=?,reason=?,notes=?,version=version+1 WHERE entry_id=? AND version=?",amount,in.date(),reason,notes,id,before.version());
        var after=manual().stream().filter(e->e.id()==id).findFirst().orElseThrow();
        var result=summaryInternal();
        if(before.type().equals("WITHDRAWAL")&&amount.compareTo(before.amount())>0&&(partner(result,before.partner()).remaining().signum()<0||result.balance().subtract(result.liabilities()).signum()<0))throw new IllegalArgumentException("Correction would exceed share or available funds.");
        if(Set.of("REIMBURSEMENT","PERSONAL_EXPENSE").contains(before.type())&&partner(result,before.partner()).reimbursementDue().signum()<0)throw new IllegalArgumentException("Correction would make reimbursements exceed recorded personal expenses.");
        db.update("INSERT INTO finance_audit_history(entry_id,actor_admin_id,reason,before_state,after_state,occurred_at) VALUES(?,?,?,?,?,?)",id,UpgradeJournal.actor().getAdminId(),why,json.writeValueAsString(snapshot(before)),json.writeValueAsString(snapshot(after)),Timestamp.from(Instant.now()));mirror.financeEntry(db.queryForMap("SELECT * FROM finance_entries WHERE entry_id=?",id),"CORRECTED",db.queryForMap("SELECT * FROM finance_audit_history WHERE entry_id=? ORDER BY audit_id DESC LIMIT 1",id));return result;}
    private Map<String,Object> snapshot(Entry e){return Map.of("amount",e.amount(),"date",e.date().toString(),"name",e.name(),"notes",e.notes(),"version",e.version(),"type",e.type());}
    public Object audit(){UpgradeJournal.owner();return db.queryForList("SELECT * FROM finance_audit_history ORDER BY audit_id DESC");}
}
