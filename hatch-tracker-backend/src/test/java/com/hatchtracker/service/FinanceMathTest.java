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
    @Test void retainEqualReserveAfterUnequalWithdrawals(){
        var p=FinanceMath.distribute(n("554.00"),n("677.00"),n("1231.00"),n("0.00"),n("100.00"));
        assertEquals(n("504.00"),p.nagababu());assertEquals(n("627.00"),p.sasi());
    }
    @Test void reserveCappedAtSmallerShareAndOddPaisePreserved(){
        var p=FinanceMath.distribute(n("2.00"),n("100.00"),n("102.00"),n("0.00"),n("10.01"));
        assertEquals(n("0.00"),p.nagababu());assertEquals(n("91.99"),p.sasi());
        var q=FinanceMath.distribute(n("5.00"),n("5.00"),n("10.00"),n("0.00"),n("0.01"));
        assertEquals(n("5.00"),q.nagababu());assertEquals(n("4.99"),q.sasi());
        assertThrows(IllegalArgumentException.class,()->FinanceMath.distribute(n("5"),n("5"),n("10"),n("0"),n("11")));
    }
    @Test void validatesAmounts(){assertThrows(IllegalArgumentException.class,()->FinanceMath.amount(n("1.001"),false));assertThrows(IllegalArgumentException.class,()->FinanceMath.amount(n("-1"),true));assertThrows(IllegalArgumentException.class,()->FinanceMath.amount(n("0"),false));assertEquals(n("12.30"),FinanceMath.amount(n("12.3"),false));}
}
