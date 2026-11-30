
package com.hatchtracker.exception;

// import org.slf4j.Logger;
// import org.slf4j.LoggerFactory;

import org.springframework.http.CacheControl;
// import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.http.converter.HttpMessageNotReadableException;

import org.springframework.web.bind.MethodArgumentNotValidException;

import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String,Object>> uploadTooLarge(){return ResponseEntity.status(413).body(Map.of("message","Video exceeds the 1 GB upload limit.","status",413));}

    // private static final Logger logger =
    //     LoggerFactory.getLogger(
    //         GlobalExceptionHandler.class
    //     );


    // ==========================================
    // REQUEST VALIDATION ERRORS
    // ==========================================

    @ExceptionHandler(
        MethodArgumentNotValidException.class
    )
    public ResponseEntity<Map<String, Object>>
        handleValidationException(

            MethodArgumentNotValidException exception

        ) {

        Map<String, String> errors =
            new LinkedHashMap<>();


        exception.getBindingResult()

            .getFieldErrors()

            .forEach(error -> {

                errors.putIfAbsent(

                    error.getField(),

                    "Invalid or missing value"
                );
            });


        return ResponseEntity

            .badRequest()

            .cacheControl(
                CacheControl.noStore()
            )

            .body(Map.of(

                "success", false,

                "status", 400,

                "message",
                "Request validation failed",

                "errors", errors
            ));
    }


    // ==========================================
    // INVALID JSON REQUEST
    // ==========================================

    @ExceptionHandler(
        HttpMessageNotReadableException.class
    )
    public ResponseEntity<Map<String, Object>>
        handleInvalidJson(

            HttpMessageNotReadableException exception

        ) {

        return ResponseEntity

            .badRequest()

            .cacheControl(
                CacheControl.noStore()
            )

            .body(Map.of(

                "success", false,

                "status", 400,

                "message",
                "Invalid or missing JSON request body"
            ));
    }


    // ==========================================
    // HTTP STATUS EXCEPTIONS
    // ==========================================

    @ExceptionHandler(
        ResponseStatusException.class
    )
    public ResponseEntity<Map<String, Object>>
        handleResponseStatusException(

            ResponseStatusException exception

        ) {

        int status =
            exception.getStatusCode().value();


        String message = switch (status) {

            case 400 -> "Invalid request";
            case 413, 422 -> exception.getReason() == null ? "Video cannot be processed" : exception.getReason();

            case 401 -> "Authentication required";

            case 403 -> "Access denied";

            case 404 -> "Resource not found";

            case 409 -> "Request conflict";

            case 429 -> "Too many requests";

            default -> status >= 500

                ? "Internal server error"

                : "Request could not be completed";
        };


        return ResponseEntity

            .status(exception.getStatusCode())

            .cacheControl(
                CacheControl.noStore()
            )

            .body(Map.of(

                "success", false,

                "status", status,

                "message", message
            ));
    }


    // ==========================================
    // INVALID BUSINESS INPUT
    // ==========================================

    @ExceptionHandler(
        IllegalArgumentException.class
    )
    public ResponseEntity<Map<String, Object>>
        handleIllegalArgumentException(

            IllegalArgumentException exception

        ) {

        return ResponseEntity

            .badRequest()

            .cacheControl(
                CacheControl.noStore()
            )

            .body(Map.of(

                "success", false,

                "status", 400,

                "message", "Invalid request data"
            ));
    }
}
