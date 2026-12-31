package com.hatchtracker.service;

import com.hatchtracker.controller.BusinessController.*;
import com.hatchtracker.entity.*;
import com.hatchtracker.enums.BatchStatus;
import com.hatchtracker.repository.*;
import com.hatchtracker.util.BatchCodeGenerator;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly=true)
public class BusinessService {
    @org.springframework.beans.factory.annotation.Autowired private UpgradeJournal journal;
    @org.springframework.beans.factory.annotation.Autowired private RecoveryMirror mirror;
    @org.springframework.beans.factory.annotation.Autowired private FinanceHistoryGuard financeHistory;
    private final CustomerRepository customers;
    private final IncubationBatchRepository batches;
    private final PaymentRepository payments;
    private final AdminUserRepository admins;
    private final CandlingRecordRepository candlings;
    private final HatchingRecordRepository hatchings;
    private final DeliveryRecordRepository deliveries;
    private final FeedbackVideoRepository videos;
    @org.springframework.beans.factory.annotation.Autowired private CloudVideo cloudVideo;
    public BusinessService(CustomerRepository customers, IncubationBatchRepository batches,
            PaymentRepository payments, AdminUserRepository admins, CandlingRecordRepository candlings, HatchingRecordRepository hatchings, DeliveryRecordRepository deliveries, FeedbackVideoRepository videos) {
        this.customers=customers; this.batches=batches; this.payments=payments; this.admins=admins; this.candlings=candlings; this.hatchings=hatchings; this.deliveries=deliveries; this.videos=videos;
    }
    public record CustomerView(Long id,String name,String village,String phoneNumber,String firstName,String lastName,String alternativePhoneNumber) {
        public CustomerView(Long id,String name,String village,String phoneNumber,String firstName,String lastName){this(id,name,village,phoneNumber,firstName,lastName,null);}
    }
    public record BatchView(Long id,String batchCode,CustomerView customer,int totalEggs,int occupiedEggs,
        LocalDate receivedDate,LocalDate incubationStartDate,LocalDate scheduledCandlingDate,
        LocalDate scheduledHatchingDate,BatchStatus status,BigDecimal totalAmount,BigDecimal pricePerEgg,String paymentStatus,Integer veinedEggs,Integer hatchedChicks,BigDecimal hatchRate,Integer deliveredChicks,LocalDate paidDate,LocalDate candlingDate,LocalDate hatchingDate,LocalDate deliveryDate,boolean feedbackAvailable,String feedbackVideoUrl,String feedbackThumbnailUrl, BigDecimal receivedAmount, BigDecimal remainingAmount, List<Payment.Receipt> receipts, java.time.LocalDateTime clearedAt, LocalDate eggsPlacedDownDate) {
        public LocalDate getScheduledEggPlacementDate(){return incubationStartDate==null?null:incubationStartDate.plusDays(19);}
        public boolean getHatchingStopped(){return veinedEggs!=null&&veinedEggs==0&&status!=BatchStatus.DELIVERED;}
        public Long getCurrentDay(){return incubationStartDate==null||getHatchingStopped()||status!=BatchStatus.INCUBATING&&status!=BatchStatus.CANDLED&&status!=BatchStatus.HATCHED?null:java.time.temporal.ChronoUnit.DAYS.between(incubationStartDate,LocalDate.now(ReminderSchedule.IST));}
        public BigDecimal getDiscountAmount(){
            if(pricePerEgg==null||totalAmount==null||"WAIVED".equals(paymentStatus))return BigDecimal.ZERO;
            return pricePerEgg.multiply(BigDecimal.valueOf(totalEggs)).subtract(totalAmount).max(BigDecimal.ZERO);
        }
    }
    public record Capacity(int maximum,long occupied,long available) {}
    private CustomerView view(Customer c) { return new CustomerView(c.getId(),c.getName(),c.getVillage(),c.getPhoneNumber(),c.getFirstName(),c.getLastName(),c.getAlternativePhoneNumber()); }
    private BatchView view(IncubationBatch b) {
        Payment p=payments.findByBatch_Id(b.getId()).orElse(null);
        CandlingRecord c=candlings.findByBatch_Id(b.getId()).orElse(null);
        HatchingRecord h=hatchings.findByBatch_Id(b.getId()).orElse(null);
        DeliveryRecord d=deliveries.findByBatch_Id(b.getId()).orElse(null);
        FeedbackVideo video=videos.findByBatch_Id(b.getId()).orElse(null);
        return new BatchView(b.getId(),b.getBatchCode(),view(b.getCustomer()),b.getTotalEggs(),b.getOccupiedEggs(),b.getReceivedDate(),b.getIncubationStartDate(),b.getScheduledCandlingDate(),b.getScheduledHatchingDate(),b.getStatus(),p==null?null:p.getTotalAmount(),p==null?null:p.getPricePerEgg(),p==null?null:p.getPaymentStatus().name(),c==null?null:c.getVeinedEggs(),h==null?null:h.getHatchedChicks(),c==null||h==null?null:com.hatchtracker.util.HatchRateCalculator.calculateHatchRate(c.getVeinedEggs(),h.getHatchedChicks()),d==null?null:d.getDeliveredChicks(),p==null?null:p.getPaidDate(),c==null?null:c.getCandlingDate(),h==null?null:h.getHatchingDate(),d==null?null:d.getDeliveryDate(),video!=null,null,null,p==null?null:p.getReceivedAmount(),p==null?null:p.getRemainingAmount(),p==null?List.of():p.getReceipts(),b.getIncubatorClearedAt(),b.getEggsPlacedDownDate());
    }
    private Customer customer(Long id) { return customers.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Customer not found.")); }
    private void guard() { if(admins.lockCapacityGuard().isEmpty()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Capacity guard unavailable."); }
    private LocalDate today() { return LocalDate.now(ZoneId.of("Asia/Kolkata")); }
    public List<CustomerView> customers() { return customers.findAll().stream().map(this::view).toList(); }
    public List<BatchView> batches(String keyword) { return batches.searchBatches(keyword.trim()).stream().map(this::view).toList(); }
    public Capacity capacity() { long used=batches.calculateTotalOccupiedEggs(); return new Capacity(2000,used,2000-used); }
    public record Reminder(Long batchId,String batchCode,CustomerView customer,String action,LocalDate dueDate,int count,String timing) {}
    public record Dashboard(LocalDate today,Capacity capacity,long totalCustomers,long activeBatches,long pendingStart,List<Reminder> reminders) {}
    public Dashboard dashboard() {
        LocalDate now=today();
        var all=batches.findAll();
        List<Reminder> reminders=new ArrayList<>();
        long active=0,pending=0,occupied=0;
        for(var b:all) {
            occupied+=b.getOccupiedEggs();
            String action; LocalDate due; int count;
            switch(b.getStatus()) {
                case RECEIVED -> { pending++; continue; }
                case INCUBATING -> { active++; action="CANDLE"; due=b.getScheduledCandlingDate(); count=b.getTotalEggs(); }
                case CANDLED -> {
                    count=candlings.findByBatch_Id(b.getId()).orElseThrow().getVeinedEggs();
                    if(count==0) continue; // completed at candling; billing remains independent
                    active++; action="HATCH"; due=b.getIncubationStartDate().plusDays(19);
                    LocalDate placementDue=b.getIncubationStartDate().plusDays(19);
                    if(count>0 && b.getEggsPlacedDownDate()==null && !placementDue.isAfter(now.plusDays(2)))
                        reminders.add(new Reminder(b.getId(),b.getBatchCode(),view(b.getCustomer()),"PLACE_DOWN",placementDue,count,placementDue.isBefore(now)?"OVERDUE":placementDue.equals(now)?"TODAY":"UPCOMING"));
                }
                case HATCHED -> {
                    var h=hatchings.findByBatch_Id(b.getId()).orElseThrow();
                    int viable=candlings.findByBatch_Id(b.getId()).orElseThrow().getVeinedEggs();
                    if(viable==0) continue;
                    LocalDate day19=b.getIncubationStartDate().plusDays(19),day21=b.getScheduledHatchingDate();
                    if(b.getOccupiedEggs()>0){
                        active++;
                        reminders.add(new Reminder(b.getId(),b.getBatchCode(),view(b.getCustomer()),"HATCH",day19,viable,day19.isBefore(now)?"OVERDUE":day19.equals(now)?"TODAY":"UPCOMING"));
                        if(b.getEggsPlacedDownDate()==null)
                            reminders.add(new Reminder(b.getId(),b.getBatchCode(),view(b.getCustomer()),"PLACE_DOWN",day19,viable,day19.isBefore(now)?"OVERDUE":day19.equals(now)?"TODAY":"UPCOMING"));
                        action="CLEAR";
                    }else action="DELIVER";
                    due=h.getHatchingDate().isAfter(day21)?h.getHatchingDate():day21;
                    count=h.getHatchedChicks();
                }
                default -> { continue; }
            }
            if (due.isAfter(now.plusDays(2))) continue;
            String timing=due.isBefore(now)?"OVERDUE":due.equals(now)?"TODAY":"UPCOMING";
            reminders.add(new Reminder(b.getId(),b.getBatchCode(),view(b.getCustomer()),action,due,count,timing));
        }
        reminders.sort(Comparator.comparing(Reminder::dueDate).thenComparing(Reminder::batchId));
        return new Dashboard(now,new Capacity(2000,occupied,2000-occupied),customers.count(),active,pending,reminders);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public CustomerView update(Long id,CustomerInput input) {
        guard(); Customer c=customer(id); String oldName=c.getName(), oldVillage=c.getVillage(); applyNames(c,input); c.setVillage(input.village().trim()); c.setPhoneNumber(input.phoneNumber()); if(input.alternativePhoneNumber()!=null)c.setAlternativePhoneNumber(input.alternativePhoneNumber()); else if(java.util.Objects.equals(c.getPhoneNumber(),c.getAlternativePhoneNumber()))throw new IllegalArgumentException("Primary and alternative mobile numbers must differ.");
        if(!java.util.Objects.equals(oldName,c.getName())||!java.util.Objects.equals(oldVillage,c.getVillage())) for(var batch:batches.findByCustomer_IdOrderByReceivedDateDesc(id)) hatchings.findByBatch_Id(batch.getId()).ifPresent(h->h.setPublicIdentityConsent(false));
        CustomerView result=view(customers.saveAndFlush(c)); if(mirror!=null){mirror.customer(result,"UPSERT"); for(var b:batches.findByCustomer_IdOrderByReceivedDateDesc(id)) mirror.batch(view(b),"UPSERT");} return result;
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView create(BatchInput input) {
        guard();
        if("WAIVED".equals(input.paymentStatus())||"PARTIAL".equals(input.paymentStatus())) UpgradeJournal.owner();
        checkRate(input.pricePerEgg(),null);
        if(input.totalEggs()>capacity().available()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient incubator capacity.");
        if(input.receivedDate().isAfter(today())) throw new IllegalArgumentException("Received date cannot be in the future.");
        if((input.customerId()==null)==(input.customer()==null)) throw new IllegalArgumentException("Select an existing customer or enter a new customer.");
        Customer c=input.customerId()!=null?customer(input.customerId()):newCustomer(input.customer());
        String code=null;
        for(int i=0;i<30;i++) { String candidate="PENDING-"+java.util.UUID.randomUUID().toString().substring(0,12); if(!batches.existsByBatchCode(candidate)){code=candidate;break;} }
        if(code==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"Unable to allocate batch code. Try again.");
        IncubationBatch b=new IncubationBatch(c,code,input.totalEggs(),input.receivedDate());
        if(input.incubationStartDate()!=null) activate(b,input.incubationStartDate());
        batches.saveAndFlush(b); Payment payment=new Payment(b,input.receivedDate()); if(input.pricePerEgg()!=null) payment.changePricePerEgg(input.pricePerEgg()); if("PAID".equals(input.paymentStatus())) payment.markAsPaid(today()); if("PARTIAL".equals(input.paymentStatus())) payment.collect(input.amountReceived(),today(),false);
        if("WAIVED".equals(input.paymentStatus())) {String reason=UpgradeJournal.reason(input.waiverReason()); var before=journal.snapshot(payment); payment.waiveAfterRefund(payment.getPricePerEgg().intValueExact()); payments.saveAndFlush(payment); journal.payment(payment,"WAIVE",reason,before);}
        payments.saveAndFlush(payment); if(input.pricePerEgg()!=null && input.pricePerEgg()!=25 && input.pricePerEgg()!=30 && !"WAIVED".equals(input.paymentStatus())) journal.payment(payment,"CUSTOM_RATE","Custom rate selected at batch registration",java.util.Map.of("rate",30)); if(mirror!=null) mirror.customer(view(c),input.customerId()==null?"CREATED":"UPSERT"); BatchView result=view(b); if(mirror!=null) mirror.batch(result,"CREATED"); return result;
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView start(Long id,LocalDate date) {
        guard(); IncubationBatch b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        activate(b,date); return publish(batches.saveAndFlush(b));
    }
    private void applyNames(Customer c, CustomerInput input) {
        String first=input.firstName()==null?(input.name()==null?"":input.name().strip()):input.firstName().strip();
        String last=input.lastName()==null?"":input.lastName().strip();
        if(first.isBlank() || (input.firstName()!=null && last.isBlank()) || (first+" "+last).trim().length()>100) throw new IllegalArgumentException("Enter first and last names, combined maximum 100 characters.");
        c.setNames(first,last);
    }
    private Customer newCustomer(CustomerInput input){
        Customer c=new Customer("",input.phoneNumber(),input.village().trim()); applyNames(c,input); c.setAlternativePhoneNumber(input.alternativePhoneNumber()); return customers.save(c);
    }
    private String finalCode(Customer c,LocalDate date){
        if(c.getLastName().isBlank()) throw new IllegalArgumentException("Update the customer first and last names before starting incubation.");
        return com.hatchtracker.util.ProgressiveBatchCode.allocate(c.getFirstName(),c.getLastName(),date,batches::existsByBatchCode);
    }
    private void activate(IncubationBatch b,LocalDate date) {
        if(b.getStatus()!=BatchStatus.RECEIVED) throw new ResponseStatusException(HttpStatus.CONFLICT,"Batch already started.");
        if(date.isBefore(b.getReceivedDate())||date.isAfter(today())) throw new IllegalArgumentException("Start date must be between received date and today.");
        if(batches.calculateTotalOccupiedEggs()+b.getTotalEggs()>2000) throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient incubator capacity.");
        if(b.getBatchCode().startsWith("PENDING-")) b.finalizePendingCode(finalCode(b.getCustomer(),date));
        b.setIncubationStartDate(date); b.setOccupiedEggs(b.getTotalEggs()); b.setStatus(BatchStatus.INCUBATING);
    }

    /** Separate physical confirmation; never updates payment, egg counts or the lifecycle status. */
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView placeEggsDown(Long id) {
        UpgradeJournal.actor(); guard();
        var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        if(b.getEggsPlacedDownDate()!=null) return view(b); // safe retry
        b.markEggsPlacedDown(today());
        return publish(batches.saveAndFlush(b));
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView editBatch(Long id, BatchEdit input) {
        if(java.util.Set.of("COLLECT","PARTIAL","DELIVER").contains(input.action())||"PARTIAL".equals(input.paymentStatus())) UpgradeJournal.owner();
        guard();
        IncubationBatch b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        // Payment-only collection, including legacy delivered batches with unpaid bills.
        if("COLLECT".equals(input.action())) {
            Payment payment=payments.findByBatch_Id(id).orElseThrow();
            payment.collect(input.amountReceived(),today(),false);
            payments.saveAndFlush(payment);
            return publish(b);
        }
        if(b.getStatus()==BatchStatus.DELIVERED) throw new ResponseStatusException(HttpStatus.CONFLICT,"Delivered batches cannot be edited.");
        LocalDate date=input.date();
        if(date.isAfter(today())||date.isBefore(b.getReceivedDate())) throw new IllegalArgumentException("Invalid event date.");
        if(input.pricePerEgg()!=null) {Payment existing=payments.findByBatch_Id(id).orElseThrow(); checkRate(input.pricePerEgg(),existing); boolean changed=existing.getPricePerEgg().intValueExact()!=input.pricePerEgg(); boolean custom=changed&&(input.pricePerEgg()!=25&&input.pricePerEgg()!=30 || existing.getPricePerEgg().intValueExact()!=25&&existing.getPricePerEgg().intValueExact()!=30); var before=custom?journal.snapshot(existing):null; existing.changePricePerEgg(input.pricePerEgg()); if(custom){payments.saveAndFlush(existing);journal.payment(existing,"CUSTOM_RATE","Custom rate updated before collection",before);}}
        Payment pay=payments.findByBatch_Id(id).orElseThrow();
        var beforeDeliveryPayment="DELIVER".equals(input.action())&&Boolean.TRUE.equals(input.confirmOutstandingDelivery())?journal.snapshot(pay):null;
        String requested=input.paymentStatus()!=null?input.paymentStatus():input.action();
        if("PARTIAL".equals(requested)) pay.collect(input.amountReceived(),today(),false);
        if("PAID".equals(requested) && pay.getPaymentStatus()!=com.hatchtracker.enums.PaymentStatus.PAID){
            if(pay.getReceivedAmount().signum()>0) UpgradeJournal.owner();
            pay.markAsPaid(today());
        }
        if("PENDING".equals(requested)) pay.markAsPending();
        switch(input.action()) {
            case "PRICE" -> { if(input.pricePerEgg()==null) throw new IllegalArgumentException("Price is required."); }
            case "START" -> activate(b,date);
            case "CANDLE" -> {
                if(b.getStatus()!=BatchStatus.INCUBATING) throw new IllegalArgumentException("Batch must be incubating.");
                if(date.isBefore(b.getIncubationStartDate().plusDays(5))||date.isAfter(b.getIncubationStartDate().plusDays(11))||date.isBefore(b.getIncubationStartDate())||input.count()==null||input.count()<0||input.count()>b.getTotalEggs()||!input.removalConfirmed()) throw new IllegalArgumentException("Candling must be 5–11 days after incubation start. Veined eggs must be between zero and received eggs; confirm removal.");
                candlings.save(new CandlingRecord(b,input.count(),date,null));
                b.setOccupiedEggs(input.count()); b.setStatus(BatchStatus.CANDLED);
            }
            case "HATCH" -> {
                if(b.getStatus()!=BatchStatus.CANDLED) throw new IllegalArgumentException("Record candling first.");
                CandlingRecord c=candlings.findByBatch_Id(id).orElseThrow();
                if(c.getVeinedEggs()==0||date.isBefore(b.getIncubationStartDate().plusDays(19))||date.isBefore(c.getCandlingDate())||input.count()==null||input.count()<0||input.count()>c.getVeinedEggs()) throw new IllegalArgumentException("Hatch counts require veined eggs and are available from Day 19.");
                if(input.removalConfirmed()&&date.isBefore(b.getScheduledHatchingDate()))throw new IllegalArgumentException("Incubator clearance is available from Day 21.");
                hatchings.save(new HatchingRecord(b,input.count(),date,null)); b.setStatus(BatchStatus.HATCHED);
                if(input.removalConfirmed()){b.setOccupiedEggs(0);b.setIncubatorClearedAt(date.atStartOfDay());}
            }
            case "CLEAR" -> {
                if(b.getStatus()!=BatchStatus.HATCHED||candlings.findByBatch_Id(id).orElseThrow().getVeinedEggs()==0||date.isBefore(b.getScheduledHatchingDate())||!input.removalConfirmed()||date.isBefore(hatchings.findByBatch_Id(id).orElseThrow().getHatchingDate())) throw new IllegalArgumentException("Confirm physical clearance after hatching.");
                b.setOccupiedEggs(0); b.setIncubatorClearedAt(date.atStartOfDay());
            }
            case "DELIVER" -> {
                if(b.getStatus()!=BatchStatus.HATCHED||candlings.findByBatch_Id(id).orElseThrow().getVeinedEggs()==0||b.getOccupiedEggs()!=0||input.count()==null) throw new IllegalArgumentException("Clear incubator and enter delivery count first.");
                Payment deliveryPayment=payments.findByBatch_Id(id).orElseThrow();
                boolean onCredit=!deliveryPayment.isSettled();
                if(onCredit){
                    if(!Boolean.TRUE.equals(input.confirmOutstandingDelivery()))throw new IllegalArgumentException("Full payment required unless the owner confirms delivery with outstanding payment.");
                    UpgradeJournal.owner();
                    var status=deliveryPayment.getPaymentStatus();
                    boolean unpaid=status==com.hatchtracker.enums.PaymentStatus.PENDING&&deliveryPayment.getReceivedAmount().signum()==0;
                    boolean partial=status==com.hatchtracker.enums.PaymentStatus.PARTIAL&&deliveryPayment.getReceivedAmount().signum()>0;
                    if((!unpaid&&!partial)||deliveryPayment.getRemainingAmount().signum()<=0)
                        throw new IllegalArgumentException("Delivery with outstanding balance requires a valid pending or partial payment.");
                }
                HatchingRecord h=hatchings.findByBatch_Id(id).orElseThrow();
                if(date.isBefore(b.getIncubationStartDate().plusDays(21))) throw new IllegalArgumentException("Delivery must be at least 21 days after incubation start.");
                DeliveryRecord d=new DeliveryRecord(b); d.markAsDelivered(h.getHatchedChicks(),input.count(),h.getHatchingDate(),date,null); deliveries.save(d); b.setStatus(BatchStatus.DELIVERED);
                if(onCredit){payments.saveAndFlush(deliveryPayment);journal.payment(deliveryPayment,"DELIVERY_WITH_DUE","Owner approved delivery with pending amount INR "+deliveryPayment.getRemainingAmount().toPlainString(),beforeDeliveryPayment);}
            }
            case "PAID", "PARTIAL", "PENDING" -> {}

            default -> throw new IllegalArgumentException("Unknown batch action.");
        }

        batches.saveAndFlush(b); return publish(b);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void seedMirror(){UpgradeJournal.owner(); reconcileMirror();}
    @org.springframework.scheduling.annotation.Scheduled(fixedDelayString="${HT_SHEETS_RECONCILE_MS:86400000}",initialDelayString="${HT_SHEETS_RECONCILE_INITIAL_MS:120000}")
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void reconcileMirror(){if(mirror==null||!mirror.enabled())return; guard(); customers.findAll().forEach(c->mirror.customer(view(c),"UPSERT")); batches.findAll().forEach(b->mirror.batch(view(b),"UPSERT"));}
    private BatchView publish(IncubationBatch b){BatchView result=view(b); if(mirror!=null) mirror.batch(result,"UPSERT"); return result;}
    private void checkRate(Integer rate,Payment previous){
        if(rate==null)return;
        if(rate<1||rate>100000) throw new IllegalArgumentException("Invalid rate.");
        if(previous!=null && previous.getPricePerEgg().intValueExact()==rate)return;
        if(rate!=25 && rate!=30 || (previous!=null && previous.getPricePerEgg().intValueExact()!=25 && previous.getPricePerEgg().intValueExact()!=30)) UpgradeJournal.owner();
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView correctPayment(Long id,PaymentCorrection in){
        UpgradeJournal.owner(); guard(); var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        var p=payments.findByBatch_Id(id).orElseThrow(); String reason=UpgradeJournal.reason(in.reason()); var before=journal.snapshot(p); var previousReceipts=p.getReceipts();
        switch(in.operation()){
            case "CORRECT" -> p.correct(in.pricePerEgg(),in.status(),in.amount(),in.paymentDate());
            case "REFUND" -> p.refund(in.amount(),in.paymentDate());
            case "WAIVE" -> p.waiveAfterRefund(p.getPricePerEgg().intValueExact());
            default -> throw new IllegalArgumentException("Unknown correction operation.");
        }
        if(financeHistory!=null)financeHistory.correction(previousReceipts,p.getReceipts());
        payments.saveAndFlush(p); journal.payment(p,in.operation(),reason,before); return publish(b);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView correctDiscount(Long id,DiscountCorrection in){
        UpgradeJournal.owner(); guard();
        var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        var p=payments.findByBatch_Id(id).orElseThrow();
        String reason=UpgradeJournal.reason(in.reason());
        if(!in.confirmed() || p.getPricePerEgg().multiply(BigDecimal.valueOf(b.getTotalEggs())).compareTo(in.expectedGross())!=0 ||
            p.getDiscountAmount().compareTo(in.expectedDiscount())!=0 || p.getReceivedAmount().compareTo(in.expectedReceived())!=0)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Payment has changed. Refresh and confirm the current bill.");
        var before=journal.snapshot(p);var previous=p.getReceipts();
        String operation=in.discount().signum()==0&&p.getDiscountAmount().signum()>0?"DISCOUNT_REVERSED":"DISCOUNT_UPDATED";
        p.adjustDiscount(in.discount(),in.collection(),in.paymentDate());
        if(financeHistory!=null)financeHistory.correction(previous,p.getReceipts());
        payments.saveAndFlush(p);journal.payment(p,operation,reason,before);return publish(b);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView correctHatch(Long id,HatchCorrection in){
        UpgradeJournal.actor();guard();
        var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        if(b.getStatus()!=BatchStatus.HATCHED&&b.getStatus()!=BatchStatus.DELIVERED)throw new ResponseStatusException(HttpStatus.CONFLICT,"Record hatching first.");
        var h=hatchings.findByBatch_Id(id).orElseThrow();
        var c=candlings.findByBatch_Id(id).orElseThrow();
        var d=deliveries.findByBatch_Id(id).orElse(null);
        int old=h.getHatchedChicks(),corrected=in.hatchedChicks();
        if(old!=in.expectedHatchedChicks())throw new ResponseStatusException(HttpStatus.CONFLICT,"Hatching has changed. Refresh the batch.");
        if(!in.confirmed()||old==corrected||corrected<0||corrected>c.getVeinedEggs()||(d!=null&&corrected<d.getDeliveredChicks()))
            throw new IllegalArgumentException("Corrected hatch must differ and be between delivered chicks and veined eggs.");
        String reason=UpgradeJournal.reason(in.reason());
        h.setHatchedChicks(corrected);hatchings.saveAndFlush(h);
        // Cleared slots and physical delivery are independent of a historical count correction.
        var p=payments.findByBatch_Id(id).orElseThrow();
        journal.hatching(p,old,corrected,reason);
        BatchView result=view(b);if(mirror!=null)mirror.batch(result,"HATCHING_CORRECTED");return result;
    }
    /** Save the live total with compare-and-set protection. No payment or clearance changes. */
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView updateHatchCount(Long id,HatchCountInput input){
        UpgradeJournal.actor();guard();
        var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        if((b.getStatus()!=BatchStatus.CANDLED&&b.getStatus()!=BatchStatus.HATCHED)||today().isBefore(b.getIncubationStartDate().plusDays(19)))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Hatch counting is available from Day 19 until delivery.");
        var c=candlings.findByBatch_Id(id).orElseThrow();
        if(c.getVeinedEggs()==0||input.count()>c.getVeinedEggs())throw new IllegalArgumentException("Hatch count must be between zero and the positive veined egg count.");
        var h=hatchings.findByBatch_Id(id).orElse(null);
        Integer previous=h==null?null:h.getHatchedChicks();
        if(!Objects.equals(previous,input.expectedCount()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Hatch count changed. Refresh before retrying.");
        if(h==null){
            if(b.getStatus()!=BatchStatus.CANDLED)throw new ResponseStatusException(HttpStatus.CONFLICT,"Hatching record missing.");
            hatchings.saveAndFlush(new HatchingRecord(b,input.count(),today(),null));
            b.setStatus(BatchStatus.HATCHED);batches.saveAndFlush(b);
        }else if(previous!=input.count().intValue()){
            h.setHatchedChicks(input.count());hatchings.saveAndFlush(h);
            journal.hatching(payments.findByBatch_Id(id).orElseThrow(),previous,input.count(),"Live hatch count updated");
        }
        return publish(b);
    }
    public Object hatchAudit(Long id){UpgradeJournal.actor();if(!batches.existsById(id))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found.");return journal.hatchAudit(id);}
    public Object paymentAudit(Long id){UpgradeJournal.owner(); return journal.paymentAudit(id);}
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView correctDates(Long id,DateCorrection in){
        UpgradeJournal.actor(); guard(); var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        LocalDate received=in.receivedDate(),start=in.incubationStartDate();
        if(received.isAfter(today()) || (start!=null && (start.isBefore(received)||start.isAfter(today())))) throw new IllegalArgumentException("Invalid batch dates.");
        if((b.getStatus()==BatchStatus.RECEIVED)!=(start==null)) throw new IllegalArgumentException("Use Start incubation to start a received batch.");
        var c=candlings.findByBatch_Id(id).orElse(null); var h=hatchings.findByBatch_Id(id).orElse(null); var d=deliveries.findByBatch_Id(id).orElse(null);
        if(c!=null && (start==null || c.getCandlingDate().isBefore(start.plusDays(5)) || c.getCandlingDate().isAfter(start.plusDays(11)))) throw new IllegalArgumentException("Corrected start conflicts with recorded candling.");
        if(b.getEggsPlacedDownDate()!=null && (start==null || b.getEggsPlacedDownDate().isBefore(start.plusDays(19)))) throw new IllegalArgumentException("Corrected start conflicts with recorded Day 19 egg placement.");
        if(h!=null && (start==null || h.getHatchingDate().isBefore(start.plusDays(19)))) throw new IllegalArgumentException("Corrected start conflicts with recorded hatching.");
        if(d!=null && (start==null || d.getDeliveryDate().isBefore(start.plusDays(21)))) throw new IllegalArgumentException("Corrected start conflicts with recorded delivery.");
        if(b.getIncubatorClearedAt()!=null && start!=null && b.getIncubatorClearedAt().toLocalDate().isBefore(start.plusDays(21))) throw new IllegalArgumentException("Corrected start conflicts with clearance.");
        int oldEggs=b.getTotalEggs(), newEggs=in.totalEggs()==null?oldEggs:in.totalEggs();
        boolean eggsChanged=oldEggs!=newEggs;
        int oldOccupied=b.getOccupiedEggs(), newOccupied=oldOccupied;
        if(eggsChanged){
            UpgradeJournal.owner();
            if(newEggs<1||newEggs>2000) throw new IllegalArgumentException("Egg count must be between 1 and 2000.");
            if(c!=null && newEggs<c.getVeinedEggs() || h!=null && newEggs<h.getHatchedChicks() || d!=null && newEggs<d.getDeliveredChicks())
                throw new IllegalArgumentException("Corrected eggs cannot be below existing candling, hatching or delivery results.");
            if(b.getStatus()==BatchStatus.INCUBATING) newOccupied=newEggs;
            if(newOccupied>newEggs) throw new IllegalArgumentException("Corrected eggs cannot be below occupied slots.");
            if(newOccupied>oldOccupied && batches.calculateTotalOccupiedEggs()-oldOccupied+newOccupied>2000)
                throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient incubator capacity for corrected eggs.");
        }
        String reason=UpgradeJournal.reason(in.reason());
        String oldCode=b.getBatchCode(), newCode=oldCode;
        if(start!=null && !Objects.equals(start,b.getIncubationStartDate())) {
            newCode=com.hatchtracker.util.ProgressiveBatchCode.redate(oldCode,b.getCustomer().getFirstName(),b.getCustomer().getLastName(),start,batches::existsByBatchCode);
            if(!oldCode.equals(newCode)) {
                reason=UpgradeJournal.reason(reason+" | Batch code: "+oldCode+" -> "+newCode);
            }
        }
        var p=payments.findByBatch_Id(id).orElseThrow();
        var before=eggsChanged?journal.snapshot(p):null;
        p.correctBillingDate(received);
        if(eggsChanged) p.correctEggCount(newEggs);
        if(!Objects.equals(received,b.getReceivedDate())||!Objects.equals(start,b.getIncubationStartDate()))
            journal.dates(id,b.getReceivedDate(),received,b.getIncubationStartDate(),start,reason);
        if(!oldCode.equals(newCode)) b.correctStartedCode(newCode);
        b.setReceivedDate(received); b.setIncubationStartDate(start);
        if(eggsChanged){b.setTotalEggs(newEggs);b.setOccupiedEggs(newOccupied);}
        batches.saveAndFlush(b); payments.saveAndFlush(p);
        if(eggsChanged) journal.payment(p,"BATCH_EGGS",reason,before);
        return publish(b);
    }
    /** Correct the existing candling record without changing billing, dates or batch status. */
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView correctCandling(Long id,CandlingCorrection in){
        UpgradeJournal.actor(); guard();
        var b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        if(in==null||in.expectedVeinedEggs()==null||in.veinedEggs()==null||!in.confirmed())
            throw new IllegalArgumentException("Confirm the corrected physical egg count.");
        String reason=UpgradeJournal.reason(in.reason());
        var c=candlings.findByBatch_Id(id).orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT,"Record candling before making a correction."));
        int old=c.getVeinedEggs(), corrected=in.veinedEggs(), oldOccupied=b.getOccupiedEggs();
        if(old!=in.expectedVeinedEggs()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Candling has changed. Close this form and refresh the batch.");
        var h=hatchings.findByBatch_Id(id).orElse(null);
        if((b.getStatus()==BatchStatus.HATCHED||b.getStatus()==BatchStatus.DELIVERED)&&h==null)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Recorded hatching result is missing. Review the batch before correcting.");
        int occupied=CandlingCorrectionPolicy.occupied(b.getStatus(),b.getIncubatorClearedAt()!=null,b.getTotalEggs(),old,corrected,h==null?null:h.getHatchedChicks(),oldOccupied);
        if(occupied>oldOccupied && batches.calculateTotalOccupiedEggs()-oldOccupied+occupied>2000)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient incubator capacity for corrected eggs.");
        c.setVeinedEggs(corrected);
        b.setOccupiedEggs(occupied);
        candlings.saveAndFlush(c);
        batches.saveAndFlush(b);
        journal.candling(id,old,corrected,oldOccupied,occupied,reason);
        BatchView result=view(b);
        if(mirror!=null) mirror.batch(result,"CANDLING_CORRECTED");
        return result;
    }
    public Object candlingAudit(Long id){
        UpgradeJournal.actor();
        if(!batches.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found.");
        return journal.candlingAudit(id);
    }
    private void removeBatch(IncubationBatch b, boolean confirmed) {
        if (b.getOccupiedEggs()>0 && !confirmed) throw new ResponseStatusException(HttpStatus.CONFLICT,"Confirm physical removal before deleting occupied batches.");
        Long id=b.getId();
        if(financeHistory!=null)payments.findByBatch_Id(id).ifPresent(financeHistory::deletion);
        if(mirror!=null) mirror.batch(view(b),"DELETED");
        videos.findByBatch_Id(id).ifPresent(v->{cloudVideo.cleanup(v.getPublicId(),true); videos.delete(v);});
        deliveries.findByBatch_Id(id).ifPresent(d->{cloudVideo.cleanupPhoto(d.getPhotoPublicId(),true);deliveries.delete(d);});
        hatchings.findByBatch_Id(id).ifPresent(hatchings::delete);
        candlings.findByBatch_Id(id).ifPresent(candlings::delete);
        payments.findByBatch_Id(id).ifPresent(payments::delete);
        videos.flush(); deliveries.flush(); hatchings.flush(); candlings.flush(); payments.flush();
        batches.delete(b); batches.flush();
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void deleteBatch(Long id, boolean confirmed) {
        guard(); removeBatch(batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found.")),confirmed);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void deleteCustomer(Long id, boolean confirmed) {
        guard(); Customer c=customer(id);
        var owned=batches.findByCustomer_IdOrderByReceivedDateDesc(id);
        if (!confirmed && owned.stream().anyMatch(b->b.getOccupiedEggs()>0)) throw new ResponseStatusException(HttpStatus.CONFLICT,"Confirm physical removal of all occupied batches.");
        if(financeHistory!=null)for(var b:owned)payments.findByBatch_Id(b.getId()).ifPresent(financeHistory::deletion);
        for (var b:owned) removeBatch(b,confirmed);
        if(mirror!=null) mirror.customer(view(c),"DELETED"); customers.delete(c); customers.flush();
    }
}


