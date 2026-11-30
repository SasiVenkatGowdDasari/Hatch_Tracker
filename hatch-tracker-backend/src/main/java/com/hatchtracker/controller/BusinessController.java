package com.hatchtracker.controller;

import com.hatchtracker.service.BusinessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api")
public class BusinessController {
    private final BusinessService service;
    public BusinessController(BusinessService service) { this.service = service; }
    public record CustomerInput(@Size(max=100) String name,
        @NotBlank @Size(max=100) String village,
        @NotBlank @Pattern(regexp="[6-9][0-9]{9}") String phoneNumber, @Size(max=100) String firstName, @Size(max=100) String lastName) {
        public CustomerInput(String name,String village,String phoneNumber){this(name,village,phoneNumber,null,null);}
    }
    public record BatchInput(Long customerId, @Valid CustomerInput customer,
        @NotNull @Min(1) @Max(2000) Integer totalEggs,
        @NotNull LocalDate receivedDate, LocalDate incubationStartDate, @Pattern(regexp="PAID|PENDING|PARTIAL") String paymentStatus, Integer pricePerEgg, java.math.BigDecimal amountReceived) {
        public BatchInput(Long customerId, CustomerInput customer, Integer totalEggs, LocalDate receivedDate, LocalDate incubationStartDate, String paymentStatus) { this(customerId,customer,totalEggs,receivedDate,incubationStartDate,paymentStatus,null,null); }
    }
    public record StartInput(@NotNull LocalDate incubationStartDate) {}
    @ExceptionHandler(IllegalArgumentException.class)
    public org.springframework.http.ResponseEntity<java.util.Map<String,String>> invalidBusinessInput(IllegalArgumentException e) {
        return org.springframework.http.ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()==null?"Invalid business input":e.getMessage()));
    }
    @GetMapping("/customers") public Object customers() { return service.customers(); }
    @PutMapping("/customers/{id}") public Object update(@PathVariable Long id,@Valid @RequestBody CustomerInput input) { return service.update(id,input); }
    @GetMapping("/batches") public Object batches(@RequestParam(defaultValue="") String keyword) { return service.batches(keyword); }
    @PostMapping("/batches") @ResponseStatus(HttpStatus.CREATED)
    public Object create(@Valid @RequestBody BatchInput input) { return service.create(input); }
    @PostMapping("/batches/{id}/start") public Object start(@PathVariable Long id,@Valid @RequestBody StartInput input) { return service.start(id,input.incubationStartDate()); }
    public record BatchEdit(@NotBlank String action,@NotNull LocalDate date,@Min(0) Integer count,boolean removalConfirmed, @Pattern(regexp="PAID|PENDING|PARTIAL") String paymentStatus, Integer pricePerEgg, java.math.BigDecimal amountReceived) {}
    @PostMapping("/batches/{id}/edit") public Object edit(@PathVariable Long id,@Valid @RequestBody BatchEdit input) { return service.editBatch(id,input); }
    @GetMapping("/dashboard") public Object dashboard() { return service.dashboard(); }
    @GetMapping("/capacity") public Object capacity() { return service.capacity(); }
    @DeleteMapping("/batches/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBatch(@PathVariable Long id,@RequestParam(defaultValue="false") boolean removalConfirmed) { service.deleteBatch(id,removalConfirmed); }
    @DeleteMapping("/customers/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCustomer(@PathVariable Long id,@RequestParam(defaultValue="false") boolean removalConfirmed) { service.deleteCustomer(id,removalConfirmed); }
}
