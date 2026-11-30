
package com.hatchtracker.repository;

import com.hatchtracker.entity.CandlingRecord;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface CandlingRecordRepository
        extends JpaRepository<CandlingRecord, Long> {


    // Find Candling Record by Batch ID

    Optional<CandlingRecord> findByBatch_Id(
        Long batchId
    );


    // Find Candling Record by Batch Code

    Optional<CandlingRecord> findByBatch_BatchCode(
        String batchCode
    );


    // Check Whether Candling is Completed

    boolean existsByBatch_Id(Long batchId);


    // Retrieve Candling History

    List<CandlingRecord>
        findAllByOrderByCandlingDateDesc();


    // Find Records Within a Date Range

    List<CandlingRecord>
        findByCandlingDateGreaterThanEqualAndCandlingDateLessThanOrderByCandlingDateDesc(
            LocalDate startDate,
            LocalDate endDate
        );


    // Count Completed Candling Activities

    long countByCandlingDate(LocalDate candlingDate);


    // Calculate Total Veined Eggs Within a Date Range

    @Query("""
        SELECT COALESCE(SUM(c.veinedEggs), 0)
        FROM CandlingRecord c
        WHERE c.candlingDate >= :startDate
        AND c.candlingDate < :endDate
        """)
    long calculateTotalVeinedEggs(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );

}
