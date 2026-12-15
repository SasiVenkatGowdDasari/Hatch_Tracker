package com.hatchtracker.service;
import com.hatchtracker.entity.Payment;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class FinanceHistoryGuardTest {
 @Test void cutoffKeepsOnlyReconciledReceipts(){
  var cutoff=LocalDate.of(2026,12,15);
  var old=new Payment.Receipt(new BigDecimal("100.00"),cutoff.minusDays(1));
  var later=new Payment.Receipt(new BigDecimal("100"),cutoff);
  assertEquals(List.of("2026-12-14|COLLECTION|100"),FinanceHistoryGuard.historical(List.of(old,later),cutoff));
  assertNotEquals(FinanceHistoryGuard.historical(List.of(old),cutoff),FinanceHistoryGuard.historical(List.of(later),cutoff));
 }
}
