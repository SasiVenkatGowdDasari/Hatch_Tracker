package com.hatchtracker.entity;
import com.hatchtracker.enums.PaymentStatus;
import java.math.BigDecimal;
import java.time.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class PaymentUpgradeTest {
 private final LocalDate today=LocalDate.now(ZoneId.of("Asia/Kolkata"));
 private Payment bill(int eggs){return new Payment(new IncubationBatch(new Customer("Sai Venkat","9876543210","Test village"),"VS - 01/01/26",eggs,today.minusDays(2)),today.minusDays(2));}
 private void money(int n,BigDecimal v){assertEquals(0,BigDecimal.valueOf(n).compareTo(v));}
 @Test void customRateIsPerBatch(){var a=bill(10);var b=bill(10);a.changePricePerEgg(10);b.changePricePerEgg(25);money(100,a.getTotalAmount());money(250,b.getTotalAmount());}
 @Test void waiverIsNotIncome(){var a=bill(10);a.waiveAfterRefund(30);assertEquals(PaymentStatus.WAIVED,a.getPaymentStatus());assertTrue(a.isSettled());money(0,a.getTotalAmount());money(300,a.getWaivedAmount());money(0,a.getReceivedAmount());money(0,a.getRemainingAmount());assertThrows(IllegalArgumentException.class,()->a.collect(BigDecimal.ONE,today,false));}
 @Test void correctionAfterPaid(){var a=bill(10);a.markAsPaid(today);a.correct(10,PaymentStatus.PARTIAL,BigDecimal.valueOf(40),today);money(100,a.getTotalAmount());money(40,a.getReceivedAmount());money(60,a.getRemainingAmount());assertEquals(PaymentStatus.PARTIAL,a.getPaymentStatus());a.correct(10,PaymentStatus.WAIVED,BigDecimal.ZERO,null);money(0,a.getReceivedAmount());a.correct(25,PaymentStatus.PENDING,BigDecimal.ZERO,null);money(250,a.getRemainingAmount());}
 @Test void refundPreservesCashHistory(){var a=bill(10);a.markAsPaid(today.minusDays(1));assertThrows(IllegalArgumentException.class,()->a.waiveAfterRefund(30));a.refund(BigDecimal.valueOf(300),today);assertEquals(2,a.getReceipts().size());money(-300,a.getReceipts().get(1).getAmount());money(0,a.getReceivedAmount());a.waiveAfterRefund(30);assertEquals(2,a.getReceipts().size());money(0,a.getRemainingAmount());}
 @Test void rejectsInvalidAmounts(){var a=bill(10);assertThrows(IllegalArgumentException.class,()->a.correct(10,PaymentStatus.PARTIAL,BigDecimal.valueOf(100),today));assertThrows(IllegalArgumentException.class,()->a.correct(0,PaymentStatus.WAIVED,BigDecimal.ZERO,null));assertThrows(IllegalArgumentException.class,()->a.refund(BigDecimal.ONE,today));}
 @Test void datesMustPreserveReceipts(){var a=bill(10);a.collect(BigDecimal.TEN,today.minusDays(1),false);assertThrows(IllegalArgumentException.class,()->a.correctBillingDate(today));}
 @Test void eggCorrectionPreservesPartialReceipts(){var p=bill(10);p.collect(BigDecimal.valueOf(100),today,false);p.correctEggCount(12);p.getBatch().setTotalEggs(12);money(360,p.getTotalAmount());money(100,p.getReceivedAmount());money(260,p.getRemainingAmount());assertEquals(1,p.getReceipts().size());assertEquals(today,p.getReceipts().get(0).getDate());}
 @Test void eggCorrectionNeverInventsCash(){var p=bill(10);p.markAsPaid(today);p.correctEggCount(12);p.getBatch().setTotalEggs(12);money(360,p.getTotalAmount());money(300,p.getReceivedAmount());money(60,p.getRemainingAmount());assertEquals(PaymentStatus.PARTIAL,p.getPaymentStatus());}
 @Test void lowerCountCannotEraseCollectedMoney(){var p=bill(10);p.markAsPaid(today);assertThrows(IllegalArgumentException.class,()->p.correctEggCount(9));money(300,p.getReceivedAmount());money(300,p.getTotalAmount());}
 @Test void waivedEggCorrectionKeepsZeroPayable(){var p=bill(10);p.waiveAfterRefund(30);p.correctEggCount(12);p.getBatch().setTotalEggs(12);money(360,p.getWaivedAmount());money(0,p.getTotalAmount());money(0,p.getReceivedAmount());assertEquals(PaymentStatus.WAIVED,p.getPaymentStatus());}
 @Test void lowerCountCanSettlePartialBillWithoutNewCash(){var p=bill(10);p.collect(BigDecimal.valueOf(150),today,false);p.correctEggCount(5);p.getBatch().setTotalEggs(5);money(150,p.getReceivedAmount());money(0,p.getRemainingAmount());assertEquals(PaymentStatus.PAID,p.getPaymentStatus());assertEquals(today,p.getPaidDate());}
 @Test void discountAndCollectionThenReverseAndCollectBalance(){
    var p=bill(40);p.changePricePerEgg(25);
    p.adjustDiscount(BigDecimal.valueOf(200),BigDecimal.valueOf(800),today.minusDays(1));
    money(800,p.getTotalAmount());money(200,p.getDiscountAmount());money(800,p.getReceivedAmount());money(0,p.getRemainingAmount());assertEquals(PaymentStatus.PAID,p.getPaymentStatus());
    p.adjustDiscount(BigDecimal.ZERO,BigDecimal.ZERO,null);
    money(1000,p.getTotalAmount());money(800,p.getReceivedAmount());money(200,p.getRemainingAmount());assertEquals(PaymentStatus.PARTIAL,p.getPaymentStatus());assertEquals(1,p.getReceipts().size());
    p.collect(BigDecimal.valueOf(200),today,false);money(1000,p.getReceivedAmount());money(0,p.getRemainingAmount());assertEquals(2,p.getReceipts().size());assertEquals(today.minusDays(1),p.getReceipts().get(0).getDate());
 }
 @Test void applyingDiscountToExistingReceiptsDoesNotCreateCash(){
    var p=bill(40);p.changePricePerEgg(25);p.collect(BigDecimal.valueOf(800),today.minusDays(1),false);
    p.adjustDiscount(BigDecimal.valueOf(200),BigDecimal.ZERO,null);
    assertEquals(1,p.getReceipts().size());assertEquals(today.minusDays(1),p.getPaidDate());money(800,p.getReceivedAmount());
    p.correctEggCount(44);p.getBatch().setTotalEggs(44);money(900,p.getTotalAmount());money(100,p.getRemainingAmount());money(200,p.getDiscountAmount());
 }
 @Test void discountRejectsOverCollectionAndFullWaiver(){
    var p=bill(40);p.changePricePerEgg(25);
    assertThrows(IllegalArgumentException.class,()->p.adjustDiscount(BigDecimal.valueOf(1000),BigDecimal.ZERO,null));
    assertThrows(IllegalArgumentException.class,()->p.adjustDiscount(BigDecimal.valueOf(200),BigDecimal.valueOf(801),today));
    assertThrows(IllegalArgumentException.class,()->p.adjustDiscount(new BigDecimal("1.23"),BigDecimal.ZERO,null));
    money(1000,p.getTotalAmount());money(0,p.getReceivedAmount());
 }
 @Test void correctingPaymentRetainsDiscount(){
    var p=bill(40);p.changePricePerEgg(25);p.adjustDiscount(BigDecimal.valueOf(200),BigDecimal.valueOf(800),today);
    p.correct(25,PaymentStatus.PARTIAL,BigDecimal.valueOf(700),today);
    money(200,p.getDiscountAmount());money(100,p.getRemainingAmount());money(700,p.getReceivedAmount());
 }
}

