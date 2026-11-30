package com.hatchtracker.entity;
import jakarta.persistence.*;
@Entity @Table(name="push_devices")
public class PushDevice {
 @Id @Column(length=64) public String id;
 public Long adminId;
 public long securityVersion;
 @Column(length=64) public String sessionHash;
 @Column(length=2048,nullable=false) public String endpoint;
 @Column(length=128,nullable=false) public String p256dh;
 @Column(length=64,nullable=false) public String auth;
 @Column(length=80) public String deviceName;
 @Column(length=5) public String reminderTime;
 public Boolean notificationsEnabled;
 public java.time.LocalDateTime scheduleEffectiveAt;
 public boolean candling,hatching,delivery,overdue;
}
