
package com.hatchtracker.repository;

import com.hatchtracker.entity.DeliveryRecord;
import com.hatchtracker.enums.DeliveryStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DeliveryRecordRepository
        extends JpaRepository<DeliveryRecord, Long> {


    // Find Delivery by Batch ID

    Optional<DeliveryRecord> findByBatch_Id(
        Long batchId
    );


    // Find Delivery by Batch Code

    Optional<DeliveryRecord> findByBatch_BatchCode(
        String batchCode
    );


    // Check Whether Delivery Record Exists

    boolean existsByBatch_Id(Long batchId);


    // Find Deliveries by Status

    List<DeliveryRecord>
        findByDeliveryStatusOrderByIdDesc(
            DeliveryStatus deliveryStatus
        );


    // Retrieve Completed Delivery History

    List<DeliveryRecord>
        findByDeliveryStatusOrderByDeliveryDateDesc(
            DeliveryStatus deliveryStatus
        );


    // Count Deliveries by Status

    long countByDeliveryStatus(
        DeliveryStatus deliveryStatus
    );


    // Find Deliveries Within a Date Range

    List<DeliveryRecord>
        findByDeliveryDateGreaterThanEqualAndDeliveryDateLessThanOrderByDeliveryDateDesc(
            LocalDate startDate,
            LocalDate endDate
        );


    // Calculate Total Delivered Chicks

    @Query("""
        SELECT COALESCE(
            SUM(d.deliveredChicks), 0
        )
        FROM DeliveryRecord d
        WHERE d.deliveryStatus =
            com.hatchtracker.enums.DeliveryStatus.DELIVERED
        AND d.deliveryDate >= :startDate
        AND d.deliveryDate < :endDate
        """)
    long calculateTotalDeliveredChicks(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Calculate Overall Delivered Chicks

    @Query("""
        SELECT COALESCE(
            SUM(d.deliveredChicks), 0
        )
        FROM DeliveryRecord d
        WHERE d.deliveryStatus =
            com.hatchtracker.enums.DeliveryStatus.DELIVERED
        """)
    long calculateOverallDeliveredChicks();

}
