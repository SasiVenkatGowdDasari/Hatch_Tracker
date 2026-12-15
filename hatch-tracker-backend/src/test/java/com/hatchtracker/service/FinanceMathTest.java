package com.hatchtracker.service;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class FinanceMathTest {
    private BigDecimal n(String s){return new BigDecimal(s);}
    @Test void equalShareAndIndependentWithdrawals(){var half=FinanceMath.half(n("10000"));assertEquals(n("3000.00"),half.subtract(n("2000")));assertEquals(n("4500.00"),half.subtract(n("500")));assertEquals(n("7500"),n("10000").subtract(n("2000")).subtract(n("500")));}
    @Test void oddPaisePreserved(){var p=n("1.01");var a=FinanceMath.half(p);assertEquals(n("0.50"),a);assertEquals(n("0.51"),p.subtract(a));}
    @Test void noOverdraw(){assertThrows(IllegalArgumentException.class,()->FinanceMath.validateWithdrawal(n("1001"),n("1000"),n("3000")));assertThrows(IllegalArgumentException.class,()->FinanceMath.validateWithdrawal(n("1001"),n("3000"),n("1000")));}
    @Test void liabilityAndReserve(){assertEquals(n("6500"),FinanceMath.available(n("10000"),n("2500"),n("1000")));assertEquals(0,FinanceMath.available(n("100"),n("200"),n("0")).signum());}
    @Test void validatesAmounts(){assertThrows(IllegalArgumentException.class,()->FinanceMath.amount(n("1.001"),false));assertThrows(IllegalArgumentException.class,()->FinanceMath.amount(n("-1"),true));assertThrows(IllegalArgumentException.class,()->FinanceMath.amount(n("0"),false));assertEquals(n("12.30"),FinanceMath.amount(n("12.3"),false));}
}
