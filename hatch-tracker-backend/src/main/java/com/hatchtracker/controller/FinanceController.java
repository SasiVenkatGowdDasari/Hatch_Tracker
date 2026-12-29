package com.hatchtracker.controller;

import com.hatchtracker.service.FinanceService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
    private final FinanceService finance;
    public FinanceController(FinanceService finance){this.finance=finance;}
    @GetMapping public FinanceService.Summary summary(){return finance.summary();}
    @PostMapping("/historical-setup") public FinanceService.Summary historicalSetup(@RequestBody FinanceService.HistoricalSetup in){return finance.historicalSetup(in);}
    @PostMapping("/setup") public FinanceService.Summary setup(@RequestBody FinanceService.Setup in){return finance.setup(in);}
    @PostMapping("/entries") public FinanceService.Summary add(@RequestBody FinanceService.Input in){return finance.add(in);}
    @PutMapping("/entries/{id}") public FinanceService.Summary correct(@PathVariable long id,@RequestBody FinanceService.Correction in){return finance.correct(id,in);}
    @PostMapping("/settle") public FinanceService.Summary settle(@RequestBody FinanceService.Settlement in){return finance.settle(in);}
    @PostMapping("/expense-requests") public FinanceService.Summary submitExpense(@RequestBody FinanceService.ExpenseInput in){return finance.submitExpense(in);}
    @PostMapping("/expense-requests/{id}/review") public FinanceService.Summary reviewExpense(@PathVariable long id,@RequestBody FinanceService.ExpenseReview in){return finance.reviewExpense(id,in);}
    @GetMapping("/audit") public Object audit(){return finance.audit();}
}
