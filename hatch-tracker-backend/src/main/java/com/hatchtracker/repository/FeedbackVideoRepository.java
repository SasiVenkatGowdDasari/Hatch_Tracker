
package com.hatchtracker.repository;

import com.hatchtracker.entity.FeedbackVideo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FeedbackVideoRepository
        extends JpaRepository<FeedbackVideo, Long> {


    // Find Feedback Video by Batch ID

    Optional<FeedbackVideo> findByBatch_Id(
        Long batchId
    );


    // Find Feedback Video by Batch Code

    Optional<FeedbackVideo> findByBatch_BatchCode(
        String batchCode
    );


    // Find Video by Cloudinary Public ID

    Optional<FeedbackVideo> findByPublicId(
        String publicId
    );


    // Find Video by Cloudinary Asset ID

    Optional<FeedbackVideo> findByAssetId(
        String assetId
    );


    // Check Whether Feedback Video Exists

    boolean existsByBatch_Id(Long batchId);


    // Retrieve All Feedback Videos

    List<FeedbackVideo>
        findAllByOrderByCreatedAtDesc();


    // Find Videos With Customer Consent

    List<FeedbackVideo>
        findByCustomerConsentTrueOrderByCreatedAtDesc();


    // Retrieve Approved and Eligible Public Videos

    @Query("""
        SELECT f
        FROM FeedbackVideo f,
             HatchingRecord h,
             CandlingRecord c

        WHERE f.batch.id = h.batch.id
        AND f.batch.id = c.batch.id

        AND f.customerConsent = true
        AND f.publicVisible = true
        AND h.publicVisible = true

        AND c.veinedEggs > 0
        AND c.veinedEggs <= f.batch.totalEggs
        AND h.hatchedChicks >= 0
        AND h.hatchedChicks <= c.veinedEggs

        AND h.hatchedChicks * 100L
            >= c.veinedEggs * 70L

        AND f.batch.status IN (
            com.hatchtracker.enums.BatchStatus.HATCHED,
            com.hatchtracker.enums.BatchStatus.DELIVERED
        )

        ORDER BY f.createdAt DESC, f.id DESC
        """)
    List<FeedbackVideo> findPublicEligibleVideos();


    // Retrieve Eligible Public Video for One Batch

    @Query("""
        SELECT f
        FROM FeedbackVideo f,
             HatchingRecord h,
             CandlingRecord c

        WHERE f.batch.id = :batchId
        AND f.batch.id = h.batch.id
        AND f.batch.id = c.batch.id

        AND f.customerConsent = true
        AND f.publicVisible = true
        AND h.publicVisible = true

        AND c.veinedEggs > 0
        AND c.veinedEggs <= f.batch.totalEggs
        AND h.hatchedChicks >= 0
        AND h.hatchedChicks <= c.veinedEggs

        AND h.hatchedChicks * 100L
            >= c.veinedEggs * 70L

        AND f.batch.status IN (
            com.hatchtracker.enums.BatchStatus.HATCHED,
            com.hatchtracker.enums.BatchStatus.DELIVERED
        )
        """)
    Optional<FeedbackVideo> findPublicVideoByBatchId(
        @Param("batchId") Long batchId
    );

}
