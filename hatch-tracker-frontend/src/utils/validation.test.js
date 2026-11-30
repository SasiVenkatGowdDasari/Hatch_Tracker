
import { describe, it, expect } from "vitest";

import {
    validateMobileNumber,
    validateLoginPassword,
    validateLoginForm
} from "./validation";


describe("Mobile number validation", () => {

    it.each([
        "6123456789",
        "7123456789",
        "8123456789",
        "9123456789"
    ])("accepts valid mobile number %s", mobile => {

        expect(
            validateMobileNumber(mobile)
        ).toBeFalsy();

    });


    it.each([
        "",
        " ",
        "1234567890",
        "5123456789",
        "912345678",
        "91234567890",
        "abcdefghij",
        "91234abc89",
        "+919123456789",
        "91234 56789",
        "91234-56789"
    ])("rejects invalid mobile number %s", mobile => {

        expect(
            validateMobileNumber(mobile)
        ).toBeTruthy();

    });


    it("accepts surrounding whitespace", () => {

        expect(
            validateMobileNumber(" 9123456789 ")
        ).toBeFalsy();

    });

});


describe("Login password validation", () => {

    it("accepts a valid password", () => {

        expect(
            validateLoginPassword("SamplePassword123")
        ).toBeFalsy();

    });


    it("rejects an empty password", () => {

        expect(
            validateLoginPassword("")
        ).toBeTruthy();

    });


    it("accepts a short nonempty login password", () => {

        expect(
            validateLoginPassword("abc")
        ).toBeFalsy();

    });


    it("accepts exactly 72 ASCII bytes", () => {

        expect(
            validateLoginPassword("a".repeat(72))
        ).toBeFalsy();

    });


    it("rejects 73 ASCII bytes", () => {

        expect(
            validateLoginPassword("a".repeat(73))
        ).toBeTruthy();

    });


    it("accepts exactly 72 Unicode bytes", () => {

        expect(
            validateLoginPassword("😀".repeat(18))
        ).toBeFalsy();

    });


    it("rejects passwords exceeding 72 Unicode bytes", () => {

        expect(
            validateLoginPassword("😀".repeat(19))
        ).toBeTruthy();

    });


    it("accepts passwords containing special characters", () => {

        expect(
            validateLoginPassword("Example@123!#$")
        ).toBeFalsy();

    });

});


describe("Complete login form validation", () => {

    it("accepts valid login credentials", () => {

        const errors = validateLoginForm(
            "9123456789",
            "SamplePassword123"
        );

        expect(errors).toEqual({});

    });


    it("rejects both empty fields", () => {

        const errors = validateLoginForm("", "");

        expect(errors.mobileNumber).toBeTruthy();
        expect(errors.password).toBeTruthy();

    });


    it("reports only the mobile number error", () => {

        const errors = validateLoginForm(
            "123",
            "SamplePassword123"
        );

        expect(errors.mobileNumber).toBeTruthy();
        expect(errors.password).toBeUndefined();

    });


    it("reports only the password error", () => {

        const errors = validateLoginForm(
            "9123456789",
            ""
        );

        expect(errors.mobileNumber).toBeUndefined();
        expect(errors.password).toBeTruthy();

    });


    it("rejects passwords exceeding BCrypt limits", () => {

        const errors = validateLoginForm(
            "9123456789",
            "a".repeat(73)
        );

        expect(errors.password).toBeTruthy();

    });


    it("returns a fresh validation result each time", () => {

        const invalid = validateLoginForm("", "");

        const valid = validateLoginForm(
            "9123456789",
            "SamplePassword123"
        );

        expect(invalid.mobileNumber).toBeTruthy();
        expect(valid).toEqual({});

    });

});
