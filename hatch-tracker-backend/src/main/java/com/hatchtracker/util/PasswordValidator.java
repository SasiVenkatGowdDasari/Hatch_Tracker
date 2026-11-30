
package com.hatchtracker.util;

import java.nio.charset.StandardCharsets;

public final class PasswordValidator {

    public static final int MIN_PASSWORD_LENGTH = 12;

    public static final int MAX_PASSWORD_BYTES = 72;


    private PasswordValidator() {
    }


    // Validate New Password

    public static void validatePassword(
        String password
    ) {

        if (password == null ||
            password.isBlank()) {

            throw new IllegalArgumentException(
                "Password is required"
            );
        }


        if (password.codePointCount(
                0,
                password.length()
            ) < MIN_PASSWORD_LENGTH) {

            throw new IllegalArgumentException(
                "Password must contain at least 12 characters"
            );
        }


        validatePasswordByteLength(password);
    }


    // Validate BCrypt Byte Limit

    public static void validatePasswordByteLength(
        String password
    ) {

        if (password == null ||
            password.isEmpty()) {

            throw new IllegalArgumentException(
                "Password is required"
            );
        }

        int passwordBytes = password
            .getBytes(StandardCharsets.UTF_8)
            .length;

        if (passwordBytes > MAX_PASSWORD_BYTES) {

            throw new IllegalArgumentException(
                "Password must not exceed 72 UTF-8 bytes"
            );
        }
    }


    // Validate Password Confirmation

    public static void validateConfirmation(
        String password,
        String confirmPassword
    ) {

        if (password == null ||
            confirmPassword == null ||
            !password.equals(confirmPassword)) {

            throw new IllegalArgumentException(
                "New password and confirmation do not match"
            );
        }
    }
}
