package com.hatchtracker.controller;

import com.hatchtracker.repository.PaymentRepository;
import com.hatchtracker.enums.PaymentStatus;
import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/payments")
public class PaymentOverviewController {
    private final PaymentRepository payments;
    public PaymentOverviewController(PaymentRepository payments) { this.payments = payments; }
    public record Row(Long customerId, Long batchId, String batchCode, String name, String village, String phoneNumber, int eggs, BigDecimal pricePerEgg, BigDecimal amount, PaymentStatus status, LocalDate billingDate, LocalDate paidDate, LocalDate receivedDate, BigDecimal receivedAmount, BigDecimal remainingAmount, BigDecimal waivedAmount) { public BigDecimal getDiscountAmount(){return status==PaymentStatus.WAIVED?BigDecimal.ZERO:waivedAmount;} }
    public record Overview(int year, int month, int currentYear, int currentMonth, long receivedEggs, BigDecimal billed, BigDecimal paid, BigDecimal pending, BigDecimal collections, BigDecimal outstanding, BigDecimal overallIncome, List<Row> bills, List<Row> collectionRecords, List<Row> pendingBatches, BigDecimal waivedAmount) { public BigDecimal getDiscounts(){return bills.stream().map(Row::getDiscountAmount).reduce(BigDecimal.ZERO,BigDecimal::add);} }
    @GetMapping("/overview")
    @Transactional(readOnly=true)
    public Overview overview(@RequestParam(required=false) Integer year, @RequestParam(required=false) Integer month) {
        YearMonth now=YearMonth.now(ZoneId.of("Asia/Kolkata"));
        int y=year==null?now.getYear():year, m=month==null?now.getMonthValue():month;
        if(y<1900 || y>now.getYear() || m<1 || m>12 || (y==now.getYear() && m>now.getMonthValue())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid billing month.");
        LocalDate start=YearMonth.of(y,m).atDay(1), end=start.plusMonths(1);
        var all=payments.findAllForOverview();
        List<Row> bills=all.stream().filter(p->!p.getBillingDate().isBefore(start)&&p.getBillingDate().isBefore(end)).map(this::row).sorted(java.util.Comparator.comparing(Row::billingDate).reversed()).toList();
        List<Row> collected=all.stream().flatMap(p->p.getReceipts().stream().filter(r->!r.getDate().isBefore(start)&&r.getDate().isBefore(end)).map(r->receiptRow(p,r))).sorted(java.util.Comparator.comparing(Row::paidDate).reversed()).toList();
        BigDecimal paid=bills.stream().map(Row::receivedAmount).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal billed=sum(bills);
        return new Overview(y,m,now.getYear(),now.getMonthValue(),bills.stream().mapToLong(Row::eggs).sum(),billed,paid,billed.subtract(paid),sum(collected),all.stream().map(com.hatchtracker.entity.Payment::getRemainingAmount).reduce(BigDecimal.ZERO,BigDecimal::add),all.stream().map(com.hatchtracker.entity.Payment::getReceivedAmount).reduce(BigDecimal.ZERO,BigDecimal::add),bills,collected,all.stream().filter(p->p.getRemainingAmount().signum()>0).map(this::row).sorted(java.util.Comparator.comparing(Row::billingDate).reversed()).toList(),bills.stream().filter(r->r.status()==PaymentStatus.WAIVED).map(Row::waivedAmount).reduce(BigDecimal.ZERO,BigDecimal::add));
    }
    private BigDecimal sum(List<Row> rows) { return rows.stream().map(Row::amount).reduce(BigDecimal.ZERO,BigDecimal::add); }
    private Row receiptRow(com.hatchtracker.entity.Payment p, com.hatchtracker.entity.Payment.Receipt receipt) {
        Row r=row(p); return new Row(r.customerId(),r.batchId(),r.batchCode(),r.name(),r.village(),r.phoneNumber(),r.eggs(),r.pricePerEgg(),receipt.getAmount(),r.status(),r.billingDate(),receipt.getDate(),r.receivedDate(),r.receivedAmount(),r.remainingAmount(),r.waivedAmount());
    }
    private Row row(com.hatchtracker.entity.Payment p) {
        var b=p.getBatch(); var c=b.getCustomer();
        return new Row(c.getId(),b.getId(),b.getBatchCode(),c.getName(),c.getVillage(),c.getPhoneNumber(),b.getTotalEggs(),p.getPricePerEgg(),p.getTotalAmount(),p.getPaymentStatus(),p.getBillingDate(),p.getPaidDate(),b.getReceivedDate(),p.getReceivedAmount(),p.getRemainingAmount(),p.getWaivedAmount());
    }
}

