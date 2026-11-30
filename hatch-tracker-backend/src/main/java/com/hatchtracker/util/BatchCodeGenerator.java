
package com.hatchtracker.util;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

public final class BatchCodeGenerator {

    private static final String CHARACTERS =
        "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static final int CODE_LENGTH = 4;

    private static final SecureRandom RANDOM =
        new SecureRandom();

    private static final DateTimeFormatter DATE_FORMAT =
        DateTimeFormatter.ofPattern("yyMMdd");


    private BatchCodeGenerator() {
    }


    public static String generate(LocalDate receivedDate) {

        if (receivedDate == null) {
            throw new IllegalArgumentException(
                "Received date is required"
            );
        }

        String datePart =
            receivedDate.format(DATE_FORMAT);

        StringBuilder randomPart =
            new StringBuilder();

        for (int i = 0; i < CODE_LENGTH; i++) {

            int index =
                RANDOM.nextInt(CHARACTERS.length());

            randomPart.append(
                CHARACTERS.charAt(index)
            );
        }

        return "HT-" + datePart + "-" + randomPart;
    }
}
