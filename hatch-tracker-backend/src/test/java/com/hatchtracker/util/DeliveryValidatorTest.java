
package com.hatchtracker.util;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class DeliveryValidatorTest {

    @Test
    void shouldAcceptCompleteDelivery() {

        assertDoesNotThrow(
            () -> DeliveryValidator
                .validateDeliveryCounts(85, 85)
        );
    }


    @Test
    void shouldAcceptFewerDeliveredChicks() {

        assertDoesNotThrow(
            () -> DeliveryValidator
                .validateDeliveryCounts(85, 80)
        );
    }


    @Test
    void shouldRejectExcessDeliveredChicks() {

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryCounts(85, 90)
        );
    }


    @Test
    void shouldRejectNegativeDeliveredChicks() {

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryCounts(85, -5)
        );
    }


    @Test
    void shouldRejectNegativeHatchedChicks() {

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryCounts(-5, 0)
        );
    }


    @Test
    void shouldAcceptZeroHatchedAndDelivered() {

        assertDoesNotThrow(
            () -> DeliveryValidator
                .validateDeliveryCounts(0, 0)
        );
    }


    @Test
    void shouldCalculateUndeliveredChicks() {

        assertEquals(
            5,
            DeliveryValidator
                .calculateUndeliveredChicks(85, 80)
        );
    }


    @Test
    void shouldAcceptDeliveryOnHatchingDate() {

        LocalDate today = LocalDate.now();

        assertDoesNotThrow(
            () -> DeliveryValidator
                .validateDeliveryDate(today, today)
        );
    }


    @Test
    void shouldAcceptDeliveryAfterHatching() {

        LocalDate today = LocalDate.now();

        assertDoesNotThrow(
            () -> DeliveryValidator
                .validateDeliveryDate(
                    today.minusDays(2),
                    today
                )
        );
    }


    @Test
    void shouldRejectDeliveryBeforeHatching() {

        LocalDate today = LocalDate.now();

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryDate(
                    today,
                    today.minusDays(1)
                )
        );
    }


    @Test
    void shouldRejectFutureDeliveryDate() {

        LocalDate today = LocalDate.now();

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryDate(
                    today,
                    today.plusDays(1)
                )
        );
    }


    @Test
    void shouldRejectMissingHatchingDate() {

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryDate(
                    null,
                    LocalDate.now()
                )
        );
    }


    @Test
    void shouldRejectMissingDeliveryDate() {

        assertThrows(
            IllegalArgumentException.class,
            () -> DeliveryValidator
                .validateDeliveryDate(
                    LocalDate.now(),
                    null
                )
        );
    }
}
