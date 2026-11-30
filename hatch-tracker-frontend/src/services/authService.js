
import {
    apiGet,
    ApiError
} from "./api";

import {
    csrfPost
} from "./csrfService";


// ==========================================
// ADMINISTRATOR LOGIN
// ==========================================

export async function login(
    mobileNumber,
    password
) {

    const formData = new URLSearchParams();

    formData.set(
        "mobileNumber",
        mobileNumber.trim()
    );

    formData.set(
        "password",
        password
    );


    const result = await csrfPost(

        "/auth/login",

        formData,

        {
            headers: {

                "Content-Type":
                    "application/x-www-form-urlencoded"
            }
        }
    );


    if (result?.authenticated !== true) {

        throw new ApiError(
            "Unable to authenticate administrator."
        );
    }


    // Retrieve the authenticated administrator.

    return getCurrentAdmin();
}


// ==========================================
// GET CURRENT ADMINISTRATOR
// ==========================================

export async function getCurrentAdmin(
    options = {}
) {

    const admin = await apiGet(
        "/auth/me",
        options
    );


    if (
        admin?.authenticated !== true ||
        !["OWNER", "ADMIN"].includes(admin?.role)
    ) {

        throw new ApiError(
            "Invalid administrator session.",
            401
        );
    }


    return admin;
}


// ==========================================
// CHECK EXISTING SESSION
// ==========================================

export async function checkSession(
    options = {}
) {

    try {

        return await getCurrentAdmin(options);

    } catch (error) {

        if (
            error instanceof ApiError &&
            error.status === 401
        ) {

            return null;
        }

        throw error;
    }
}


// ==========================================
// ADMINISTRATOR LOGOUT
// ==========================================

export async function logout() {

    const result = await csrfPost(
        "/auth/logout"
    );


    if (result?.authenticated !== false) {

        throw new ApiError(
            "Unable to confirm logout."
        );
    }


    return result;
}


// ==========================================
// CHANGE ADMINISTRATOR PASSWORD
// ==========================================

export async function changePassword(

    currentPassword,

    newPassword,

    confirmPassword

) {

    const result = await csrfPost(

        "/auth/change-password",

        {
            currentPassword,

            newPassword,

            confirmPassword
        }
    );


    if (
        result?.success !== true ||
        result?.authenticated !== false
    ) {

        throw new ApiError(
            "Unable to confirm password change."
        );
    }


    return result;
}
