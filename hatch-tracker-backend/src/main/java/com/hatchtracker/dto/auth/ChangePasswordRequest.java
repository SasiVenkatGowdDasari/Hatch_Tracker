
package com.hatchtracker.dto.auth;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(

    @NotBlank
    @Size(max = 72)
    @JsonProperty(
        access = JsonProperty.Access.WRITE_ONLY
    )
    String currentPassword,


    @NotBlank
    @Size(max = 72)
    @JsonProperty(
        access = JsonProperty.Access.WRITE_ONLY
    )
    String newPassword,


    @NotBlank
    @Size(max = 72)
    @JsonProperty(
        access = JsonProperty.Access.WRITE_ONLY
    )
    String confirmPassword

) {

    @Override
    public String toString() {

        return "ChangePasswordRequest[REDACTED]";
    }
}
