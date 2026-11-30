
package com.hatchtracker.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PasswordValidatorTest {


    @Test
    void shouldAcceptValidPassword() {

        assertDoesNotThrow(
            () -> PasswordValidator.validatePassword(
                "HatchTracker@2026"
            )
        );
    }


    @Test
    void shouldAcceptExactlyTwelveCharacters() {

        assertDoesNotThrow(
            () -> PasswordValidator.validatePassword(
                "abcdefghijkl"
            )
        );
    }


    @Test
    void shouldRejectShortPassword() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validatePassword(
                "short123"
            )
        );
    }


    @Test
    void shouldRejectNullPassword() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validatePassword(
                null
            )
        );
    }


    @Test
    void shouldRejectEmptyPassword() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validatePassword(
                ""
            )
        );
    }


    @Test
    void shouldRejectBlankPassword() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validatePassword(
                "            "
            )
        );
    }


    @Test
    void shouldAcceptExactly72Bytes() {

        assertDoesNotThrow(
            () -> PasswordValidator.validatePassword(
                "a".repeat(72)
            )
        );
    }


    @Test
    void shouldRejectMoreThan72Bytes() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validatePassword(
                "a".repeat(73)
            )
        );
    }


    @Test
    void shouldAcceptMatchingConfirmation() {

        assertDoesNotThrow(
            () -> PasswordValidator.validateConfirmation(
                "HatchTracker@2026",
                "HatchTracker@2026"
            )
        );
    }


    @Test
    void shouldRejectMismatchedConfirmation() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validateConfirmation(
                "HatchTracker@2026",
                "DifferentPassword@2026"
            )
        );
    }


    @Test
    void shouldRejectNullConfirmation() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validateConfirmation(
                "HatchTracker@2026",
                null
            )
        );
    }


    @Test
    void shouldAcceptUnicodeWithinByteLimit() {

        assertDoesNotThrow(
            () -> PasswordValidator.validatePassword(
                "\u00E9".repeat(36)
            )
        );
    }


    @Test
    void shouldRejectUnicodeBeyondByteLimit() {

        assertThrows(
            IllegalArgumentException.class,
            () -> PasswordValidator.validatePassword(
                "\u00E9".repeat(37)
            )
        );
    }
}
