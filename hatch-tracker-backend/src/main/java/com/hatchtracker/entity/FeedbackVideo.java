
package com.hatchtracker.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "feedback_videos",
    indexes = {
        @Index(
            name = "idx_feedback_public",
            columnList = "is_public"
        )
    }
)
public class FeedbackVideo {

    // Primary Key

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "feedback_id")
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


    // Cloudinary Asset ID

    @NotBlank
    @Column(
        name = "asset_id",
        nullable = false,
        unique = true,
        length = 255
    )
    private String assetId;


    // Cloudinary Public ID

    @NotBlank
    @Column(
        name = "public_id",
        nullable = false,
        unique = true,
        length = 255
    )
    private String publicId;


    // Video URL

    @NotBlank
    @Column(
        name = "video_url",
        nullable = false,
        length = 2048
    )
    private String videoUrl;


    // Thumbnail URL

    @Column(
        name = "thumbnail_url",
        length = 2048
    )
    private String thumbnailUrl;


    // Video Format

    @NotBlank
    @Column(
        name = "video_format",
        nullable = false,
        length = 20
    )
    private String videoFormat;


    // Video File Size

    @Positive
    @Column(
        name = "file_size_bytes",
        nullable = false
    )
    private long fileSizeBytes;


    // Video Duration

    @NotNull
    @DecimalMin("0.01")
    @Column(
        name = "duration_seconds",
        nullable = false,
        precision = 10,
        scale = 2
    )
    private BigDecimal durationSeconds;


    // Customer Consent

    @Column(
        name = "customer_consent",
        nullable = false
    )
    private boolean customerConsent = false;


    // Administrator Publication Approval

    @Column(
        name = "is_public",
        nullable = false
    )
    private boolean publicVisible = false;


    // Consent Recording Date

    @Column(name = "consent_recorded_at")
    private LocalDateTime consentRecordedAt;


    // Optional Private Notes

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

    public FeedbackVideo() {
    }


    // Parameterized Constructor

    public FeedbackVideo(
        IncubationBatch batch,
        String assetId,
        String publicId,
        String videoUrl,
        String thumbnailUrl,
        String videoFormat,
        long fileSizeBytes,
        BigDecimal durationSeconds
    ) {

        if (batch == null) {
            throw new IllegalArgumentException(
                "Incubation batch is required"
            );
        }

        this.batch = batch;

        replaceVideo(
            assetId,
            publicId,
            videoUrl,
            thumbnailUrl,
            videoFormat,
            fileSizeBytes,
            durationSeconds
        );
    }


    // Replace Existing Feedback Video

    public void replaceVideo(
        String assetId,
        String publicId,
        String videoUrl,
        String thumbnailUrl,
        String videoFormat,
        long fileSizeBytes,
        BigDecimal durationSeconds
    ) {

        if (assetId == null ||
            assetId.isBlank()) {

            throw new IllegalArgumentException(
                "Cloudinary asset ID is required"
            );
        }

        if (publicId == null ||
            publicId.isBlank()) {

            throw new IllegalArgumentException(
                "Cloudinary public ID is required"
            );
        }

        if (videoUrl == null ||
            !videoUrl.startsWith("https://")) {

            throw new IllegalArgumentException(
                "Valid HTTPS video URL is required"
            );
        }

        if (thumbnailUrl != null &&
            !thumbnailUrl.startsWith("https://")) {

            throw new IllegalArgumentException(
                "Thumbnail URL must use HTTPS"
            );
        }

        if (videoFormat == null ||
            videoFormat.isBlank()) {

            throw new IllegalArgumentException(
                "Video format is required"
            );
        }

        if (fileSizeBytes <= 0) {
            throw new IllegalArgumentException(
                "Invalid video file size"
            );
        }

        if (durationSeconds == null ||
            durationSeconds.signum() <= 0) {

            throw new IllegalArgumentException(
                "Invalid video duration"
            );
        }

        this.assetId = assetId;
        this.publicId = publicId;
        this.videoUrl = videoUrl;
        this.thumbnailUrl = thumbnailUrl;
        this.videoFormat = videoFormat;
        this.fileSizeBytes = fileSizeBytes;
        this.durationSeconds = durationSeconds;

        // New video requires fresh consent
        // and publication approval.

        this.customerConsent = false;
        this.publicVisible = false;
        this.consentRecordedAt = null;
    }


    // Record Customer Consent

    public void grantCustomerConsent() {

        if (!this.customerConsent) {

            this.customerConsent = true;

            this.consentRecordedAt =
                LocalDateTime.now();
        }
    }


    // Withdraw Customer Consent

    public void revokeCustomerConsent() {

        this.customerConsent = false;
        this.publicVisible = false;
        this.consentRecordedAt = null;
    }


    // Approve Video Publication

    public void publishVideo(
        boolean hatchResultEligible
    ) {

        if (!customerConsent) {
            throw new IllegalStateException(
                "Customer consent is required"
            );
        }

        if (!hatchResultEligible) {
            throw new IllegalStateException(
                "Hatch result is not eligible for publication"
            );
        }

        this.publicVisible = true;
    }


    // Hide Video From Public Page

    public void unpublishVideo() {

        this.publicVisible = false;
    }


    // Basic Validation

    private void validateRecord() {

        if (batch == null) {
            throw new IllegalStateException(
                "Incubation batch is required"
            );
        }

        if (publicVisible && !customerConsent) {
            throw new IllegalStateException(
                "Public video requires customer consent"
            );
        }

        if (customerConsent &&
            consentRecordedAt == null) {

            throw new IllegalStateException(
                "Consent recording date is required"
            );
        }

        if (!customerConsent &&
            consentRecordedAt != null) {

            throw new IllegalStateException(
                "Invalid customer consent information"
            );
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

    public String getAssetId() {
        return assetId;
    }

    public String getPublicId() {
        return publicId;
    }

    public String getVideoUrl() {
        return videoUrl;
    }

    public String getThumbnailUrl() {
        return thumbnailUrl;
    }

    public String getVideoFormat() {
        return videoFormat;
    }

    public long getFileSizeBytes() {
        return fileSizeBytes;
    }

    public BigDecimal getDurationSeconds() {
        return durationSeconds;
    }

    public boolean isCustomerConsent() {
        return customerConsent;
    }

    public boolean isPublicVisible() {
        return publicVisible;
    }

    public LocalDateTime getConsentRecordedAt() {
        return consentRecordedAt;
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
