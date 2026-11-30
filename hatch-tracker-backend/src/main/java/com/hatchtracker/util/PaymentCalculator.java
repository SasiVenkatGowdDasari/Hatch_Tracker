
package com.hatchtracker.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class PaymentCalculator {

    public static final BigDecimal PRICE_PER_EGG =
        new BigDecimal("30.00");


    private PaymentCalculator() {
    }


    // Calculate Total Payment

    public static BigDecimal calculateTotalAmount(
        int totalEggs
    ) {

        return calculateTotalAmount(
            totalEggs,
            PRICE_PER_EGG
        );
    }


    // Calculate Using Stored Price

    public static BigDecimal calculateTotalAmount(
        int totalEggs,
        BigDecimal pricePerEgg
    ) {

        if (totalEggs <= 0) {
            throw new IllegalArgumentException(
                "Total eggs must be greater than zero"
            );
        }

        if (pricePerEgg == null ||
            pricePerEgg.signum() <= 0) {

            throw new IllegalArgumentException(
                "Price per egg must be positive"
            );
        }

        return pricePerEgg
            .multiply(BigDecimal.valueOf(totalEggs))
            .setScale(2, RoundingMode.HALF_UP);
    }
}
