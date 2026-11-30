
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_BYTES = 72;


// BCrypt uses a maximum of 72 UTF-8 bytes.

export function getPasswordByteLength(password) {

    return new TextEncoder().encode(password).length;
}


export function getPasswordRequirements(
    currentPassword,
    newPassword,
    confirmPassword
) {

    return {

        minimumLength:
            newPassword.length >= MIN_PASSWORD_LENGTH,

        maximumBytes:
            newPassword.length > 0 &&
            getPasswordByteLength(newPassword) <= MAX_PASSWORD_BYTES,

        differentPassword:
            newPassword.length > 0 &&
            newPassword !== currentPassword,

        passwordsMatch:
            newPassword.length > 0 &&
            newPassword === confirmPassword

    };
}


export function validateChangePasswordForm(
    currentPassword,
    newPassword,
    confirmPassword
) {

    const errors = {};


    // Current password validation

    if (!currentPassword.trim()) {

        errors.currentPassword =
            "Current password is required.";

    } else if (
        getPasswordByteLength(currentPassword) >
        MAX_PASSWORD_BYTES
    ) {

        errors.currentPassword =
            "Current password exceeds the allowed length.";
    }


    // New password validation

    if (!newPassword.trim()) {

        errors.newPassword =
            "New password is required.";

    } else if (
        newPassword.length < MIN_PASSWORD_LENGTH
    ) {

        errors.newPassword =
            "New password must contain at least 12 characters.";

    } else if (
        getPasswordByteLength(newPassword) >
        MAX_PASSWORD_BYTES
    ) {

        errors.newPassword =
            "New password must not exceed 72 UTF-8 bytes.";

    } else if (
        currentPassword === newPassword
    ) {

        errors.newPassword =
            "New password must be different from the current password.";
    }


    // Confirm password validation

    if (!confirmPassword) {

        errors.confirmPassword =
            "Please confirm your new password.";

    } else if (
        newPassword !== confirmPassword
    ) {

        errors.confirmPassword =
            "Passwords do not match.";
    }


    return errors;
}
