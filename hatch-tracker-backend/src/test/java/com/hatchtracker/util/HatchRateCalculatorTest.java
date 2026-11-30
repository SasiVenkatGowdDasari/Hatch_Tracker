
package com.hatchtracker.util;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class HatchRateCalculatorTest {

    @Test
    void shouldCalculateHatchRate() {

        BigDecimal result =
            HatchRateCalculator.calculateHatchRate(
                90, 85
            );

        assertEquals(
            new BigDecimal("94.44"),
            result
        );
    }


    @Test
    void shouldCalculateHundredPercent() {

        assertEquals(
            new BigDecimal("100.00"),
            HatchRateCalculator.calculateHatchRate(
                100, 100
            )
        );
    }


    @Test
    void shouldCalculateZeroPercent() {

        assertEquals(
            new BigDecimal("0.00"),
            HatchRateCalculator.calculateHatchRate(
                100, 0
            )
        );
    }


    @Test
    void shouldReturnNullForZeroVeinedEggs() {

        assertNull(
            HatchRateCalculator.calculateHatchRate(
                0, 0
            )
        );

        assertEquals(
            "N/A",
            HatchRateCalculator.formatHatchRate(0, 0)
        );
    }


    @Test
    void shouldRejectExcessHatchedChicks() {

        assertThrows(
            IllegalArgumentException.class,
            () -> HatchRateCalculator
                .calculateHatchRate(80, 90)
        );
    }


    @Test
    void shouldRejectNegativeHatchedChicks() {

        assertThrows(
            IllegalArgumentException.class,
            () -> HatchRateCalculator
                .calculateHatchRate(90, -1)
        );
    }


    @Test
    void shouldRejectExcessVeinedEggs() {

        assertThrows(
            IllegalArgumentException.class,
            () -> HatchRateCalculator
                .validateCandlingCounts(100, 110)
        );
    }


    @Test
    void shouldCalculateNonVeinedEggs() {

        assertEquals(
            10,
            HatchRateCalculator
                .calculateNonVeinedEggs(100, 90)
        );
    }


    @Test
    void shouldCalculateCandlingRate() {

        assertEquals(
            new BigDecimal("90.00"),
            HatchRateCalculator
                .calculateCandlingRate(100, 90)
        );
    }


    @Test
    void shouldCalculateUnhatchedEggs() {

        assertEquals(
            5,
            HatchRateCalculator
                .calculateUnhatchedEggs(90, 85)
        );
    }


    @Test
    void shouldAcceptExactlySeventyPercent() {

        assertTrue(
            HatchRateCalculator
                .isEligibleForPublicHistory(100, 70)
        );
    }


    @Test
    void shouldRejectBelowSeventyPercent() {

        assertFalse(
            HatchRateCalculator
                .isEligibleForPublicHistory(100, 69)
        );
    }


    @Test
    void shouldRejectZeroVeinedForPublicHistory() {

        assertFalse(
            HatchRateCalculator
                .isEligibleForPublicHistory(0, 0)
        );
    }


    @Test
    void shouldCheckEligibilityBeforeRounding() {

        assertFalse(
            HatchRateCalculator
                .isEligibleForPublicHistory(
                    1999, 1399
                )
        );
    }
}
