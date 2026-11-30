
package com.hatchtracker.security;

import com.hatchtracker.entity.AdminUser;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

import java.io.Serial;
import java.util.List;

public class AdminPrincipal extends User {

    @Serial
    private static final long serialVersionUID = 1L;


    private final Long adminId;

    private final long securityVersion;


    // Constructor

    public AdminPrincipal(AdminUser admin) {

        super(

            admin.getMobileNumber(),

            admin.getPasswordHash(),

            admin.isEnabled(),

            true,

            true,

            true,

            List.of(
                new SimpleGrantedAuthority(
                    "ROLE_" + admin.getRole().name()
                )
            )
        );

        this.adminId = admin.getId();

        this.securityVersion =
            admin.getSecurityVersion();
    }


    // Get Administrator ID

    public Long getAdminId() {

        return adminId;
    }


    // Get Security Version

    public long getSecurityVersion() {

        return securityVersion;
    }
}
