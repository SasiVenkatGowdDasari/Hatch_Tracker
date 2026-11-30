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
    public record CustomerView(Long id,String name,String village,String phoneNumber,String firstName,String lastName) {}
    public record BatchView(Long id,String batchCode,CustomerView customer,int totalEggs,int occupiedEggs,
        LocalDate receivedDate,LocalDate incubationStartDate,LocalDate scheduledCandlingDate,
        LocalDate scheduledHatchingDate,BatchStatus status,BigDecimal totalAmount,BigDecimal pricePerEgg,String paymentStatus,Integer veinedEggs,Integer hatchedChicks,BigDecimal hatchRate,Integer deliveredChicks,LocalDate paidDate,LocalDate candlingDate,LocalDate hatchingDate,LocalDate deliveryDate,boolean feedbackAvailable,String feedbackVideoUrl,String feedbackThumbnailUrl, BigDecimal receivedAmount, BigDecimal remainingAmount, List<Payment.Receipt> receipts) {}
    public record Capacity(int maximum,long occupied,long available) {}
    private CustomerView view(Customer c) { return new CustomerView(c.getId(),c.getName(),c.getVillage(),c.getPhoneNumber(),c.getFirstName(),c.getLastName()); }
    private BatchView view(IncubationBatch b) {
        Payment p=payments.findByBatch_Id(b.getId()).orElse(null);
        CandlingRecord c=candlings.findByBatch_Id(b.getId()).orElse(null);
        HatchingRecord h=hatchings.findByBatch_Id(b.getId()).orElse(null);
        DeliveryRecord d=deliveries.findByBatch_Id(b.getId()).orElse(null);
        FeedbackVideo video=videos.findByBatch_Id(b.getId()).orElse(null);
        return new BatchView(b.getId(),b.getBatchCode(),view(b.getCustomer()),b.getTotalEggs(),b.getOccupiedEggs(),b.getReceivedDate(),b.getIncubationStartDate(),b.getScheduledCandlingDate(),b.getScheduledHatchingDate(),b.getStatus(),p==null?null:p.getTotalAmount(),p==null?null:p.getPricePerEgg(),p==null?null:p.getPaymentStatus().name(),c==null?null:c.getVeinedEggs(),h==null?null:h.getHatchedChicks(),c==null||h==null?null:com.hatchtracker.util.HatchRateCalculator.calculateHatchRate(c.getVeinedEggs(),h.getHatchedChicks()),d==null?null:d.getDeliveredChicks(),p==null?null:p.getPaidDate(),c==null?null:c.getCandlingDate(),h==null?null:h.getHatchingDate(),d==null?null:d.getDeliveryDate(),video!=null,null,null,p==null?null:p.getReceivedAmount(),p==null?null:p.getRemainingAmount(),p==null?List.of():p.getReceipts());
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
                case CANDLED -> { active++; action="HATCH"; due=b.getScheduledHatchingDate(); count=candlings.findByBatch_Id(b.getId()).orElseThrow().getVeinedEggs(); }
                case HATCHED -> { var h=hatchings.findByBatch_Id(b.getId()).orElseThrow(); action=b.getOccupiedEggs()>0?"CLEAR":"DELIVER"; due=h.getHatchingDate(); count=h.getHatchedChicks(); }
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
        guard(); Customer c=customer(id); String oldName=c.getName(), oldVillage=c.getVillage(); applyNames(c,input); c.setVillage(input.village().trim()); c.setPhoneNumber(input.phoneNumber());
        if(!java.util.Objects.equals(oldName,c.getName())||!java.util.Objects.equals(oldVillage,c.getVillage())) for(var batch:batches.findByCustomer_IdOrderByReceivedDateDesc(id)) hatchings.findByBatch_Id(batch.getId()).ifPresent(h->h.setPublicIdentityConsent(false));
        return view(customers.save(c));
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView create(BatchInput input) {
        guard();
        if(input.totalEggs()>capacity().available()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient incubator capacity.");
        if(input.receivedDate().isAfter(today())) throw new IllegalArgumentException("Received date cannot be in the future.");
        if((input.customerId()==null)==(input.customer()==null)) throw new IllegalArgumentException("Select an existing customer or enter a new customer.");
        Customer c=input.customerId()!=null?customer(input.customerId()):newCustomer(input.customer());
        String code=null;
        for(int i=0;i<30;i++) { String candidate="PENDING-"+java.util.UUID.randomUUID().toString().substring(0,12); if(!batches.existsByBatchCode(candidate)){code=candidate;break;} }
        if(code==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"Unable to allocate batch code. Try again.");
        IncubationBatch b=new IncubationBatch(c,code,input.totalEggs(),input.receivedDate());
        if(input.incubationStartDate()!=null) activate(b,input.incubationStartDate());
        batches.saveAndFlush(b); Payment payment=new Payment(b,input.receivedDate()); if(input.pricePerEgg()!=null) payment.changePricePerEgg(input.pricePerEgg()); if("PAID".equals(input.paymentStatus())) payment.markAsPaid(today()); if("PARTIAL".equals(input.paymentStatus())) payment.collect(input.amountReceived(),today(),false); payments.saveAndFlush(payment); return view(b);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView start(Long id,LocalDate date) {
        guard(); IncubationBatch b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        activate(b,date); return view(batches.saveAndFlush(b));
    }
    private void applyNames(Customer c, CustomerInput input) {
        String first=input.firstName()==null?(input.name()==null?"":input.name().strip()):input.firstName().strip();
        String last=input.lastName()==null?"":input.lastName().strip();
        if(first.isBlank() || (input.firstName()!=null && last.isBlank()) || (first+" "+last).trim().length()>100) throw new IllegalArgumentException("Enter first and last names, combined maximum 100 characters.");
        c.setNames(first,last);
    }
    private Customer newCustomer(CustomerInput input){
        Customer c=new Customer("",input.phoneNumber(),input.village().trim()); applyNames(c,input); return customers.save(c);
    }
    private String finalCode(Customer c,LocalDate date){
        if(c.getLastName().isBlank()) throw new IllegalArgumentException("Update the customer first and last names before starting incubation.");
        String base=(c.getLastName().substring(0,1)+c.getFirstName().substring(0,1)).toUpperCase(java.util.Locale.ROOT)+" - "+date.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yy"));
        for(int i=1;i<=9999;i++){String candidate=i==1?base:base+String.format(java.util.Locale.ROOT,"-%02d",i); if(!batches.existsByBatchCode(candidate)) return candidate;}
        throw new IllegalArgumentException("No batch code available for these initials and date.");
    }
    private void activate(IncubationBatch b,LocalDate date) {
        if(b.getStatus()!=BatchStatus.RECEIVED) throw new ResponseStatusException(HttpStatus.CONFLICT,"Batch already started.");
        if(date.isBefore(b.getReceivedDate())||date.isAfter(today())) throw new IllegalArgumentException("Start date must be between received date and today.");
        if(batches.calculateTotalOccupiedEggs()+b.getTotalEggs()>2000) throw new ResponseStatusException(HttpStatus.CONFLICT,"Insufficient incubator capacity.");
        if(b.getBatchCode().startsWith("PENDING-")) b.finalizePendingCode(finalCode(b.getCustomer(),date));
        b.setIncubationStartDate(date); b.setOccupiedEggs(b.getTotalEggs()); b.setStatus(BatchStatus.INCUBATING);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public BatchView editBatch(Long id, BatchEdit input) {
        guard();
        IncubationBatch b=batches.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Batch not found."));
        // Payment-only collection, including legacy delivered batches with unpaid bills.
        if("COLLECT".equals(input.action())) {
            Payment payment=payments.findByBatch_Id(id).orElseThrow();
            payment.collect(input.amountReceived(),today(),false);
            payments.saveAndFlush(payment);
            return view(b);
        }
        if(b.getStatus()==BatchStatus.DELIVERED) throw new ResponseStatusException(HttpStatus.CONFLICT,"Delivered batches cannot be edited.");
        LocalDate date=input.date();
        if(date.isAfter(today())||date.isBefore(b.getReceivedDate())) throw new IllegalArgumentException("Invalid event date.");
        if(input.pricePerEgg()!=null) payments.findByBatch_Id(id).orElseThrow().changePricePerEgg(input.pricePerEgg());
        Payment pay=payments.findByBatch_Id(id).orElseThrow();
        String requested=input.paymentStatus()!=null?input.paymentStatus():input.action();
        if("PARTIAL".equals(requested)) pay.collect(input.amountReceived(),today(),false);
        if("PAID".equals(requested) && pay.getPaymentStatus()!=com.hatchtracker.enums.PaymentStatus.PAID) pay.markAsPaid(today());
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
                if(date.isBefore(b.getScheduledHatchingDate())||date.isBefore(c.getCandlingDate())||input.count()==null||input.count()<0||input.count()>c.getVeinedEggs()) throw new IllegalArgumentException("Invalid Day 21 result.");
                hatchings.save(new HatchingRecord(b,input.count(),date,null)); b.setStatus(BatchStatus.HATCHED);
                if(input.removalConfirmed()){b.setOccupiedEggs(0);b.setIncubatorClearedAt(date.atStartOfDay());}
            }
            case "CLEAR" -> {
                if(b.getStatus()!=BatchStatus.HATCHED||!input.removalConfirmed()||date.isBefore(hatchings.findByBatch_Id(id).orElseThrow().getHatchingDate())) throw new IllegalArgumentException("Confirm physical clearance after hatching.");
                b.setOccupiedEggs(0); b.setIncubatorClearedAt(date.atStartOfDay());
            }
            case "DELIVER" -> {
                if(b.getStatus()!=BatchStatus.HATCHED||b.getOccupiedEggs()!=0||input.count()==null) throw new IllegalArgumentException("Clear incubator and enter delivery count first.");
                Payment deliveryPayment=payments.findByBatch_Id(id).orElseThrow();
                if(deliveryPayment.getPaymentStatus()!=com.hatchtracker.enums.PaymentStatus.PAID || deliveryPayment.getPaidDate()==null) throw new IllegalArgumentException("Collect the full payment before recording delivery.");
                HatchingRecord h=hatchings.findByBatch_Id(id).orElseThrow();
                if(date.isBefore(b.getIncubationStartDate().plusDays(21))) throw new IllegalArgumentException("Delivery must be at least 21 days after incubation start.");
                DeliveryRecord d=new DeliveryRecord(b); d.markAsDelivered(h.getHatchedChicks(),input.count(),h.getHatchingDate(),date,null); deliveries.save(d); b.setStatus(BatchStatus.DELIVERED);
            }
            case "PAID", "PARTIAL", "PENDING" -> {}

            default -> throw new IllegalArgumentException("Unknown batch action.");
        }

        batches.saveAndFlush(b); return view(b);
    }
    private void removeBatch(IncubationBatch b, boolean confirmed) {
        if (b.getOccupiedEggs()>0 && !confirmed) throw new ResponseStatusException(HttpStatus.CONFLICT,"Confirm physical removal before deleting occupied batches.");
        Long id=b.getId();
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
        for (var b:owned) removeBatch(b,confirmed);
        customers.delete(c); customers.flush();
    }
}
