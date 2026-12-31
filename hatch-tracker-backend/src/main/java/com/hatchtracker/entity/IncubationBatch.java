
package com.hatchtracker.entity;

import com.hatchtracker.enums.BatchStatus;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "incubation_batches",
    indexes = {
        @Index(
            name = "idx_batch_status",
            columnList = "status"
        ),
        @Index(
            name = "idx_batch_received_date",
            columnList = "received_date"
        ),
        @Index(
            name = "idx_batch_candling_date",
            columnList = "scheduled_candling_date"
        ),
        @Index(
            name = "idx_batch_hatching_date",
            columnList = "scheduled_hatching_date"
        )
    }
)
public class IncubationBatch {

    // Primary Key

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "batch_id")
    private Long id;


    // Customer Relationship

    @ManyToOne(
        fetch = FetchType.LAZY,
        optional = false
    )
    @JoinColumn(
        name = "customer_id",
        nullable = false
    )
    private Customer customer;


    // Unique Batch Code

    @Column(
        name = "batch_code",
        nullable = false,
        unique = true,
        length = 128
    )
    private String batchCode;


    // Egg Counts

    @Min(1)
    @Column(name = "total_eggs", nullable = false)
    private int totalEggs;

    @Min(0)
    @Max(2000)
    @Column(name = "occupied_eggs", nullable = false)
    private int occupiedEggs = 0;


    // Important Dates

    @NotNull
    @Column(name = "received_date", nullable = false)
    private LocalDate receivedDate;

    @Column(name = "incubation_start_date")
    private LocalDate incubationStartDate;

    @Column(name = "scheduled_candling_date")
    private LocalDate scheduledCandlingDate;

    @Column(name = "scheduled_hatching_date")
    private LocalDate scheduledHatchingDate;


    @Column(name = "eggs_placed_down_date")
    private LocalDate eggsPlacedDownDate;

    // Batch Status

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BatchStatus status = BatchStatus.RECEIVED;


    // Physical Incubator Clearance

    @Column(name = "incubator_cleared_at")
    private LocalDateTime incubatorClearedAt;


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

    public IncubationBatch() {
    }


    // Parameterized Constructor

    public IncubationBatch(
        Customer customer,
        String batchCode,
        int totalEggs,
        LocalDate receivedDate
    ) {
        this.customer = customer;
        this.batchCode = batchCode;
        this.totalEggs = totalEggs;
        this.receivedDate = receivedDate;
        this.status = BatchStatus.RECEIVED;
        this.occupiedEggs = 0;
    }


    // Calculate Scheduled Dates

    private void calculateScheduledDates() {

        if (incubationStartDate == null) {
            scheduledCandlingDate = null;
            scheduledHatchingDate = null;
            return;
        }

        scheduledCandlingDate =
            incubationStartDate.plusDays(10);

        scheduledHatchingDate =
            incubationStartDate.plusDays(21);
    }


    // Validate Batch Data

    private void validateBatch() {

        if (totalEggs <= 0) {
            throw new IllegalStateException(
                "Total eggs must be greater than zero"
            );
        }

        if (occupiedEggs < 0 ||
            occupiedEggs > totalEggs ||
            occupiedEggs > 2000) {

            throw new IllegalStateException(
                "Invalid occupied egg count"
            );
        }

        if (receivedDate == null) {
            throw new IllegalStateException(
                "Received date is required"
            );
        }

        if (incubationStartDate != null &&
            incubationStartDate.isBefore(receivedDate)) {

            throw new IllegalStateException(
                "Incubation cannot start before received date"
            );
        }

        if (status == BatchStatus.RECEIVED &&
            (occupiedEggs != 0 ||
             incubationStartDate != null)) {

            throw new IllegalStateException(
                "Received batch cannot occupy incubator slots"
            );
        }

        if (status != BatchStatus.RECEIVED &&
            incubationStartDate == null) {

            throw new IllegalStateException(
                "Incubation start date is required"
            );
        }

        if (incubatorClearedAt != null &&
            occupiedEggs != 0) {

            throw new IllegalStateException(
                "Cleared batch cannot occupy incubator slots"
            );
        }
    }


    // JPA Lifecycle Methods

    @PrePersist
    protected void onCreate() {

        validateBatch();
        calculateScheduledDates();

        LocalDateTime now = LocalDateTime.now();

        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {

        validateBatch();
        calculateScheduledDates();

        this.updatedAt = LocalDateTime.now();
    }


    // Getters and Setters

    public Long getId() {
        return id;
    }

    public Customer getCustomer() {
        return customer;
    }

    public void setCustomer(Customer customer) {
        this.customer = customer;
    }

    public void finalizePendingCode(String code) {
        if(status != BatchStatus.RECEIVED || !batchCode.startsWith("PENDING-")) throw new IllegalStateException("Batch code is already final");
        this.batchCode=code;
    }

    /** Called only by the date-correction service under the capacity lock. */
    public void correctStartedCode(String code) {
        if(status == BatchStatus.RECEIVED || code == null || code.isBlank() || code.length()>128 || code.startsWith("PENDING-"))
            throw new IllegalArgumentException("Invalid corrected batch code.");
        this.batchCode=code;
    }

    public String getBatchCode() {
        return batchCode;
    }

    public int getTotalEggs() {
        return totalEggs;
    }

    public void setTotalEggs(int totalEggs) {
        this.totalEggs = totalEggs;
    }

    public int getOccupiedEggs() {
        return occupiedEggs;
    }

    public void setOccupiedEggs(int occupiedEggs) {
        this.occupiedEggs = occupiedEggs;
    }

    public LocalDate getReceivedDate() {
        return receivedDate;
    }

    public void setReceivedDate(LocalDate receivedDate) {
        this.receivedDate = receivedDate;
    }

    public LocalDate getIncubationStartDate() {
        return incubationStartDate;
    }

    public void setIncubationStartDate(
        LocalDate incubationStartDate
    ) {
        this.incubationStartDate = incubationStartDate;
        calculateScheduledDates();
    }

    public LocalDate getScheduledCandlingDate() {
        return scheduledCandlingDate;
    }

    public LocalDate getScheduledHatchingDate() {
        return scheduledHatchingDate;
    }

    public LocalDate getEggsPlacedDownDate() { return eggsPlacedDownDate; }

    public void markEggsPlacedDown(LocalDate date) {
        if ((status != BatchStatus.CANDLED && status != BatchStatus.HATCHED) || incubationStartDate == null || date == null || date.isBefore(incubationStartDate.plusDays(19)) || occupiedEggs <= 0)
            throw new IllegalArgumentException("Egg placement is available from Day 19 for candled batches with veined eggs.");
        if (eggsPlacedDownDate == null) eggsPlacedDownDate = date;
    }

    public BatchStatus getStatus() {
        return status;
    }

    public void setStatus(BatchStatus status) {
        this.status = status;
    }

    public LocalDateTime getIncubatorClearedAt() {
        return incubatorClearedAt;
    }

    public void setIncubatorClearedAt(
        LocalDateTime incubatorClearedAt
    ) {
        this.incubatorClearedAt = incubatorClearedAt;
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
}

