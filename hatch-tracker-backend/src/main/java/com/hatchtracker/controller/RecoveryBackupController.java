package com.hatchtracker.controller;
import com.hatchtracker.service.BusinessService;
import com.hatchtracker.service.RecoveryMirror;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
@RestController @RequestMapping("/api/backup")
public class RecoveryBackupController {
    private final BusinessService business;private final RecoveryMirror mirror;
    public RecoveryBackupController(BusinessService business,RecoveryMirror mirror){this.business=business;this.mirror=mirror;}
    @GetMapping("/status") public Object status(){return mirror.status();}
    @PostMapping("/sync-pending") public Object syncPending(){return Map.of("requested",mirror.requestDrain());}
    @PostMapping("/sync") public Object sync(){business.seedMirror();return Map.of("message","Snapshot queued. Check backup status for successful synchronization.");}
}
