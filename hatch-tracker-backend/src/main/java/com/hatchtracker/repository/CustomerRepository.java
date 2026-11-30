
package com.hatchtracker.repository;

import com.hatchtracker.entity.Customer;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CustomerRepository
        extends JpaRepository<Customer, Long> {

    List<Customer> findByPhoneNumber(String phoneNumber);

    List<Customer> findByNameContainingIgnoreCase(String name);

    List<Customer> findByVillageContainingIgnoreCase(String village);

}
