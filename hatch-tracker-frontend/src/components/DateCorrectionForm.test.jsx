import {render,screen,fireEvent} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
import {DateCorrectionForm} from "./UpgradeForms";
const batch={id:1,batchCode:"DS - 11/11/26",status:"INCUBATING",receivedDate:"2026-11-01",incubationStartDate:"2026-11-11",scheduledCandlingDate:"2026-11-21",scheduledHatchingDate:"2026-12-02"};
describe("Batch date correction schedule",()=>{
    it("displays both formatted dates",()=>{render(<DateCorrectionForm batch={batch}/>);expect(screen.getByText("21 Nov 2026")).toBeInTheDocument();expect(screen.getByText("02 Dec 2026")).toBeInTheDocument();});
    it("previews the revised schedule and code",()=>{render(<DateCorrectionForm batch={batch}/>);fireEvent.change(screen.getByLabelText("Incubation start date"),{target:{value:"2026-11-12"}});expect(screen.getByText("22 Nov 2026")).toBeInTheDocument();expect(screen.getByText("03 Dec 2026")).toBeInTheDocument();expect(screen.getByText("DS - 12/11/26")).toBeInTheDocument();});
    it("requires acknowledgement before changing a physical label",()=>{const save=vi.fn();render(<DateCorrectionForm batch={batch} onSave={save}/>);fireEvent.change(screen.getByLabelText("Incubation start date"),{target:{value:"2026-11-12"}});fireEvent.change(screen.getByLabelText("Reason"),{target:{value:"Correct date"}});const button=screen.getByRole("button",{name:"Save corrected dates"});expect(button).toBeDisabled();fireEvent.click(screen.getByRole("checkbox"));expect(button).toBeEnabled();fireEvent.click(button);expect(save).toHaveBeenCalledWith({receivedDate:"2026-11-01",incubationStartDate:"2026-11-12",reason:"Correct date"});});
    it("does not warn about code changes for received date only",()=>{render(<DateCorrectionForm batch={batch}/>);fireEvent.change(screen.getByLabelText("Received date"),{target:{value:"2026-11-02"}});expect(screen.queryByText("Batch code will change")).not.toBeInTheDocument();});
});
