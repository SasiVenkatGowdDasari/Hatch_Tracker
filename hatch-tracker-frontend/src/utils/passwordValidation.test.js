
import { describe, it, expect } from "vitest";

import {
    MIN_PASSWORD_LENGTH,
    MAX_PASSWORD_BYTES,
    getPasswordByteLength,
    getPasswordRequirements,
    validateChangePasswordForm
} from "./passwordValidation";


const CURRENT_PASSWORD = "OldSamplePassword123";
const NEW_PASSWORD = "NewSamplePassword456";


// Password configuration

describe("Password validation configuration", () => {

    it("requires a minimum of 12 characters", () => {

        expect(MIN_PASSWORD_LENGTH).toBe(12);

    });


    it("allows a maximum of 72 UTF-8 bytes", () => {

        expect(MAX_PASSWORD_BYTES).toBe(72);

    });

});


// UTF-8 byte length

describe("Password byte length", () => {

    it.each([
        ["", 0],
        ["abc", 3],
        ["Hello123", 8],
        ["é", 2],
        ["中", 3],
        ["😀", 4],
        ["a".repeat(72), 72],
        ["😀".repeat(18), 72],
        ["😀".repeat(19), 76]
    ])("calculates UTF-8 bytes correctly", (password, bytes) => {

        expect(
            getPasswordByteLength(password)
        ).toBe(bytes);

    });

});


// Current password validation

describe("Current password validation", () => {

    it("rejects an empty current password", () => {

        const errors = validateChangePasswordForm(
            "",
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(errors.currentPassword).toBeTruthy();

    });


    it("rejects a whitespace-only current password", () => {

        const errors = validateChangePasswordForm(
            "   ",
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(errors.currentPassword).toBeTruthy();

    });


    it("rejects a current password above 72 bytes", () => {

        const errors = validateChangePasswordForm(
            "a".repeat(73),
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(errors.currentPassword).toBeTruthy();

    });


    it("accepts a current password of exactly 72 bytes", () => {

        const errors = validateChangePasswordForm(
            "a".repeat(72),
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(errors.currentPassword).toBeUndefined();

    });

});


// New password validation

describe("New password validation", () => {

    it("rejects an empty new password", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            "",
            ""
        );

        expect(errors.newPassword).toBeTruthy();

    });


    it("rejects a whitespace-only new password", () => {

        const password = " ".repeat(12);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors.newPassword).toBeTruthy();

    });


    it("rejects an 11-character password", () => {

        const password = "a".repeat(11);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors.newPassword).toBeTruthy();

    });


    it("accepts exactly 12 characters", () => {

        const password = "a".repeat(12);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors).toEqual({});

    });


    it("accepts exactly 72 ASCII bytes", () => {

        const password = "a".repeat(72);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors).toEqual({});

    });


    it("rejects 73 ASCII bytes", () => {

        const password = "a".repeat(73);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors.newPassword).toBeTruthy();

    });


    it("accepts exactly 72 Unicode bytes", () => {

        const password = "😀".repeat(18);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors).toEqual({});

    });


    it("rejects Unicode passwords above 72 bytes", () => {

        const password = "😀".repeat(19);

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors.newPassword).toBeTruthy();

    });


    it("rejects reusing the current password", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            CURRENT_PASSWORD,
            CURRENT_PASSWORD
        );

        expect(errors.newPassword).toBeTruthy();

    });


    it("accepts passwords containing special characters", () => {

        const password = "Sample@Password123!#$";

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(errors).toEqual({});

    });

});


// Confirmation validation

describe("Password confirmation validation", () => {

    it("rejects an empty confirmation", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            ""
        );

        expect(errors.confirmPassword).toBeTruthy();

    });


    it("rejects mismatched passwords", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            "DifferentPassword123"
        );

        expect(errors.confirmPassword).toBeTruthy();

    });


    it("treats passwords as case-sensitive", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD.toLowerCase()
        );

        expect(errors.confirmPassword).toBeTruthy();

    });


    it("does not trim password confirmation", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD + " "
        );

        expect(errors.confirmPassword).toBeTruthy();

    });


    it("accepts matching passwords", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(errors).toEqual({});

    });

});


// Live password requirements

describe("Live password requirements", () => {

    it("returns false for all empty fields", () => {

        const requirements = getPasswordRequirements(
            "",
            "",
            ""
        );

        expect(requirements).toEqual({

            minimumLength: false,
            maximumBytes: false,
            differentPassword: false,
            passwordsMatch: false

        });

    });


    it("returns true for all valid requirements", () => {

        const requirements = getPasswordRequirements(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(requirements).toEqual({

            minimumLength: true,
            maximumBytes: true,
            differentPassword: true,
            passwordsMatch: true

        });

    });


    it("detects a short password", () => {

        const requirements = getPasswordRequirements(
            CURRENT_PASSWORD,
            "short",
            "short"
        );

        expect(
            requirements.minimumLength
        ).toBe(false);

    });


    it("detects an excessive byte length", () => {

        const password = "a".repeat(73);

        const requirements = getPasswordRequirements(
            CURRENT_PASSWORD,
            password,
            password
        );

        expect(
            requirements.maximumBytes
        ).toBe(false);

    });


    it("detects password reuse", () => {

        const requirements = getPasswordRequirements(
            CURRENT_PASSWORD,
            CURRENT_PASSWORD,
            CURRENT_PASSWORD
        );

        expect(
            requirements.differentPassword
        ).toBe(false);

    });


    it("detects mismatched confirmation", () => {

        const requirements = getPasswordRequirements(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            "DifferentPassword123"
        );

        expect(
            requirements.passwordsMatch
        ).toBe(false);

    });

});


// Complete form validation

describe("Complete password change validation", () => {

    it("reports errors for all empty fields", () => {

        const errors = validateChangePasswordForm(
            "",
            "",
            ""
        );

        expect(errors.currentPassword).toBeTruthy();
        expect(errors.newPassword).toBeTruthy();
        expect(errors.confirmPassword).toBeTruthy();

    });


    it("accepts a completely valid form", () => {

        const errors = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(errors).toEqual({});

    });


    it("returns independent validation results", () => {

        const invalid = validateChangePasswordForm(
            "",
            "",
            ""
        );

        const valid = validateChangePasswordForm(
            CURRENT_PASSWORD,
            NEW_PASSWORD,
            NEW_PASSWORD
        );

        expect(Object.keys(invalid)).toHaveLength(3);
        expect(valid).toEqual({});

    });

});
