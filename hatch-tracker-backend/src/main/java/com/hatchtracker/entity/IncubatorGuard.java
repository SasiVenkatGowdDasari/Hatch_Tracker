package com.hatchtracker.entity;
import jakarta.persistence.*;
@Entity
@Table(name="incubator_guard")
public class IncubatorGuard {
    @Id @Column(name="guard_id")
    private Integer id;
    protected IncubatorGuard() {}
}
