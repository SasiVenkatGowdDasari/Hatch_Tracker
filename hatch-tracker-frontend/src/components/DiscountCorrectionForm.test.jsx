import {render,screen,fireEvent} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
import {PaymentCorrectionForm,DiscountCorrectionForm} from "./UpgradeForms";
import HatchCorrectionForm from "./HatchCorrectionForm";
const batch={id:1,batchCode:"TEST",totalEggs:40,pricePerEgg:25,totalAmount:1000,receivedAmount:0,discountAmount:0,remainingAmount:1000,paymentStatus:"PENDING",receivedDate:"2026-01-01"};
describe("Reversible customer discount",()=>{
  it("saves the discount and actual collection in one operation",()=>{
    const save=vi.fn();render(<PaymentCorrectionForm batch={batch} onDiscountSave={save}/>);
    fireEvent.change(screen.getByLabelText("Operation"),{target:{value:"DISCOUNT"}});
    fireEvent.change(screen.getByLabelText(/New total discount/),{target:{value:"200"}});
    fireEvent.change(screen.getByLabelText(/Additional money/),{target:{value:"800"}});
    fireEvent.change(screen.getByLabelText(/Reason/),{target:{value:"Approved discount"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button",{name:"Save discount correction"}));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({discount:200,collection:800,expectedGross:1000,expectedReceived:0,confirmed:true}));
  });
  it("reopens the remaining balance without pretending money was collected",()=>{
    const save=vi.fn();render(<DiscountCorrectionForm batch={{...batch,totalAmount:800,receivedAmount:800,remainingAmount:0,discountAmount:200,paymentStatus:"PAID"}} onSave={save}/>);
    fireEvent.click(screen.getByRole("button",{name:"Reverse discount"}));
    fireEvent.change(screen.getByLabelText(/Reason/),{target:{value:"Reversal"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button",{name:"Save discount correction"}));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({discount:0,collection:0,expectedDiscount:200,expectedReceived:800}));
  });
  it("blocks a correction that would reduce hatch below delivered chicks",()=>{
    const save=vi.fn();render(<HatchCorrectionForm batch={{...batch,veinedEggs:30,hatchedChicks:25,deliveredChicks:20}} onSave={save}/>);
    fireEvent.change(screen.getByLabelText(/Corrected hatched chicks/),{target:{value:"19"}});
    fireEvent.change(screen.getByLabelText(/Reason/),{target:{value:"Count error"}});
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button",{name:"Save hatch correction"})).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Corrected hatched chicks/),{target:{value:"28"}});
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button",{name:"Save hatch correction"}));
    expect(save).toHaveBeenCalledWith({expectedHatchedChicks:25,hatchedChicks:28,reason:"Count error",confirmed:true});
  });
});
