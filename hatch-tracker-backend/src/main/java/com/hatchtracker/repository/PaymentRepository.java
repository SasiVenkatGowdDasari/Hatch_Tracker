
package com.hatchtracker.repository;

import com.hatchtracker.entity.Payment;
import com.hatchtracker.enums.PaymentStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository
        extends JpaRepository<Payment, Long> {


    @Query("SELECT DISTINCT p FROM Payment p JOIN FETCH p.batch b JOIN FETCH b.customer LEFT JOIN FETCH p.receipts")
    List<Payment> findAllForOverview();

    // Find Payment by Batch ID

    Optional<Payment> findByBatch_Id(
        Long batchId
    );


    // Find Payment by Batch Code

    Optional<Payment> findByBatch_BatchCode(
        String batchCode
    );


    // Check Whether Payment Exists

    boolean existsByBatch_Id(Long batchId);


    // Find All Payments of a Customer

    List<Payment>
        findByBatch_Customer_IdOrderByBillingDateDesc(
            Long customerId
        );


    // Find Payments by Status

    List<Payment>
        findByPaymentStatusOrderByBillingDateDesc(
            PaymentStatus paymentStatus
        );


    // Retrieve Complete Payment History

    List<Payment>
        findAllByOrderByBillingDateDesc();


    // Count Payments by Status

    long countByPaymentStatus(
        PaymentStatus paymentStatus
    );


    // Find Bills Within Selected Month or Year

    List<Payment>
        findByBillingDateGreaterThanEqualAndBillingDateLessThanOrderByBillingDateDesc(
            LocalDate startDate,
            LocalDate endDate
        );


    // Calculate Total Billed Amount

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0)
        FROM Payment p
        WHERE p.billingDate >= :startDate
        AND p.billingDate < :endDate
        """)
    BigDecimal calculateTotalBilledAmount(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Calculate Paid or Pending Bills
    // Generated Within Selected Period

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0)
        FROM Payment p
        WHERE p.paymentStatus = :status
        AND p.billingDate >= :startDate
        AND p.billingDate < :endDate
        """)
    BigDecimal calculateAmountByStatus(
        @Param("status") PaymentStatus status,
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Calculate Actual Money Collected
    // Within Selected Period

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0)
        FROM Payment p
        WHERE p.paymentStatus =
            com.hatchtracker.enums.PaymentStatus.PAID
        AND p.paidDate >= :startDate
        AND p.paidDate < :endDate
        """)
    BigDecimal calculateActualCollections(
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );


    // Calculate Overall Outstanding Amount

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0)
        FROM Payment p
        WHERE p.paymentStatus =
            com.hatchtracker.enums.PaymentStatus.PENDING
        """)
    BigDecimal calculateOverallOutstandingAmount();


    // Calculate Overall Collected Amount

    @Query("""
        SELECT COALESCE(SUM(p.totalAmount), 0)
        FROM Payment p
        WHERE p.paymentStatus =
            com.hatchtracker.enums.PaymentStatus.PAID
        """)
    BigDecimal calculateOverallCollectedAmount();

    List<Payment> findByPaymentStatusAndPaidDateGreaterThanEqualAndPaidDateLessThanOrderByPaidDateDesc(PaymentStatus status, LocalDate start, LocalDate end);
}
