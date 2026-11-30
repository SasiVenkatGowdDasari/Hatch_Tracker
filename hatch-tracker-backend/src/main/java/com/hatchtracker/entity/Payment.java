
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
    @DecimalMin("0.01")
    @Column(
        name = "total_amount",
        precision = 15,
        scale = 2,
        nullable = false
    )
    private BigDecimal totalAmount;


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
        nullable = false,
        updatable = false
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
        if (rate != 25 && rate != 30) {
            throw new IllegalArgumentException("Price per egg must be 25 or 30.");
        }
        BigDecimal selected = BigDecimal.valueOf(rate).setScale(2);
        if (selected.compareTo(pricePerEgg) == 0) return;
        if (paymentStatus != PaymentStatus.PENDING) {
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
        protected Receipt() {}
        public Receipt(BigDecimal amount, LocalDate date) { this.amount=amount; this.date=date; }
        public BigDecimal getAmount(){return amount;}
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
        if(paymentStatus==PaymentStatus.PAID) throw new IllegalArgumentException("Payment already locked.");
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

        if(paymentStatus!=PaymentStatus.PAID) collect(getRemainingAmount(),paidDate,true);
    }


    // Mark Payment as Pending

    public void markAsPending() {

        if(paymentStatus!=PaymentStatus.PENDING) throw new IllegalArgumentException("Recorded payments cannot be reversed.");
    }


    // Recalculate Bill After Egg Count Correction

    public void recalculateTotalAmount() {

        if (paymentStatus == PaymentStatus.PAID) {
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
            totalAmount.signum() <= 0) {

            throw new IllegalStateException(
                "Invalid total amount"
            );
        }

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
