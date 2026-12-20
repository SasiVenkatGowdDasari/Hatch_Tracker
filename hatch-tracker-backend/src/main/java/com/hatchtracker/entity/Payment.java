
package com.hatchtracker.entity;

import com.hatchtracker.enums.PaymentStatus;
import com.hatchtracker.util.PaymentCalculator;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "payments",
    indexes = {
        @Index(
            name = "idx_payment_status",
            columnList = "payment_status"
        ),
        @Index(
            name = "idx_billing_date",
            columnList = "billing_date"
        ),
        @Index(
            name = "idx_paid_date",
            columnList = "paid_date"
        )
    }
)
public class Payment {

    // Primary Key

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "payment_id")
    private Long id;


    // Incubation Batch Relationship

    @OneToOne(
        fetch = FetchType.LAZY,
        optional = false
    )
    @JoinColumn(
        name = "batch_id",
        nullable = false,
        unique = true,
        updatable = false
    )
    private IncubationBatch batch;


    // Price Per Egg

    @NotNull
    @DecimalMin("0.01")
    @Column(
        name = "price_per_egg",
        precision = 10,
        scale = 2,
        nullable = false
    )
    private BigDecimal pricePerEgg =
        PaymentCalculator.PRICE_PER_EGG;


    // Total Amount

    @NotNull
    @DecimalMin("0.00")
    @Column(
        name = "total_amount",
        precision = 15,
        scale = 2,
        nullable = false
    )
    private BigDecimal totalAmount;
    @Column(name="waived_amount", precision=15, scale=2, nullable=false)
    private BigDecimal waivedAmount=BigDecimal.ZERO.setScale(2);
    public BigDecimal getWaivedAmount(){return waivedAmount;}
    public BigDecimal getDiscountAmount(){return paymentStatus==PaymentStatus.WAIVED?BigDecimal.ZERO.setScale(2):waivedAmount;}
    /** Set the absolute discount and optionally record an actual new receipt. Discounts are not cash. */
    public void adjustDiscount(BigDecimal discount,BigDecimal collection,LocalDate date){
        whole(discount); whole(collection);
        if(paymentStatus==PaymentStatus.WAIVED) throw new IllegalArgumentException("Reverse free service using payment correction first.");
        BigDecimal gross=pricePerEgg.multiply(BigDecimal.valueOf(batch.getTotalEggs())).setScale(2);
        BigDecimal net=getReceivedAmount(), payable=gross.subtract(discount);
        if(discount.compareTo(gross)>=0) throw new IllegalArgumentException("Discount must be below the gross bill. Use free service for a full waiver.");
        if(net.add(collection).compareTo(payable)>0) throw new IllegalArgumentException("Discount and collection cannot exceed the amount payable. Refund excess collections first.");
        if(discount.compareTo(getDiscountAmount())==0 && collection.signum()==0) throw new IllegalArgumentException("No payment or discount change.");
        if(collection.signum()>0) validDate(date);
        var previous=getReceipts();
        if(receipts.isEmpty()&&!previous.isEmpty()) receipts.addAll(previous);
        if(collection.signum()>0) receipts.add(new Receipt(collection,date));
        waivedAmount=discount.setScale(2); totalAmount=payable.setScale(2);
        refreshSettlement(net.add(collection));
    }
    private void refreshSettlement(BigDecimal net){
        if(net.compareTo(totalAmount)==0){
            paymentStatus=PaymentStatus.PAID;
            paidDate=receipts.stream().map(Receipt::getDate).max(LocalDate::compareTo).orElseThrow();
        }else{
            paymentStatus=net.signum()==0?PaymentStatus.PENDING:PaymentStatus.PARTIAL;
            paidDate=null;
        }
    }
    public boolean isSettled(){return paymentStatus==PaymentStatus.WAIVED || (paymentStatus==PaymentStatus.PAID && paidDate!=null);}
    private static void validRate(int rate){if(rate<1 || rate>100000) throw new IllegalArgumentException("Price must be 1 to 100000 whole rupees per egg.");}
    private void validDate(LocalDate date){if(date==null || date.isBefore(billingDate) || date.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")))) throw new IllegalArgumentException("Invalid payment date.");}
    private static void whole(BigDecimal value){if(value==null || value.signum()<0 || value.stripTrailingZeros().scale()>0) throw new IllegalArgumentException("Enter a non-negative whole rupee amount.");}
    // Owner-only service must check authorization and record an audit snapshot.
    public void correct(int rate, PaymentStatus target, BigDecimal amount, LocalDate date){
        validRate(rate); whole(amount);
        if(target==null) throw new IllegalArgumentException("Payment status is required.");
        BigDecimal gross=BigDecimal.valueOf(rate).multiply(BigDecimal.valueOf(batch.getTotalEggs())).setScale(2);
        BigDecimal discount=target==PaymentStatus.WAIVED?gross:getDiscountAmount();
        BigDecimal payable=gross.subtract(discount);
        if((target!=PaymentStatus.WAIVED && payable.signum()<=0) || amount.compareTo(payable)>0 || ((target==PaymentStatus.PENDING || target==PaymentStatus.WAIVED) && amount.signum()!=0) || (target==PaymentStatus.PAID && amount.compareTo(payable)!=0) || (target==PaymentStatus.PARTIAL && (amount.signum()<=0 || amount.compareTo(payable)>=0))) throw new IllegalArgumentException("Amount does not match selected status.");
        if(amount.signum()>0) validDate(date);
        // An entry correction replaces the effective ledger. The audit keeps the original ledger.
        receipts.clear();
        pricePerEgg=BigDecimal.valueOf(rate).setScale(2);
        waivedAmount=discount;
        totalAmount=gross.subtract(waivedAmount);
        if(amount.signum()>0) receipts.add(new Receipt(amount,date));
        paymentStatus=target; paidDate=target==PaymentStatus.PAID?date:null;
    }
    public void refund(BigDecimal amount, LocalDate date){
        whole(amount); validDate(date);
        if(amount.signum()==0 || amount.compareTo(getReceivedAmount())>0) throw new IllegalArgumentException("Refund must not exceed net collected amount.");
        var old=getReceipts();
        if(old.stream().anyMatch(r->date.isBefore(r.getDate()))) throw new IllegalArgumentException("Refund cannot precede a recorded collection.");
        if(receipts.isEmpty()) receipts.addAll(old);
        receipts.add(new Receipt(amount,date,"REFUND"));
        BigDecimal net=getReceivedAmount();
        paidDate=null; paymentStatus=net.signum()==0?PaymentStatus.PENDING:PaymentStatus.PARTIAL;
    }
    public void waiveAfterRefund(int rate){
        validRate(rate);
        if(getReceivedAmount().signum()!=0) throw new IllegalArgumentException("Record actual refunds before waiving collected money, or use an entry correction for an error.");
        pricePerEgg=BigDecimal.valueOf(rate).setScale(2);
        waivedAmount=pricePerEgg.multiply(BigDecimal.valueOf(batch.getTotalEggs())).setScale(2);
        totalAmount=BigDecimal.ZERO.setScale(2); paymentStatus=PaymentStatus.WAIVED; paidDate=null;
    }
    /** Correct an egg count without inventing, deleting or redating cash movements. */
    public void correctEggCount(int correctedEggs){
        if(correctedEggs<1 || correctedEggs>2000) throw new IllegalArgumentException("Egg count must be between 1 and 2000.");
        BigDecimal gross=pricePerEgg.multiply(BigDecimal.valueOf(correctedEggs)).setScale(2);
        var previous=getReceipts();
        BigDecimal net=getReceivedAmount();
        if(net.signum()<0 || net.compareTo(gross.subtract(getDiscountAmount()))>0 || (paymentStatus!=PaymentStatus.WAIVED && gross.compareTo(getDiscountAmount())<=0)) throw new IllegalArgumentException("The corrected bill is below money already collected. Record the actual refund or correct an erroneous payment first.");
        if(paymentStatus==PaymentStatus.WAIVED){
            if(net.signum()!=0) throw new IllegalArgumentException("A waived bill must have zero net collections.");
            waivedAmount=gross; totalAmount=BigDecimal.ZERO.setScale(2); paidDate=null;
            return;
        }
        // Legacy PAID rows may synthesize a receipt from totalAmount and paidDate.
        // Materialize that original amount before changing the total.
        if(receipts.isEmpty() && !previous.isEmpty()) receipts.addAll(previous);
        totalAmount=gross.subtract(waivedAmount);
        refreshSettlement(net);
    }
    public void correctBillingDate(LocalDate date){
        if(date==null || date.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))) || getReceipts().stream().anyMatch(r->r.getDate().isBefore(date))) throw new IllegalArgumentException("Received date conflicts with recorded payments.");
        billingDate=date;
    }


    // Payment Status

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(
        name = "payment_status",
        nullable = false,
        length = 20
    )
    private PaymentStatus paymentStatus =
        PaymentStatus.PENDING;


    // Billing Date

    @NotNull
    @Column(
        name = "billing_date",
        nullable = false
    )
    private LocalDate billingDate;


    // Actual Payment Date

    @Column(name = "paid_date")
    private LocalDate paidDate;


    // Optional Notes

    @Size(max = 500)
    @Column(length = 500)
    private String notes;


    // Audit Fields

    @Column(
        name = "created_at",
        nullable = false,
        updatable = false
    )
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;


    // Concurrent Update Protection

    @Version
    @Column(nullable = false)
    private Long version;


    // Default Constructor

    public Payment() {
    }


    // Parameterized Constructor

    public Payment(
        IncubationBatch batch,
        LocalDate billingDate
    ) {

        if (batch == null) {
            throw new IllegalArgumentException(
                "Incubation batch is required"
            );
        }

        this.batch = batch;
        this.billingDate = billingDate;

        this.pricePerEgg =
            PaymentCalculator.PRICE_PER_EGG;

        this.paymentStatus =
            PaymentStatus.PENDING;

        this.totalAmount =
            PaymentCalculator.calculateTotalAmount(
                batch.getTotalEggs(),
                this.pricePerEgg
            );
    }


    public void changePricePerEgg(int rate) {
        validRate(rate);
        BigDecimal selected = BigDecimal.valueOf(rate).setScale(2);
        if (selected.compareTo(pricePerEgg) == 0) return;
        if (paymentStatus != PaymentStatus.PENDING || getDiscountAmount().signum()>0) {
            throw new IllegalArgumentException("Price cannot change after collection.");
        }
        pricePerEgg = selected;
        recalculateTotalAmount();
    }

    @ElementCollection
    @CollectionTable(name="payment_transactions", joinColumns=@JoinColumn(name="payment_id"))
    @OrderColumn(name="receipt_index")
    private java.util.List<Receipt> receipts = new java.util.ArrayList<>();

    @Embeddable
    public static class Receipt {
        @Column(name="amount", precision=15, scale=2, nullable=false)
        private BigDecimal amount;
        @Column(name="collection_date", nullable=false)
        private LocalDate date;
        @Column(name="entry_type", length=16, nullable=false)
        private String entryType="COLLECTION";
        protected Receipt() {}
        public Receipt(BigDecimal amount, LocalDate date) { this.amount=amount; this.date=date; }
        public Receipt(BigDecimal amount, LocalDate date,String type){this(amount,date);this.entryType=type;}
        public BigDecimal getAmount(){return "REFUND".equals(entryType)?amount.negate():amount;}
        public String getEntryType(){return entryType;}
        public LocalDate getDate(){return date;}
    }
    public java.util.List<Receipt> getReceipts() {
        if(receipts.isEmpty() && paymentStatus==PaymentStatus.PAID)
            return java.util.List.of(new Receipt(totalAmount,paidDate));
        return java.util.List.copyOf(receipts);
    }
    public BigDecimal getReceivedAmount(){return getReceipts().stream().map(Receipt::getAmount).reduce(BigDecimal.ZERO,BigDecimal::add);}
    public BigDecimal getRemainingAmount(){return totalAmount.subtract(getReceivedAmount());}
    public void collect(BigDecimal amount, LocalDate date, boolean full) {
        if(isSettled()) throw new IllegalArgumentException("Payment already settled.");
        if(date==null || date.isBefore(billingDate) || date.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")))) throw new IllegalArgumentException("Invalid collection date.");
        if(amount==null || amount.stripTrailingZeros().scale()>0 || amount.signum()<=0) throw new IllegalArgumentException("Payment amount must be a positive whole number of rupees.");
        if(amount.compareTo(getRemainingAmount())>0) throw new IllegalArgumentException("Payment amount cannot exceed remaining balance: " + getRemainingAmount());
        full = amount.compareTo(getRemainingAmount())==0;
        receipts.add(new Receipt(amount,date));
        paymentStatus=full?PaymentStatus.PAID:PaymentStatus.PARTIAL;
        paidDate=full?date:null;
    }
    // Mark Payment as Paid

    public void markAsPaid(LocalDate paidDate) {

        if (paidDate == null) {
            throw new IllegalArgumentException(
                "Payment date is required"
            );
        }

        if (billingDate == null ||
            paidDate.isBefore(billingDate)) {

            throw new IllegalArgumentException(
                "Payment cannot be before billing date"
            );
        }

        if (paidDate.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")))) {
            throw new IllegalArgumentException(
                "Payment date cannot be in the future"
            );
        }

        if(paymentStatus==PaymentStatus.WAIVED) throw new IllegalArgumentException("Owner must reverse the waiver first.");
        if(paymentStatus!=PaymentStatus.PAID) collect(getRemainingAmount(),paidDate,true);
    }


    // Mark Payment as Pending

    public void markAsPending() {

        if(paymentStatus!=PaymentStatus.PENDING) throw new IllegalArgumentException("Recorded payments cannot be reversed.");
    }


    // Recalculate Bill After Egg Count Correction

    public void recalculateTotalAmount() {

        if (isSettled() || getReceivedAmount().signum()!=0 || getDiscountAmount().signum()>0) {
            throw new IllegalStateException(
                "Paid bill cannot be recalculated directly"
            );
        }

        this.totalAmount =
            PaymentCalculator.calculateTotalAmount(
                batch.getTotalEggs(),
                pricePerEgg
            );
    }


    // Validate Payment

    private void validatePayment() {

        if (batch == null) {
            throw new IllegalStateException(
                "Incubation batch is required"
            );
        }

        if (billingDate == null) {
            throw new IllegalStateException(
                "Billing date is required"
            );
        }

        if (billingDate.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")))) {
            throw new IllegalStateException(
                "Billing date cannot be in the future"
            );
        }

        if (pricePerEgg == null ||
            pricePerEgg.signum() <= 0) {

            throw new IllegalStateException(
                "Invalid price per egg"
            );
        }

        if (totalAmount == null ||
            totalAmount.signum() < 0) {

            throw new IllegalStateException(
                "Invalid total amount"
            );
        }

        if (waivedAmount==null || waivedAmount.signum()<0 || (paymentStatus==PaymentStatus.WAIVED ? (totalAmount.signum()!=0 || waivedAmount.signum()==0 || getReceivedAmount().signum()!=0 || paidDate!=null) : (totalAmount.signum()<=0))) throw new IllegalStateException("Inconsistent payment waiver.");
        if (paymentStatus == null) {
            throw new IllegalStateException(
                "Payment status is required"
            );
        }

        if (paymentStatus == PaymentStatus.PAID) {

            if (paidDate == null) {
                throw new IllegalStateException(
                    "Paid date is required"
                );
            }

            if (paidDate.isBefore(billingDate) ||
                paidDate.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")))) {

                throw new IllegalStateException(
                    "Invalid payment date"
                );
            }
        }

        if (paymentStatus == PaymentStatus.PENDING &&
            paidDate != null) {

            throw new IllegalStateException(
                "Pending payment cannot have a paid date"
            );
        }
    }


    // JPA Lifecycle Methods

    @PrePersist
    protected void onCreate() {

        validatePayment();

        LocalDateTime now = LocalDateTime.now();

        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {

        validatePayment();

        this.updatedAt = LocalDateTime.now();
    }


    // Getters

    public Long getId() {
        return id;
    }

    public IncubationBatch getBatch() {
        return batch;
    }

    public BigDecimal getPricePerEgg() {
        return pricePerEgg;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public PaymentStatus getPaymentStatus() {
        return paymentStatus;
    }

    public LocalDate getBillingDate() {
        return billingDate;
    }

    public LocalDate getPaidDate() {
        return paidDate;
    }

    public String getNotes() {
        return notes;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public Long getVersion() {
        return version;
    }


    // Setters

    public void setNotes(String notes) {
        this.notes = notes;
    }
}

