
package com.hatchtracker.config;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.repository.AdminUserRepository;

import org.springframework.boot.CommandLineRunner;
import org.springframework.beans.factory.annotation.Value;

import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.stereotype.Component;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.charset.StandardCharsets;

@Component
public class AdminInitializer
        implements CommandLineRunner {

    private static final Logger logger =
        LoggerFactory.getLogger(AdminInitializer.class);

    private final AdminUserRepository adminUserRepository;

    private final PasswordEncoder passwordEncoder;


    @Value("${app.admin.name:Administrator}")
    private String adminName;

    @Value("${app.admin.mobile:}")
    private String adminMobile;

    @Value("${app.admin.password:}")
    private String adminPassword;


    // Constructor Injection

    public AdminInitializer(
        AdminUserRepository adminUserRepository,
        PasswordEncoder passwordEncoder
    ) {
        this.adminUserRepository = adminUserRepository;
        this.passwordEncoder = passwordEncoder;
    }


    // Execute During Application Startup

    @Override
    public void run(String... args) {

        // Prevent Duplicate Administrator Creation

        if (adminUserRepository.count() > 0) {

            logger.info("Administrator already exists.");

            return;
        }


        // Validate Administrator Name

        if (adminName.isBlank() ||
            adminName.trim().length() > 100) {

            throw new IllegalStateException(
                "Invalid administrator name."
            );
        }


        // Validate Required Credentials

        if (adminMobile.isBlank() ||
            adminPassword.isBlank()) {

            throw new IllegalStateException(
                "Initial administrator credentials are missing."
            );
        }


        // Validate Mobile Number

        if (!adminMobile.matches("[6-9][0-9]{9}")) {

            throw new IllegalStateException(
                "Enter a valid 10-digit Indian mobile number."
            );
        }


        // Validate Minimum Password Length

        if (adminPassword.length() < 12) {

            throw new IllegalStateException(
                "Password must contain at least 12 characters."
            );
        }


        // Validate BCrypt Maximum Password Size

        if (adminPassword.getBytes(
            StandardCharsets.UTF_8
        ).length > 72) {

            throw new IllegalStateException(
                "Password exceeds BCrypt's 72-byte limit."
            );
        }


        // Hash Administrator Password

        String passwordHash =
            passwordEncoder.encode(adminPassword);


        // Create Administrator Object

        AdminUser admin = new AdminUser(
            adminName.trim(),
            adminMobile,
            passwordHash
        );


        // Assign Administrator Role

        admin.setRole(UserRole.OWNER);

        admin.setEnabled(true);


        // Save Administrator Into MySQL

        adminUserRepository.save(admin);

        logger.info(
            "Initial administrator created successfully."
        );
    }
}
