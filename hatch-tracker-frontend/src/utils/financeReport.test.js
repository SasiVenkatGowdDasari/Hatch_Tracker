import {describe,it,expect} from "vitest";
import {buildFinanceReport,financeCsv} from "./financeReport";
const data={opening:{startDate:"2026-11-01",bankBalance:0},entries:[{date:"2026-11-30",type:"COLLECTION",amount:10000,included:true,balance:10000},{date:"2026-12-01",type:"EXPENSE",amount:1500,included:true,balance:8500,name:"Electricity"},{date:"2026-12-02",type:"WITHDRAWAL",amount:2000,included:true,balance:6500,partner:"Nagababu"},{date:"2026-12-03",type:"PERSONAL_EXPENSE",amount:500,included:true,balance:6500,name:"=1+1"},{date:"2026-12-04",type:"REIMBURSEMENT",amount:500,included:true,balance:6000}]};
describe("finance statement",()=>{
 it("preserves opening balance and excludes withdrawals from profit",()=>{const r=buildFinanceReport(data,{year:"2026",month:"12"});expect(r.opening).toBe(10000);expect(r.expenses).toBe(2000);expect(r.withdrawals).toBe(2000);expect(r.profit).toBe(-2000);expect(r.closing).toBe(6000);});
 it("uses integer paise",()=>{const r=buildFinanceReport({opening:{startDate:"2026-12-01",bankBalance:0.1},entries:[{date:"2026-12-01",type:"COLLECTION",amount:0.2,included:true}]});expect(r.closing).toBe(0.3);});
 it("protects spreadsheet formulas",()=>{expect(financeCsv(buildFinanceReport(data))).toContain("'=1+1");});
 it("rejects disjoint month selection",()=>{expect(buildFinanceReport(data,{month:"12"}).valid).toBe(false);});
});
