package com.hatchtracker.entity;
import jakarta.persistence.*;
import java.time.*;
@Entity @Table(name="notification_history")
public class NotificationHistory {
 @Id @Column(length=80) public String id;
 @Column(length=64,nullable=false) public String deviceId;
 @Column(nullable=false) public LocalDate reminderDate;
 @Column(length=24,nullable=false) public String state;
 public int attempts;
 public LocalDateTime updatedAt;
}
