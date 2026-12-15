import {render,screen,fireEvent} from "@testing-library/react";
import {describe,it,expect,vi} from "vitest";
import CandlingCorrectionForm from "./CandlingCorrectionForm";
vi.mock("../services/businessService",()=>({candlingAudit:vi.fn()}));
const batch={id:1,batchCode:"Test batch",status:"CANDLED",totalEggs:100,veinedEggs:80,occupiedEggs:80};
function fill(n){fireEvent.change(screen.getByLabelText("Corrected veined eggs"),{target:{value:String(n)}});fireEvent.change(screen.getByLabelText("Correction reason"),{target:{value:"Wrong count"}});}
const saveButton=()=>screen.getByRole("button",{name:"Save veined egg correction"});
describe("Veined egg correction",()=>{
    it("requires confirmation and sends old/new counts and reason",()=>{const save=vi.fn();render(<CandlingCorrectionForm batch={batch} available={20} onSave={save}/>);fill(85);expect(saveButton()).toBeDisabled();fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(saveButton());expect(save).toHaveBeenCalledWith({expectedVeinedEggs:80,veinedEggs:85,reason:"Wrong count",confirmed:true});});
    it("rejects an increase beyond free slots",()=>{render(<CandlingCorrectionForm batch={batch} available={2}/>);fill(85);fireEvent.click(screen.getByRole("checkbox"));expect(saveButton()).toBeDisabled();});
    it("rejects counts below recorded hatching",()=>{render(<CandlingCorrectionForm batch={{...batch,status:"DELIVERED",hatchedChicks:60,occupiedEggs:0}} available={0}/>);fill(59);fireEvent.click(screen.getByRole("checkbox"));expect(saveButton()).toBeDisabled();});
    it("permits a historical correction when no slots are available",()=>{const save=vi.fn();render(<CandlingCorrectionForm batch={{...batch,status:"DELIVERED",hatchedChicks:60,occupiedEggs:0}} available={0} onSave={save}/>);fill(90);fireEvent.click(screen.getByRole("checkbox"));expect(saveButton()).toBeEnabled();fireEvent.click(saveButton());expect(save).toHaveBeenCalledTimes(1);});
});
