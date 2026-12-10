
package com.hatchtracker.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "customers",
    indexes = {
        @Index(
            name = "idx_customer_phone",
            columnList = "phone_number"
        )
    }
)
public class Customer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "customer_id")
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;
    @Column(name="first_name", length=100) private String firstName;
    @Column(name="last_name", length=100) private String lastName;
    public String getFirstName(){ return firstName == null ? name : firstName; }
    public String getLastName(){ return lastName == null ? "" : lastName; }
    public void setNames(String first,String last){ firstName=first; lastName=last; name=(first+" "+last).trim(); }

    @Column(
        name = "phone_number",
        nullable = false,
        length = 15
    )
    private String phoneNumber;
    @Column(name="alternative_phone_number", length=15)
    private String alternativePhoneNumber;
    public String getAlternativePhoneNumber(){return alternativePhoneNumber;}
    public void setAlternativePhoneNumber(String value){
        if(value==null || value.isBlank()){alternativePhoneNumber=null;return;}
        if(!value.matches("[6-9][0-9]{9}")) throw new IllegalArgumentException("Invalid alternative mobile number.");
        if(value.equals(phoneNumber)) throw new IllegalArgumentException("Alternative mobile must differ from primary mobile.");
        alternativePhoneNumber=value;
    }

    @Column(nullable = false, length = 100)
    private String village;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;


    // Default Constructor

    public Customer() {
    }


    // Parameterized Constructor

    public Customer(
        String name,
        String phoneNumber,
        String village
    ) {
        this.name = name;
        this.phoneNumber = phoneNumber;
        this.village = village;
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

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
    }

    public String getVillage() {
        return village;
    }

    public void setVillage(String village) {
        this.village = village;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
