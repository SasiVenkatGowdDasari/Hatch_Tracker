
package com.hatchtracker.repository;

import com.hatchtracker.entity.HatchingRecord;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface HatchingRecordRepository
        extends JpaRepository<HatchingRecord, Long> {


    // Find Hatching Record by Batch ID

    Optional<HatchingRecord> findByBatch_Id(
        Long batchId
    );


    // Find Hatching Record by Batch Code

    Optional<HatchingRecord> findByBatch_BatchCode(
        String batchCode
    );


    // Check Whether Hatching is Completed

    boolean existsByBatch_Id(Long batchId);


    // Retrieve Complete Hatching History

    List<HatchingRecord>
        findAllByOrderByHatchingDateDesc();


    // Retrieve Hatching Records Within a Date Range

    List<HatchingRecord>
        findByHatchingDateGreaterThanEqualAndHatchingDateLessThanOrderByHatchingDateDesc(
            LocalDate startDate,
            LocalDate endDate
        );


    // Count Completed Hatching Activities

    long countByHatchingDate(LocalDate hatchingDate);


    // Calculate Total Hatched Chicks

    @Query("""
        SELECT COALESCE(SUM(h.hatchedChicks), 0)
        FROM HatchingRecord h
        WHERE h.hatchingDate >= :startDate
        AND h.hatchingDate < :endDate
        """)
    long calculateTotalHatchedChicks(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Retrieve Eligible and Approved Public History

    @Query("""
        SELECT h
        FROM HatchingRecord h, CandlingRecord c
        WHERE h.batch.id = c.batch.id
        AND h.publicVisible = true
        AND c.veinedEggs > 0
        AND c.veinedEggs <= h.batch.totalEggs
        AND h.hatchedChicks >= 0
        AND h.hatchedChicks <= c.veinedEggs
        AND h.hatchedChicks * 100L
            >= c.veinedEggs * 70L
        AND h.batch.status IN (
            com.hatchtracker.enums.BatchStatus.HATCHED,
            com.hatchtracker.enums.BatchStatus.DELIVERED
        )
        ORDER BY h.hatchingDate DESC, h.id DESC
        """)
    List<HatchingRecord> findPublicSuccessfulHatches();

}
