import {render,screen} from "@testing-library/react";
import {describe,it,expect} from "vitest";
import PaymentAuditHistory from "./PaymentAuditHistory";
const before={status:"PENDING",rate:30,payable:300,waived:0,collected:0,billingDate:"2026-12-11",paidDate:null,receipts:[]};
const after={...before,status:"WAIVED",payable:0,waived:300};
const entry={audit_id:1,actor_admin_id:60003,action_type:"WAIVE",reason:"Friend",occurred_at:"2026-12-11T00:07:41.058777",before_state:JSON.stringify(before),after_state:after};
describe("Payment correction history",()=>{
    it("renders string and object snapshots as a readable comparison",()=>{
        render(<PaymentAuditHistory audit={[entry]}/>);
        expect(screen.getByText("Payment waived")).toBeInTheDocument();
        expect(screen.getByText("Reason: Friend")).toBeInTheDocument();
        expect(screen.getByText("11/12/2026 · 12:07 AM IST · Owner #60003")).toBeInTheDocument();
        expect(screen.getAllByText("Waived / Free").length).toBeGreaterThan(0);
        expect(screen.getAllByText("₹0").length).toBeGreaterThan(0);
        expect(screen.queryByText(/Before:.*\{/)).not.toBeInTheDocument();
    });
    it("keeps refund receipt information visible in the details",()=>{
        render(<PaymentAuditHistory audit={[{...entry,action_type:"REFUND",after_state:{...before,receipts:[{type:"REFUND",amount:-100,date:"2026-12-11"}]}}]}/>);
        expect(screen.getByText("Refund recorded")).toBeInTheDocument();
        expect(screen.getByText("Refund")).toBeInTheDocument();
        expect(screen.getByText("-₹100")).toBeInTheDocument();
    });
    it("handles unreadable snapshots without crashing",()=>{
        render(<PaymentAuditHistory audit={[{...entry,before_state:"not JSON"}]}/>);
        expect(screen.getByRole("alert")).toHaveTextContent("original audit record is preserved");
    });
    it("renders an empty history",()=>{
        render(<PaymentAuditHistory audit={[]}/>);
        expect(screen.getByText("No payment corrections yet.")).toBeInTheDocument();
    });
});
