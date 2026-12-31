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
        @NotBlank @Pattern(regexp="[6-9][0-9]{9}") String phoneNumber, @Size(max=100) String firstName, @Size(max=100) String lastName, @Pattern(regexp="(?:[6-9][0-9]{9})?") String alternativePhoneNumber) {
        public CustomerInput(String name,String village,String phoneNumber,String firstName,String lastName){this(name,village,phoneNumber,firstName,lastName,null);}
        public CustomerInput(String name,String village,String phoneNumber){this(name,village,phoneNumber,null,null,null);}
    }
    public record BatchInput(Long customerId, @Valid CustomerInput customer,
        @NotNull @Min(1) @Max(2000) Integer totalEggs,
        @NotNull LocalDate receivedDate, LocalDate incubationStartDate, @Pattern(regexp="PAID|PENDING|PARTIAL|WAIVED") String paymentStatus, Integer pricePerEgg, java.math.BigDecimal amountReceived, @Size(max=500) String waiverReason) {
        public BatchInput(Long customerId, CustomerInput customer, Integer totalEggs, LocalDate receivedDate, LocalDate incubationStartDate, String paymentStatus,Integer pricePerEgg, java.math.BigDecimal amountReceived){this(customerId,customer,totalEggs,receivedDate,incubationStartDate,paymentStatus,pricePerEgg,amountReceived,null);}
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
    public record BatchEdit(@NotBlank String action,@NotNull LocalDate date,@Min(0) Integer count,boolean removalConfirmed, @Pattern(regexp="PAID|PENDING|PARTIAL") String paymentStatus, Integer pricePerEgg, java.math.BigDecimal amountReceived, Boolean confirmOutstandingDelivery) {
        public BatchEdit(String action,LocalDate date,Integer count,boolean removalConfirmed,String paymentStatus,Integer pricePerEgg,java.math.BigDecimal amountReceived){this(action,date,count,removalConfirmed,paymentStatus,pricePerEgg,amountReceived,false);}
    }
    @PostMapping("/batches/{id}/place-eggs-down") public Object placeEggsDown(@PathVariable Long id){return service.placeEggsDown(id);}
    @PostMapping("/batches/{id}/edit") public Object edit(@PathVariable Long id,@Valid @RequestBody BatchEdit input) { return service.editBatch(id,input); }
    public record PaymentCorrection(@NotNull @Min(1) @Max(100000) Integer pricePerEgg,@NotNull com.hatchtracker.enums.PaymentStatus status,@NotNull java.math.BigDecimal amount,LocalDate paymentDate,@NotBlank @Size(max=500) String reason,@NotBlank @Pattern(regexp="CORRECT|REFUND|WAIVE") String operation) {}
    public record DateCorrection(@NotNull LocalDate receivedDate,LocalDate incubationStartDate,@NotBlank @Size(max=500) String reason,@Min(1) @Max(2000) Integer totalEggs) {
        public DateCorrection(LocalDate receivedDate,LocalDate incubationStartDate,String reason){this(receivedDate,incubationStartDate,reason,null);}
    }
    @PostMapping("/batches/{id}/payment-correction") public Object correctPayment(@PathVariable Long id,@Valid @RequestBody PaymentCorrection input){return service.correctPayment(id,input);}
    @PostMapping("/batches/{id}/date-correction") public Object correctDates(@PathVariable Long id,@Valid @RequestBody DateCorrection input){return service.correctDates(id,input);}
    public record CandlingCorrection(@NotNull @Min(0) @Max(2000) Integer expectedVeinedEggs,@NotNull @Min(0) @Max(2000) Integer veinedEggs,@NotBlank @Size(max=500) String reason, @AssertTrue boolean confirmed) {}
    @PostMapping("/batches/{id}/candling-correction") public Object correctCandling(@PathVariable Long id,@Valid @RequestBody CandlingCorrection input){return service.correctCandling(id,input);}
    public record HatchCountInput(@Min(0) @Max(2000) Integer expectedCount,@NotNull @Min(0) @Max(2000) Integer count) {}
    @PostMapping("/batches/{id}/hatch-count") public Object updateHatchCount(@PathVariable Long id,@Valid @RequestBody HatchCountInput input){return service.updateHatchCount(id,input);}
    public record HatchCorrection(@NotNull @Min(0) @Max(2000) Integer expectedHatchedChicks,@NotNull @Min(0) @Max(2000) Integer hatchedChicks,@NotBlank @Size(max=500) String reason,@AssertTrue boolean confirmed) {}
    @PostMapping("/batches/{id}/hatch-correction") public Object correctHatch(@PathVariable Long id,@Valid @RequestBody HatchCorrection input){return service.correctHatch(id,input);}
    @GetMapping("/batches/{id}/hatch-audit") public Object hatchAudit(@PathVariable Long id){return service.hatchAudit(id);}
    public record DiscountCorrection(@NotNull java.math.BigDecimal expectedGross,@NotNull java.math.BigDecimal expectedDiscount,@NotNull java.math.BigDecimal expectedReceived,@NotNull @DecimalMin("0") java.math.BigDecimal discount,@NotNull @DecimalMin("0") java.math.BigDecimal collection,LocalDate paymentDate,@NotBlank @Size(max=500) String reason,@AssertTrue boolean confirmed){}
    @PostMapping("/batches/{id}/discount-correction") public Object correctDiscount(@PathVariable Long id,@Valid @RequestBody DiscountCorrection input){return service.correctDiscount(id,input);}
    @GetMapping("/batches/{id}/candling-audit") public Object candlingAudit(@PathVariable Long id){return service.candlingAudit(id);}
    @GetMapping("/batches/{id}/payment-audit") public Object paymentAudit(@PathVariable Long id){return service.paymentAudit(id);}
    @GetMapping("/dashboard") public Object dashboard() { return service.dashboard(); }
    @GetMapping("/capacity") public Object capacity() { return service.capacity(); }
    @DeleteMapping("/batches/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBatch(@PathVariable Long id,@RequestParam(defaultValue="false") boolean removalConfirmed) { service.deleteBatch(id,removalConfirmed); }
    @DeleteMapping("/customers/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCustomer(@PathVariable Long id,@RequestParam(defaultValue="false") boolean removalConfirmed) { service.deleteCustomer(id,removalConfirmed); }
}


