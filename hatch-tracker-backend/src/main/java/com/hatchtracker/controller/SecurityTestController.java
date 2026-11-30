
package com.hatchtracker.controller;

import org.springframework.context.annotation.Profile;

import org.springframework.security.core.Authentication;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@Profile("dev")
@RequestMapping("/api/admin")
public class SecurityTestController {

    @GetMapping("/test")
    public Map<String, Object> testSecurity(
        Authentication authentication
    ) {

        return Map.of(

            "authenticated", true,

            "message", "Administrator access granted",

            "mobileNumber", authentication.getName()
        );
    }
}
