package com.hatchtracker.controller;

import com.hatchtracker.entity.AdminUser;
import com.hatchtracker.enums.UserRole;
import com.hatchtracker.repository.AdminUserRepository;
import com.hatchtracker.util.PasswordValidator;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DataIntegrityViolationException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admins")
public class AdminManagementController {
    private final AdminUserRepository users;
    private final PasswordEncoder encoder;
    public AdminManagementController(AdminUserRepository users, PasswordEncoder encoder) {
        this.users=users; this.encoder=encoder;
    }
    public record View(Long id,String name,String mobileNumber,UserRole role,boolean enabled) {}
    public record Details(String name,String mobileNumber) {}
    public record Create(String name,String mobileNumber,String password,String confirmPassword) {}
    public record Password(String password,String confirmPassword) {}
    public record Status(Boolean enabled) {}
    private View view(AdminUser a){return new View(a.getId(),a.getName(),a.getMobileNumber(),a.getRole(),a.isEnabled());}
    private String name(String value){if(value==null||value.isBlank()||value.trim().length()>100) throw new IllegalArgumentException("Enter a name of 1 to 100 characters.");return value.trim();}
    private String mobile(String value){if(value==null||!value.matches("[6-9][0-9]{9}"))throw new IllegalArgumentException("Enter a valid 10-digit Indian mobile number.");return value;}
    private String hash(String password,String confirmation){PasswordValidator.validatePassword(password);PasswordValidator.validateConfirmation(password,confirmation);return encoder.encode(password);}
    private AdminUser target(Long id){AdminUser a=users.findByIdForUpdate(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));if(a.getRole()!=UserRole.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN);return a;}
    private void unique(String number,Long id){if(users.findByMobileNumber(number).filter(a->!a.getId().equals(id)).isPresent())throw new IllegalArgumentException("Mobile number already belongs to an account.");}
    @GetMapping
    public ResponseEntity<List<View>> list(){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(users.findAll().stream().map(this::view).sorted(java.util.Comparator.comparing(View::id)).toList());}
    @PostMapping @Transactional
    public ResponseEntity<View> create(@RequestBody Create in){String n=name(in.name()),m=mobile(in.mobileNumber());unique(m,null);AdminUser a=new AdminUser(n,m,hash(in.password(),in.confirmPassword()));a.setRole(UserRole.ADMIN);return ResponseEntity.status(201).body(view(users.saveAndFlush(a)));}
    @PutMapping("/{id}") @Transactional
    public View edit(@PathVariable Long id,@RequestBody Details in){AdminUser a=target(id);String n=name(in.name()),m=mobile(in.mobileNumber());unique(m,id);a.setName(n);a.setMobileNumber(m);return view(users.saveAndFlush(a));}
    @PutMapping("/{id}/password") @Transactional
    public View password(@PathVariable Long id,@RequestBody Password in){AdminUser a=target(id);a.changePassword(hash(in.password(),in.confirmPassword()));return view(users.saveAndFlush(a));}
    @PutMapping("/{id}/status") @Transactional
    public View status(@PathVariable Long id,@RequestBody Status in){AdminUser a=target(id);if(in.enabled()==null)throw new IllegalArgumentException("Choose account status.");a.setEnabled(in.enabled());return view(users.saveAndFlush(a));}
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String,String>> invalid(IllegalArgumentException e){return ResponseEntity.badRequest().body(Map.of("message",e.getMessage()==null?"Invalid input":e.getMessage()));}
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String,String>> conflict(){return ResponseEntity.status(409).body(Map.of("message","Account conflicts with an existing record."));}
}
