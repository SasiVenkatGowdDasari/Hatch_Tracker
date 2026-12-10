
package com.hatchtracker.repository;

import com.hatchtracker.entity.IncubationBatch;
import com.hatchtracker.enums.BatchStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface IncubationBatchRepository
        extends JpaRepository<IncubationBatch, Long> {


    // Find Batch Using Unique Code

    Optional<IncubationBatch> findByBatchCode(
        String batchCode
    );


    // Check Whether Batch Code Already Exists

    boolean existsByBatchCode(String batchCode);


    // Find All Batches of a Customer

    List<IncubationBatch>
        findByCustomer_IdOrderByReceivedDateDesc(
            Long customerId
        );


    // Find Batches Using Status

    List<IncubationBatch>
        findByStatusOrderByReceivedDateDesc(
            BatchStatus status
        );


    // Find Multiple Batch Statuses

    List<IncubationBatch>
        findByStatusInOrderByReceivedDateDesc(
            Collection<BatchStatus> statuses
        );


    // Count Batches by Status

    long countByStatus(BatchStatus status);


    // Calculate Total Occupied Incubator Slots

    @Query("""
        SELECT COALESCE(SUM(b.occupiedEggs), 0)
        FROM IncubationBatch b
        """)
    long calculateTotalOccupiedEggs();


    // Find Batches Currently Occupying Incubator

    List<IncubationBatch>
        findByOccupiedEggsGreaterThan(
            int occupiedEggs
        );


    // Find Today's and Overdue Candling Batches

    List<IncubationBatch>
        findByStatusAndScheduledCandlingDateLessThanEqualOrderByScheduledCandlingDateAsc(
            BatchStatus status,
            LocalDate date
        );


    // Find Today's and Overdue Hatching Batches

    List<IncubationBatch>
        findByStatusAndScheduledHatchingDateLessThanEqualOrderByScheduledHatchingDateAsc(
            BatchStatus status,
            LocalDate date
        );


    // Find Batches Within a Month or Year

    List<IncubationBatch>
        findByReceivedDateGreaterThanEqualAndReceivedDateLessThanOrderByReceivedDateDesc(
            LocalDate startDate,
            LocalDate endDate
        );


    // Count Unique Customers Within a Date Range

    @Query("""
        SELECT COUNT(DISTINCT b.customer.id)
        FROM IncubationBatch b
        WHERE b.receivedDate >= :startDate
        AND b.receivedDate < :endDate
        """)
    long countUniqueCustomers(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Calculate Total Eggs Received Within Date Range

    @Query("""
        SELECT COALESCE(SUM(b.totalEggs), 0)
        FROM IncubationBatch b
        WHERE b.receivedDate >= :startDate
        AND b.receivedDate < :endDate
        """)
    long calculateTotalReceivedEggs(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Search Batches Using Customer Details or Batch Code

    @Query("""
        SELECT b
        FROM IncubationBatch b
        JOIN b.customer c
        WHERE LOWER(b.batchCode)
            LIKE LOWER(CONCAT('%', :keyword, '%'))
        OR LOWER(c.name)
            LIKE LOWER(CONCAT('%', :keyword, '%'))
        OR LOWER(CONCAT(COALESCE(c.lastName, ''), ' ', COALESCE(c.firstName, c.name)))
            LIKE LOWER(CONCAT('%', :keyword, '%'))
        OR LOWER(c.village)
            LIKE LOWER(CONCAT('%', :keyword, '%'))
        OR c.phoneNumber
            LIKE CONCAT('%', :keyword, '%')
        OR c.alternativePhoneNumber LIKE CONCAT('%', :keyword, '%')
        ORDER BY b.receivedDate DESC
        """)
    List<IncubationBatch> searchBatches(
        @Param("keyword") String keyword
    );

}
