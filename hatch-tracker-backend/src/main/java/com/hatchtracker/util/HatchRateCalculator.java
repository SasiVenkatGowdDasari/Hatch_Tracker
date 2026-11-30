
package com.hatchtracker.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class HatchRateCalculator {

    private static final BigDecimal HUNDRED =
        BigDecimal.valueOf(100);

    private static final int DECIMAL_PLACES = 2;


    // Prevent Object Creation

    private HatchRateCalculator() {
    }


    // Validate Candling Counts

    public static void validateCandlingCounts(
        int totalEggs,
        int veinedEggs
    ) {

        if (totalEggs <= 0) {
            throw new IllegalArgumentException(
                "Total eggs must be greater than zero"
            );
        }

        if (veinedEggs < 0) {
            throw new IllegalArgumentException(
                "Veined eggs cannot be negative"
            );
        }

        if (veinedEggs > totalEggs) {
            throw new IllegalArgumentException(
                "Veined eggs cannot exceed total eggs"
            );
        }
    }


    // Validate Hatching Counts

    public static void validateHatchingCounts(
        int veinedEggs,
        int hatchedChicks
    ) {

        if (veinedEggs < 0) {
            throw new IllegalArgumentException(
                "Veined eggs cannot be negative"
            );
        }

        if (hatchedChicks < 0) {
            throw new IllegalArgumentException(
                "Hatched chicks cannot be negative"
            );
        }

        if (hatchedChicks > veinedEggs) {
            throw new IllegalArgumentException(
                "Hatched chicks cannot exceed veined eggs"
            );
        }
    }


    // Calculate Non-Veined Eggs

    public static int calculateNonVeinedEggs(
        int totalEggs,
        int veinedEggs
    ) {

        validateCandlingCounts(totalEggs, veinedEggs);

        return totalEggs - veinedEggs;
    }


    // Calculate Candling Success Rate

    public static BigDecimal calculateCandlingRate(
        int totalEggs,
        int veinedEggs
    ) {

        validateCandlingCounts(totalEggs, veinedEggs);

        return BigDecimal.valueOf(veinedEggs)
            .multiply(HUNDRED)
            .divide(
                BigDecimal.valueOf(totalEggs),
                DECIMAL_PLACES,
                RoundingMode.HALF_UP
            );
    }


    // Calculate Unhatched Veined Eggs

    public static int calculateUnhatchedEggs(
        int veinedEggs,
        int hatchedChicks
    ) {

        validateHatchingCounts(
            veinedEggs,
            hatchedChicks
        );

        return veinedEggs - hatchedChicks;
    }


    // Calculate Hatch Rate

    public static BigDecimal calculateHatchRate(
        int veinedEggs,
        int hatchedChicks
    ) {

        validateHatchingCounts(
            veinedEggs,
            hatchedChicks
        );

        if (veinedEggs == 0) {
            return null;
        }

        return BigDecimal.valueOf(hatchedChicks)
            .multiply(HUNDRED)
            .divide(
                BigDecimal.valueOf(veinedEggs),
                DECIMAL_PLACES,
                RoundingMode.HALF_UP
            );
    }


    // Check Public History Eligibility

    public static boolean isEligibleForPublicHistory(
        int veinedEggs,
        int hatchedChicks
    ) {

        validateHatchingCounts(
            veinedEggs,
            hatchedChicks
        );

        if (veinedEggs == 0) {
            return false;
        }

        return (long) hatchedChicks * 100
            >= (long) veinedEggs * 70;
    }


    // Format Hatch Rate for Display

    public static String formatHatchRate(
        int veinedEggs,
        int hatchedChicks
    ) {

        BigDecimal rate = calculateHatchRate(
            veinedEggs,
            hatchedChicks
        );

        return rate == null
            ? "N/A"
            : rate.toPlainString() + "%";
    }
}
