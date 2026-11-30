
package com.hatchtracker.util;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class PaymentCalculatorTest {

    @Test
    void shouldCalculateOneEggAmount() {

        assertEquals(
            new BigDecimal("30.00"),
            PaymentCalculator.calculateTotalAmount(1)
        );
    }


    @Test
    void shouldCalculateHundredEggAmount() {

        assertEquals(
            new BigDecimal("3000.00"),
            PaymentCalculator.calculateTotalAmount(100)
        );
    }


    @Test
    void shouldCalculateFullCapacityAmount() {

        assertEquals(
            new BigDecimal("60000.00"),
            PaymentCalculator.calculateTotalAmount(2000)
        );
    }


    @Test
    void shouldRejectZeroEggs() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PaymentCalculator
                .calculateTotalAmount(0)
        );
    }


    @Test
    void shouldRejectNegativeEggs() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PaymentCalculator
                .calculateTotalAmount(-10)
        );
    }


    @Test
    void shouldCalculateUsingStoredPrice() {

        assertEquals(
            new BigDecimal("3500.00"),
            PaymentCalculator.calculateTotalAmount(
                100,
                new BigDecimal("35.00")
            )
        );
    }


    @Test
    void shouldRejectInvalidPrice() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PaymentCalculator.calculateTotalAmount(
                100,
                BigDecimal.ZERO
            )
        );
    }


    @Test
    void shouldRejectNullPrice() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PaymentCalculator
                .calculateTotalAmount(100, null)
        );
    }
}
