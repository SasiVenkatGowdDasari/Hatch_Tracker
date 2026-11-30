
package com.hatchtracker.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "hatching_records",
    indexes = {
        @Index(
            name = "idx_hatching_date",
            columnList = "hatching_date"
        ),
        @Index(
            name = "idx_hatching_public",
            columnList = "is_public"
        )
    }
)
public class HatchingRecord {

    // Primary Key

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "hatching_id")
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


    // Hatching Result

    @Min(0)
    @Column(name = "hatched_chicks", nullable = false)
    private int hatchedChicks;


    // Actual Hatching Date

    @NotNull
    @Column(name = "hatching_date", nullable = false)
    private LocalDate hatchingDate;


    // Public History Approval

    @Column(name = "is_public", nullable = false)
    private boolean publicVisible = false;

    @Column(name = "public_identity_consent", nullable = false, columnDefinition = "boolean default false")
    private boolean publicIdentityConsent = false;

    public boolean isPublicIdentityConsent() { return publicIdentityConsent; }
    public void setPublicIdentityConsent(boolean consent) { this.publicIdentityConsent = consent; }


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

    public HatchingRecord() {
    }


    // Parameterized Constructor

    public HatchingRecord(
        IncubationBatch batch,
        int hatchedChicks,
        LocalDate hatchingDate,
        String notes
    ) {
        this.batch = batch;
        this.hatchedChicks = hatchedChicks;
        this.hatchingDate = hatchingDate;
        this.notes = notes;
        this.publicVisible = false;
        this.publicIdentityConsent = false;
    }


    // Basic Validation

    private void validateRecord() {

        if (batch == null) {
            throw new IllegalStateException(
                "Incubation batch is required"
            );
        }

        if (hatchedChicks < 0) {
            throw new IllegalStateException(
                "Hatched chicks cannot be negative"
            );
        }

        if (hatchingDate == null) {
            throw new IllegalStateException(
                "Hatching date is required"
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

    public int getHatchedChicks() {
        return hatchedChicks;
    }

    public void setHatchedChicks(int hatchedChicks) {

        if (this.hatchedChicks != hatchedChicks) {
            this.publicVisible = false;
        this.publicIdentityConsent = false;
        }

        this.hatchedChicks = hatchedChicks;
    }

    public LocalDate getHatchingDate() {
        return hatchingDate;
    }

    public void setHatchingDate(LocalDate hatchingDate) {
        this.hatchingDate = hatchingDate;
    }

    public boolean isPublicVisible() {
        return publicVisible;
    }

    public void setPublicVisible(boolean publicVisible) {
        this.publicVisible = publicVisible;
        if (!publicVisible) this.publicIdentityConsent = false;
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
