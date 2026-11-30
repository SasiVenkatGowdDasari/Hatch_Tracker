
package com.hatchtracker.security;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.repository.AdminUserRepository;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import org.springframework.stereotype.Service;

@Service
public class AdminUserDetailsService
        implements UserDetailsService {


    private final AdminUserRepository
        adminUserRepository;


    public AdminUserDetailsService(
        AdminUserRepository adminUserRepository
    ) {

        this.adminUserRepository =
            adminUserRepository;
    }


    @Override
    public UserDetails loadUserByUsername(
        String mobileNumber
    ) throws UsernameNotFoundException {


        AdminUser admin = adminUserRepository
            .findByMobileNumber(mobileNumber)

            .orElseThrow(
                () -> new UsernameNotFoundException(
                    "Invalid login credentials"
                )
            );


        return new AdminPrincipal(admin);
    }
}
