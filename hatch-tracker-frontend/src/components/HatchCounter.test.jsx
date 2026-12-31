import {describe,it,expect,vi} from "vitest";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import HatchCounter from "./HatchCounter";
import {batchFinished,batchStatusLabel,incubationDay} from "../utils/incubationDay";
const batch={status:"CANDLED",incubationStartDate:"2026-12-01",veinedEggs:12,hatchedChicks:null};
describe("Live hatch counting",()=>{
 it("stops zero-veined batches and hides controls before Day 19 or after delivery",()=>{
   const onSave=vi.fn();
   const {rerender,container}=render(<HatchCounter batch={batch} date="2026-12-19" onSave={onSave}/>);
   expect(container).toBeEmptyDOMElement();
   const stopped={...batch,veinedEggs:0};
   rerender(<HatchCounter batch={stopped} date="2026-12-20" onSave={onSave}/>);
   expect(container).toBeEmptyDOMElement();
   expect(batchFinished(stopped)).toBe(true);
   expect(batchStatusLabel(stopped)).toMatch(/Stopped/);
   expect(incubationDay(stopped,"2026-12-20")).toBeNull();
   rerender(<HatchCounter batch={{...batch,status:"DELIVERED",hatchedChicks:5}} date="2026-12-22" onSave={onSave}/>);
   expect(container).toBeEmptyDOMElement();
 });
 it("saves initial count and +/- one with expected count",async()=>{
   const onSave=vi.fn().mockResolvedValue(undefined);
   const {rerender}=render(<HatchCounter batch={batch} date="2026-12-20" onSave={onSave}/>);
   fireEvent.change(screen.getByRole("spinbutton"),{target:{value:"5"}});
   fireEvent.click(screen.getByRole("button",{name:"Save hatch count"}));
   await waitFor(()=>expect(onSave).toHaveBeenCalledWith({expectedCount:null,count:5}));
   rerender(<HatchCounter batch={{...batch,status:"HATCHED",hatchedChicks:5}} date="2026-12-20" onSave={onSave}/>);
   await waitFor(()=>expect(screen.getByRole("button",{name:"Increase hatch count by 1"})).toBeEnabled());
   fireEvent.click(screen.getByRole("button",{name:"Increase hatch count by 1"}));
   await waitFor(()=>expect(onSave).toHaveBeenCalledWith({expectedCount:5,count:6}));
   rerender(<HatchCounter batch={{...batch,status:"HATCHED",hatchedChicks:6}} date="2026-12-21" onSave={onSave}/>);
   await waitFor(()=>expect(screen.getByRole("button",{name:"Decrease hatch count by 1"})).toBeEnabled());
   fireEvent.click(screen.getByRole("button",{name:"Decrease hatch count by 1"}));
   await waitFor(()=>expect(onSave).toHaveBeenCalledWith({expectedCount:6,count:5}));
 });
 it("disables the count at its boundaries",()=>{
   const {rerender}=render(<HatchCounter batch={{...batch,status:"HATCHED",hatchedChicks:0}} date="2026-12-20"/>);
   expect(screen.getByRole("button",{name:"Decrease hatch count by 1"})).toBeDisabled();
   rerender(<HatchCounter batch={{...batch,status:"HATCHED",hatchedChicks:12}} date="2026-12-22"/>);
   expect(screen.getByRole("button",{name:"Increase hatch count by 1"})).toBeDisabled();
 });
});
