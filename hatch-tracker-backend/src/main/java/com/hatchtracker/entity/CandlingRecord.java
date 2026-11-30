
package com.hatchtracker.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "candling_records",
    indexes = {
        @Index(
            name = "idx_candling_date",
            columnList = "candling_date"
        )
    }
)
public class CandlingRecord {

    // Primary Key

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "candling_id")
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


    // Candling Result

    @Min(0)
    @Column(name = "veined_eggs", nullable = false)
    private int veinedEggs;


    // Actual Candling Date

    @NotNull
    @Column(name = "candling_date", nullable = false)
    private LocalDate candlingDate;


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

    public CandlingRecord() {
    }


    // Parameterized Constructor

    public CandlingRecord(
        IncubationBatch batch,
        int veinedEggs,
        LocalDate candlingDate,
        String notes
    ) {
        this.batch = batch;
        this.veinedEggs = veinedEggs;
        this.candlingDate = candlingDate;
        this.notes = notes;
    }


    // Basic Validation

    private void validateRecord() {

        if (batch == null) {
            throw new IllegalStateException(
                "Incubation batch is required"
            );
        }

        if (veinedEggs < 0) {
            throw new IllegalStateException(
                "Veined eggs cannot be negative"
            );
        }

        if (candlingDate == null) {
            throw new IllegalStateException(
                "Candling date is required"
            );
        }
    }


    // JPA Lifecycle Methods

    @PrePersist
    protected void onCreate() {

        validateRecord();

        LocalDateTime now = LocalDateTime.now();

        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {

        validateRecord();

        this.updatedAt = LocalDateTime.now();
    }


    // Getters and Setters

    public Long getId() {
        return id;
    }

    public IncubationBatch getBatch() {
        return batch;
    }

    public int getVeinedEggs() {
        return veinedEggs;
    }

    public void setVeinedEggs(int veinedEggs) {
        this.veinedEggs = veinedEggs;
    }

    public LocalDate getCandlingDate() {
        return candlingDate;
    }

    public void setCandlingDate(LocalDate candlingDate) {
        this.candlingDate = candlingDate;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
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
