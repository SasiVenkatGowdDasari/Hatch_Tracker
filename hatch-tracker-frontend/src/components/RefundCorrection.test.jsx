import {render,screen,fireEvent} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
import {PaymentCorrectionForm} from "./UpgradeForms";
import BatchPaymentSummary from "./BatchPaymentSummary";
const batch={id:1,batchCode:"TEST",totalEggs:120,pricePerEgg:19,totalAmount:2280,receivedAmount:2280,remainingAmount:0,paymentStatus:"PAID",receivedDate:"2026-11-01",paidDate:"2026-11-22"};
describe("Refund limits and payment breakdown",()=>{
    it("blocks over-refunds and accepts a valid amount",()=>{
        const save=vi.fn();render(<PaymentCorrectionForm batch={batch} onSave={save}/>);
        fireEvent.change(screen.getByLabelText("Operation"),{target:{value:"REFUND"}});
        const input=screen.getByLabelText(/Actual refunded amount/);
        expect(input).toHaveAttribute("max","2280");
        fireEvent.change(input,{target:{value:"2500"}});
        fireEvent.change(screen.getByLabelText(/Reason/),{target:{value:"Test refund"}});
        fireEvent.click(screen.getByRole("checkbox"));
        const button=screen.getByRole("button",{name:"Save correction"});
        expect(button).toBeDisabled();expect(screen.getByRole("alert")).toHaveTextContent("Refund cannot exceed");expect(save).not.toHaveBeenCalled();
        fireEvent.change(input,{target:{value:"500"}});fireEvent.click(screen.getByRole("checkbox"));
        expect(button).toBeEnabled();fireEvent.click(button);expect(save).toHaveBeenCalledWith(expect.objectContaining({operation:"REFUND",amount:500,pricePerEgg:19}));
    });
    it("shows gross, refunded, net and pending with signed receipt ledger",()=>{
        render(<BatchPaymentSummary batch={{...batch,paymentStatus:"PARTIAL",receivedAmount:1780,remainingAmount:500,receipts:[{entryType:"COLLECTION",amount:2280,date:"2026-11-22"},{entryType:"REFUND",amount:-500,date:"2026-12-11"}]}}/>);
        for(const [label,value] of [["Gross collections","2,280"],["Total refunded","500"],["Net collected","1,780"],["Pending amount","500"]])expect(screen.getByText(label).nextElementSibling).toHaveTextContent(value);
        expect(screen.getByText("Refund history")).toBeInTheDocument();
    });
});
