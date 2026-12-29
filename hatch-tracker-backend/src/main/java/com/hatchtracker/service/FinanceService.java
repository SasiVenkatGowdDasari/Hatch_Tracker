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
    private static final Set<String> TYPES=Set.of("EXPENSE","WITHDRAWAL");
    public FinanceService(JdbcTemplate db,PaymentRepository payments,AdminUserRepository admins,RecoveryMirror mirror){this.db=db;this.payments=payments;this.admins=admins;this.mirror=mirror;}
    public record Opening(LocalDate startDate,BigDecimal bankBalance,BigDecimal nagababuShare,BigDecimal sasiShare){}
    public record Setup(LocalDate startDate,BigDecimal bankBalance,BigDecimal nagababuShare,BigDecimal sasiShare,boolean confirmed){}
    public record HistoricalSetup(BigDecimal actualBankBalance,boolean confirmed){}
    public record Input(String requestKey,String type,String partner,BigDecimal amount,LocalDate date,String reason,String notes,BigDecimal reserve){}
    public record Correction(Long expectedVersion,BigDecimal amount,LocalDate date,String reason,String notes,String correctionReason){}
    public record Settlement(String requestKey,LocalDate date,BigDecimal reserve,boolean confirmed,BigDecimal expectedNagababu,BigDecimal expectedSasi){}
    public record Entry(String key,Long id,Long version,String type,String partner,String name,String batchCode,BigDecimal amount,LocalDate date,String notes,boolean included,BigDecimal balance){}
    public record Partner(String name,BigDecimal allocated,BigDecimal withdrawn,BigDecimal remaining,BigDecimal reimbursementDue){}
    public record ExpenseInput(String requestKey,BigDecimal amount,LocalDate date,String reason,String notes){}
    public record ExpenseReview(String decision,String note,boolean confirmed){}
    public record ExpenseRequest(long id,BigDecimal amount,LocalDate date,String reason,String notes,String submittedName,String status,Long approvedEntryId,String reviewNote){}
    public record PaymentReceipt(BigDecimal amount,LocalDate date,String type){}
    public record PendingPayment(long batchId,String customer,String batchCode,LocalDate billingDate,BigDecimal gross,BigDecimal payable,BigDecimal paid,BigDecimal pending,LocalDate lastPaidDate,List<PaymentReceipt> receipts){}
    public record Summary(boolean configured,boolean owner,Opening opening,BigDecimal balance,BigDecimal collections,BigDecimal refunds,BigDecimal expenses,BigDecimal profit,BigDecimal withdrawals,BigDecimal outstanding,BigDecimal liabilities,List<Partner> partners,List<Entry> entries,BigDecimal discounts,List<ExpenseRequest> expenseRequests,List<PendingPayment> pendingPayments){}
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
        Opening o=opening();boolean owner=isOwner();var rows=new ArrayList<Entry>();var pendingPayments=new ArrayList<PendingPayment>();BigDecimal outstanding=Z,discounts=Z;
        for(var p:payments.findAllForOverview()){
            outstanding=outstanding.add(p.getRemainingAmount());discounts=discounts.add(p.getDiscountAmount());int i=0;
            if(p.getRemainingAmount().signum()>0){
                var receipts=p.getReceipts().stream().map(r->new PaymentReceipt(r.getAmount(),r.getDate(),r.getEntryType())).sorted(Comparator.comparing(PaymentReceipt::date)).toList();
                var lastPaid=receipts.stream().filter(r->r.amount().signum()>0).map(PaymentReceipt::date).max(LocalDate::compareTo).orElse(null);
                pendingPayments.add(new PendingPayment(p.getBatch().getId(),p.getBatch().getCustomer().getName(),p.getBatch().getBatchCode(),p.getBillingDate(),p.getPricePerEgg().multiply(BigDecimal.valueOf(p.getBatch().getTotalEggs())),p.getTotalAmount(),p.getReceivedAmount(),p.getRemainingAmount(),lastPaid,receipts));
            }
            for(var r:p.getReceipts()){var d=r.getDate();if(d==null)throw new IllegalStateException("Payment date missing; finance requires reconciliation.");
                rows.add(new Entry("P:"+p.getId()+":"+(i++),null,null,r.getAmount().signum()<0?"REFUND":"COLLECTION",null,p.getBatch().getCustomer().getName(),p.getBatch().getBatchCode(),r.getAmount().abs(),d,"Customer payment",o!=null&&!d.isBefore(o.startDate()),null));}
        }
        if(o==null)return new Summary(false,owner,null,Z,Z,Z,Z,Z,Z,outstanding,Z,List.of(),List.copyOf(rows),discounts,List.of(),List.copyOf(pendingPayments));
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
        return new Summary(true,owner,owner?o:new Opening(o.startDate(),o.bankBalance(),null,null),balance,collections,refunds,expenses,profit,withdrawals,outstanding,liabilities,List.copyOf(partners),List.copyOf(result),discounts,expenseRequests(owner),List.copyOf(pendingPayments));
    }
    private Partner partner(Summary s,String p){return s.partners().stream().filter(x->x.name().equals(p)).findFirst().orElseThrow(()->new IllegalArgumentException("Select a valid partner."));}
    private void validate(String type,String partner,BigDecimal amount,Summary s,BigDecimal reserve){
        if(type==null||!TYPES.contains(type))throw new IllegalArgumentException("Invalid transaction type.");
        if(!type.equals("EXPENSE")){UpgradeJournal.owner();if(partner==null||!PARTNERS.contains(partner))throw new IllegalArgumentException("Select a partner.");}
        if(type.equals("WITHDRAWAL"))FinanceMath.validateWithdrawal(amount,partner(s,partner).remaining(),FinanceMath.available(s.balance(),s.liabilities(),reserve));

    }
    private boolean existing(String k){return Boolean.TRUE.equals(db.queryForObject("SELECT COUNT(*)>0 FROM finance_entries WHERE request_key=?",Boolean.class,k));}
    private void insert(String k,String type,String partner,BigDecimal amount,LocalDate date,String reason,String notes){
        db.update("INSERT INTO finance_entries(request_key,entry_type,partner,amount,transaction_date,reason,notes,actor_admin_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)",k,type,partner,amount,date,reason,notes,UpgradeJournal.actor().getAdminId(),Timestamp.from(Instant.now()));
        mirror.financeEntry(db.queryForMap("SELECT * FROM finance_entries WHERE request_key=?",k),"CREATED",null);
    }
    public Summary add(Input in){UpgradeJournal.owner();guard();var o=required();var k=key(in.requestKey());if(!"EXPENSE".equals(in.type()))UpgradeJournal.owner();
        if(existing(k))throw new ResponseStatusException(HttpStatus.CONFLICT,"Request already recorded; refresh the passbook.");
        var amount=FinanceMath.amount(in.amount(),false);date(in.date(),o);var reserve=FinanceMath.amount(in.reserve()==null?Z:in.reserve(),true);
        validate(in.type(),in.partner(),amount,summaryInternal(),reserve);
        insert(k,in.type(),"EXPENSE".equals(in.type())?null:in.partner(),amount,in.date(),str(in.reason(),200,true),str(in.notes(),500,false));return summaryInternal();}
    private List<ExpenseRequest> expenseRequests(boolean owner){
        String sql="SELECT request_id,amount,transaction_date,reason,notes,submitted_name,status,approved_entry_id,review_note FROM finance_expense_requests";
        var mapper=(org.springframework.jdbc.core.RowMapper<ExpenseRequest>)(r,i)->new ExpenseRequest(r.getLong(1),r.getBigDecimal(2),r.getDate(3).toLocalDate(),r.getString(4),r.getString(5),r.getString(6),r.getString(7),r.getObject(8,Long.class),r.getString(9));
        return owner?db.query(sql+" ORDER BY request_id DESC",mapper):db.query(sql+" WHERE submitted_by=? ORDER BY request_id DESC",mapper,UpgradeJournal.actor().getAdminId());
    }
    public Summary submitExpense(ExpenseInput in){
        guard();if(isOwner())throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Administrators submit requests; owners record expenses directly.");
        var o=required();var k=key(in.requestKey());var amount=FinanceMath.amount(in.amount(),false);date(in.date(),o);
        if(Boolean.TRUE.equals(db.queryForObject("SELECT COUNT(*)>0 FROM finance_expense_requests WHERE request_key=?",Boolean.class,k)))throw new ResponseStatusException(HttpStatus.CONFLICT,"Request already submitted. Refresh finance.");
        long actor=UpgradeJournal.actor().getAdminId();
        var name=admins.findById(actor).orElseThrow().getName();
        db.update("INSERT INTO finance_expense_requests(request_key,amount,transaction_date,reason,notes,submitted_by,submitted_name,submitted_at) VALUES(?,?,?,?,?,?,?,?)",k,amount,in.date(),str(in.reason(),200,true),str(in.notes(),500,false),actor,name,Timestamp.from(Instant.now()));
        mirror.financeExpenseRequest(db.queryForMap("SELECT * FROM finance_expense_requests WHERE request_key=?",k),"EXPENSE_REQUEST_SUBMITTED");
        return summaryInternal();
    }
    public Summary reviewExpense(long id,ExpenseReview in){
        UpgradeJournal.owner();guard();var o=required();
        if(!in.confirmed()||!Set.of("APPROVED","REJECTED","DELETE").contains(Objects.toString(in.decision(),"")))throw new IllegalArgumentException("Confirm a valid review decision.");
        var request=expenseRequests(true).stream().filter(r->r.id()==id).findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Expense request not found."));
        if(in.decision().equals("DELETE")){
            if(!Set.of("PENDING","REJECTED").contains(request.status())||request.approvedEntryId()!=null)throw new ResponseStatusException(HttpStatus.CONFLICT,"Only unapproved requests may be deleted.");
            // Preserve original rejection metadata and the underlying request for recovery/audit.
            db.update("UPDATE finance_expense_requests SET status=?,reviewed_by=COALESCE(reviewed_by,?),reviewed_at=COALESCE(reviewed_at,?) WHERE request_id=?","DELETED_"+request.status(),UpgradeJournal.actor().getAdminId(),Timestamp.from(Instant.now()),id);
            mirror.financeExpenseRequest(db.queryForMap("SELECT * FROM finance_expense_requests WHERE request_id=?",id),"EXPENSE_REQUEST_DELETED");
            return summaryInternal();
        }
        if(!request.status().equals("PENDING"))throw new ResponseStatusException(HttpStatus.CONFLICT,"Expense request already reviewed. Refresh finance.");
        String note=str(in.note(),500,false);Long entryId=null;
        if(in.decision().equals("APPROVED")){
            date(request.date(),o);String ledgerKey="expense-request:"+id;
            insert(ledgerKey,"EXPENSE",null,request.amount(),request.date(),request.reason(),request.notes());
            entryId=db.queryForObject("SELECT entry_id FROM finance_entries WHERE request_key=?",Long.class,ledgerKey);
        }
        db.update("UPDATE finance_expense_requests SET status=?,reviewed_by=?,reviewed_at=?,review_note=?,approved_entry_id=? WHERE request_id=?",in.decision(),UpgradeJournal.actor().getAdminId(),Timestamp.from(Instant.now()),note,entryId,id);
        mirror.financeExpenseRequest(db.queryForMap("SELECT * FROM finance_expense_requests WHERE request_id=?",id),"EXPENSE_REQUEST_"+in.decision());
        return summaryInternal();
    }
    public Summary settle(Settlement in){UpgradeJournal.owner();guard();var o=required();var k=key(in.requestKey());date(in.date(),o);if(!in.confirmed())throw new IllegalArgumentException("Confirm the actual transfers.");
        if(existing(k+"-N")||existing(k+"-S"))throw new ResponseStatusException(HttpStatus.CONFLICT,"Settlement already recorded.");
        var reserve=FinanceMath.amount(in.reserve()==null?Z:in.reserve(),true);var s=summaryInternal();var split=FinanceMath.distribute(partner(s,"Nagababu").remaining(),partner(s,"Sasi").remaining(),s.balance(),s.liabilities(),reserve);var n=split.nagababu();var a=split.sasi();
        if(in.expectedNagababu()==null||in.expectedSasi()==null||n.compareTo(in.expectedNagababu())!=0||a.compareTo(in.expectedSasi())!=0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Shares changed. Refresh and review before settlement.");
        if(n.add(a).signum()==0)throw new IllegalArgumentException("No profit available to distribute after retaining the reserve.");
        String reason=reserve.signum()>0?"Profit distribution with reserve":"Profit distribution";
        String notes="Requested bank reserve: INR "+reserve.toPlainString();
        if(n.signum()>0)insert(k+"-N","WITHDRAWAL","Nagababu",n,in.date(),reason,notes);
        if(a.signum()>0)insert(k+"-S","WITHDRAWAL","Sasi",a,in.date(),reason,notes);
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

