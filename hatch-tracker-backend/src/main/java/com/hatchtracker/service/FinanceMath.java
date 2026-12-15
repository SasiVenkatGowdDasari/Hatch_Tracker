package com.hatchtracker.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class FinanceMath {
    private FinanceMath() {}
    public static final BigDecimal ZERO = new BigDecimal("0.00");
    public static BigDecimal amount(BigDecimal n, boolean allowZero) {
        if(n==null || n.signum()<0 || (!allowZero&&n.signum()==0) || n.stripTrailingZeros().scale()>2 || n.compareTo(new BigDecimal("9999999999999.99"))>0)
            throw new IllegalArgumentException("Enter a valid rupee amount with at most two decimal places.");
        return n.setScale(2,RoundingMode.UNNECESSARY);
    }
    public static BigDecimal half(BigDecimal profit) {
        return profit.divide(BigDecimal.valueOf(2),2,RoundingMode.DOWN);
    }
    public static BigDecimal available(BigDecimal balance, BigDecimal liabilities, BigDecimal reserve) {
        return balance.subtract(liabilities.max(ZERO)).subtract(reserve).max(ZERO);
    }
    public static void validateWithdrawal(BigDecimal amount, BigDecimal share, BigDecimal available) {
        amount(amount,false);
        if(amount.compareTo(share)>0 || amount.compareTo(available)>0)
            throw new IllegalArgumentException("Withdrawal exceeds remaining share or available bank balance.");
    }
}
