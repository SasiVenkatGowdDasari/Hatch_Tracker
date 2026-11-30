package com.hatchtracker.config;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
@Component
public class IncubatorGuardInitializer implements CommandLineRunner {
    private final JdbcTemplate jdbc;
    public IncubatorGuardInitializer(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    @Override public void run(String... args) {
        jdbc.update("INSERT INTO incubator_guard (guard_id) VALUES (1) ON DUPLICATE KEY UPDATE guard_id = 1");
    }
}
