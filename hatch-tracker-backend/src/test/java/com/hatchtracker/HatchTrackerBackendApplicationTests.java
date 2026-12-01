package com.hatchtracker;

import com.hatchtracker.repository.AdminUserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(locations = "classpath:application-test.properties")
class HatchTrackerBackendApplicationTests {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private AdminUserRepository adminUsers;

    @Test
    void contextLoads() throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            assertEquals("hatch_tracker_test", connection.getCatalog());
        }
    }

    // Verify the actual native FOR UPDATE query on the dedicated local MySQL DB.
    @Test
    @Transactional
    void locksExistingAdministratorUsingNativeQuery() {
        var existing = adminUsers.findAll().stream().findFirst().orElseThrow();
        var locked = adminUsers.findByIdForUpdate(existing.getId()).orElseThrow();
        assertEquals(existing.getId(), locked.getId());
    }
}
