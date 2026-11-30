
package com.hatchtracker.entity;

import com.hatchtracker.enums.UserRole;
import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "admin_users")
public class AdminUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "admin_id")
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "mobile_number", nullable = false, unique = true, length = 15)
    private String mobileNumber;

    @JsonIgnore
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, columnDefinition = "VARCHAR(20)")
    private UserRole role = UserRole.ADMIN;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "security_version", nullable = false, columnDefinition = "BIGINT DEFAULT 0")
    private long securityVersion = 0;

    @Column(name = "password_changed_at")
    private LocalDateTime passwordChangedAt;

    public long getSecurityVersion() {

        return securityVersion;
    }

    public LocalDateTime getPasswordChangedAt() {

        return passwordChangedAt;
    }

    public void changePassword(String newPasswordHash) {

        if (newPasswordHash == null ||
                newPasswordHash.isBlank()) {

            throw new IllegalArgumentException(
                    "Password hash is required");
        }

        this.passwordHash = newPasswordHash;

        incrementSecurityVersion();

        this.passwordChangedAt = LocalDateTime.now();
    }

    private void incrementSecurityVersion() {

        this.securityVersion = Math.incrementExact(
                this.securityVersion);
    }

    // Default Constructor

    public AdminUser() {
    }

    // Parameterized Constructor

    public AdminUser(
            String name,
            String mobileNumber,
            String passwordHash) {
        this.name = name;
        this.mobileNumber = mobileNumber;
        this.passwordHash = passwordHash;
    }

    // JPA Lifecycle Methods

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();

        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getMobileNumber() {
        return mobileNumber;
    }

    public void setMobileNumber(String mobileNumber) {

        if (mobileNumber == null ||
                !mobileNumber.matches("[6-9][0-9]{9}")) {

            throw new IllegalArgumentException(
                    "Enter a valid 10-digit mobile number");
        }

        if (!mobileNumber.equals(this.mobileNumber)) {

            this.mobileNumber = mobileNumber;

            incrementSecurityVersion();
        }
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public UserRole getRole() {
        return role;
    }

    public void setRole(UserRole role) {

        if (role == null) {

            throw new IllegalArgumentException(
                    "Administrator role is required");
        }

        if (this.role != role) {

            this.role = role;

            incrementSecurityVersion();
        }
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {

        if (this.enabled != enabled) {

            this.enabled = enabled;

            incrementSecurityVersion();
        }
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
@JsonIgnore
public String getPasswordHash() {

    return passwordHash;
}
    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
