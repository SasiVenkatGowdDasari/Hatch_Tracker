
package com.hatchtracker.util;

import java.time.LocalDate;

public final class DeliveryValidator {

    private DeliveryValidator() {
    }


    // Validate Delivered Chick Count

    public static void validateDeliveryCounts(
        int hatchedChicks,
        int deliveredChicks
    ) {

        if (hatchedChicks < 0) {
            throw new IllegalArgumentException(
                "Hatched chicks cannot be negative"
            );
        }

        if (deliveredChicks < 0) {
            throw new IllegalArgumentException(
                "Delivered chicks cannot be negative"
            );
        }

        if (deliveredChicks > hatchedChicks) {
            throw new IllegalArgumentException(
                "Delivered chicks cannot exceed hatched chicks"
            );
        }
    }


    // Calculate Undelivered Difference

    public static int calculateUndeliveredChicks(
        int hatchedChicks,
        int deliveredChicks
    ) {

        validateDeliveryCounts(
            hatchedChicks,
            deliveredChicks
        );

        return hatchedChicks - deliveredChicks;
    }


    // Validate Actual Delivery Date

    public static void validateDeliveryDate(
        LocalDate hatchingDate,
        LocalDate deliveryDate
    ) {

        if (hatchingDate == null) {
            throw new IllegalArgumentException(
                "Hatching date is required"
            );
        }

        if (deliveryDate == null) {
            throw new IllegalArgumentException(
                "Delivery date is required"
            );
        }

        if (deliveryDate.isBefore(hatchingDate)) {
            throw new IllegalArgumentException(
                "Delivery cannot be before hatching"
            );
        }

        if (deliveryDate.isAfter(LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")))) {
            throw new IllegalArgumentException(
                "Delivery date cannot be in the future"
            );
        }
    }
}
