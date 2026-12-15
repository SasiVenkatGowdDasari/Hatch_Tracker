import {describe,it,expect} from "vitest";
import {customerPaymentTotals,deliveryPaymentAllowed} from "./customerPayment";
describe("delivery payment and customer totals",()=>{
 it("allows owner confirmed partial only",()=>{
   const p={payment:"PARTIAL",validAdvance:true,paidAfter:100000,afterCollection:200000,isOwner:true,confirmed:true};
   expect(deliveryPaymentAllowed(p)).toBe(true);
   expect(deliveryPaymentAllowed({...p,isOwner:false})).toBe(false);
   expect(deliveryPaymentAllowed({...p,confirmed:false})).toBe(false);
   expect(deliveryPaymentAllowed({...p,paidAfter:0})).toBe(false);
   expect(deliveryPaymentAllowed({...p,afterCollection:0,isOwner:false,confirmed:false})).toBe(true);
 });
 it("includes delivered outstanding and does not count waived service",()=>expect(customerPaymentTotals([{status:"DELIVERED",totalAmount:3000,receivedAmount:1000,remainingAmount:2000},{status:"CANDLED",totalAmount:600,receivedAmount:600,remainingAmount:0},{paymentStatus:"WAIVED",totalAmount:0,receivedAmount:0,remainingAmount:0}])).toEqual({billed:3600,paid:1600,pending:2000}));
});
