
package com.hatchtracker.entity;

import com.hatchtracker.enums.DeliveryStatus;
import com.hatchtracker.util.DeliveryValidator;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "delivery_records",
    indexes = {
        @Index(
            name = "idx_delivery_status",
            columnList = "delivery_status"
        ),
        @Index(
            name = "idx_delivery_date",
            columnList = "delivery_date"
        )
    }
)
public class DeliveryRecord {

    @Column(name="photo_public_id", length=150)
    private String photoPublicId;
    @Column(name="photo_approved", nullable=true)
    private Boolean photoApproved;
    public String getPhotoPublicId(){return photoPublicId;}
    public boolean isPhotoApproved(){return Boolean.TRUE.equals(photoApproved);}
    public void setPhoto(String id){photoPublicId=id;photoApproved=false;}
    public void setPhotoApproved(boolean approved){photoApproved=approved;}
    // Primary Key

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "delivery_id")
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


    // Delivered Chick Count

    @Min(0)
    @Column(
        name = "delivered_chicks",
        nullable = false
    )
    private int deliveredChicks = 0;


    // Delivery Status

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(
        name = "delivery_status",
        nullable = false,
        length = 20
    )
    private DeliveryStatus deliveryStatus =
        DeliveryStatus.PENDING;


    // Actual Delivery Date

    @Column(name = "delivery_date")
    private LocalDate deliveryDate;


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

    @Column(
        name = "updated_at",
        nullable = false
    )
    private LocalDateTime updatedAt;


    // Concurrent Update Protection

    @Version
    @Column(nullable = false)
    private Long version;


    // Default Constructor

    public DeliveryRecord() {
    }


    // Parameterized Constructor

    public DeliveryRecord(
        IncubationBatch batch
    ) {

        if (batch == null) {
            throw new IllegalArgumentException(
                "Incubation batch is required"
            );
        }

        this.batch = batch;
        this.deliveredChicks = 0;

        this.deliveryStatus =
            DeliveryStatus.PENDING;
    }


    // Complete or Update Delivery

    public void markAsDelivered(
        int hatchedChicks,
        int deliveredChicks,
        LocalDate hatchingDate,
        LocalDate deliveryDate,
        String notes
    ) {

        DeliveryValidator.validateDeliveryCounts(
            hatchedChicks,
            deliveredChicks
        );

        DeliveryValidator.validateDeliveryDate(
            hatchingDate,
            deliveryDate
        );

        this.deliveredChicks = deliveredChicks;
        this.deliveryDate = deliveryDate;
        this.notes = notes;

        this.deliveryStatus =
            DeliveryStatus.DELIVERED;
    }


    // Reset Delivery After Admin Correction

    public void markAsPending() {

        this.deliveredChicks = 0;
        this.deliveryDate = null;

        this.deliveryStatus =
            DeliveryStatus.PENDING;
    }


    // Basic Validation

    private void validateRecord() {

        if (batch == null) {
            throw new IllegalStateException(
                "Incubation batch is required"
            );
        }

        if (deliveredChicks < 0) {
            throw new IllegalStateException(
                "Delivered chicks cannot be negative"
            );
        }

        if (deliveryStatus == null) {
            throw new IllegalStateException(
                "Delivery status is required"
            );
        }

        if (deliveryStatus ==
            DeliveryStatus.DELIVERED) {

            if (deliveryDate == null) {
                throw new IllegalStateException(
                    "Delivery date is required"
                );
            }

            if (deliveryDate.isAfter(
                LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"))
            )) {

                throw new IllegalStateException(
                    "Delivery date cannot be in the future"
                );
            }
        }

        if (deliveryStatus ==
            DeliveryStatus.PENDING) {

            if (deliveryDate != null ||
                deliveredChicks != 0) {

                throw new IllegalStateException(
                    "Invalid pending delivery record"
                );
            }
        }
    }


    // JPA Lifecycle Methods

    @PrePersist
    protected void onCreate() {

        validateRecord();

        LocalDateTime now =
            LocalDateTime.now();

        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {

        validateRecord();

        this.updatedAt =
            LocalDateTime.now();
    }


    // Getters

    public Long getId() {
        return id;
    }

    public IncubationBatch getBatch() {
        return batch;
    }

    public int getDeliveredChicks() {
        return deliveredChicks;
    }

    public DeliveryStatus getDeliveryStatus() {
        return deliveryStatus;
    }

    public LocalDate getDeliveryDate() {
        return deliveryDate;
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
