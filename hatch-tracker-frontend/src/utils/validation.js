
export function validateMobileNumber(mobileNumber) {

    if (typeof mobileNumber !== "string") {
        return "Mobile number is required.";
    }

    const mobile = mobileNumber.trim();

    if (!mobile) {
        return "Please enter your mobile number.";
    }

    if (!/^[6-9]\d{9}$/.test(mobile)) {
        return "Enter a valid 10-digit Indian mobile number.";
    }

    return "";
}


export function validateLoginPassword(password) {

    if (typeof password !== "string" || !password) {
        return "Please enter your password.";
    }

    const byteLength =
        new TextEncoder().encode(password).length;

    if (byteLength > 72) {
        return "Password cannot exceed 72 UTF-8 bytes.";
    }

    return "";
}


export function validateLoginForm(mobileNumber, password) {

    const errors = {};

    const mobileError =
        validateMobileNumber(mobileNumber);

    const passwordError =
        validateLoginPassword(password);

    if (mobileError) {
        errors.mobileNumber = mobileError;
    }

    if (passwordError) {
        errors.password = passwordError;
    }

    return errors;
}
