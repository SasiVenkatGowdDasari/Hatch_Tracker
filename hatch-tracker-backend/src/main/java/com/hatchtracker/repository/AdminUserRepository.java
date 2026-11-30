
package com.hatchtracker.repository;

import com.hatchtracker.entity.AdminUser;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AdminUserRepository
        extends JpaRepository<AdminUser, Long> {


    Optional<AdminUser> findByMobileNumber(
        String mobileNumber
    );


    @Query(value = "SELECT guard_id FROM incubator_guard WHERE guard_id = 1 FOR UPDATE", nativeQuery = true)
    java.util.List<Integer> lockCapacityGuard();

    boolean existsByMobileNumber(
        String mobileNumber
    );


    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT a
        FROM AdminUser a
        WHERE a.id = :adminId
        """)
    Optional<AdminUser> findByIdForUpdate(
        @Param("adminId") Long adminId
    );
}
