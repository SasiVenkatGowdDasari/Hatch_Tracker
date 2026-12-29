import { describe,it,expect,vi } from "vitest";
import {render,screen,fireEvent} from "@testing-library/react";
import EggPlacementStatus from "./EggPlacementStatus";
import BatchDayBadge from "./BatchDayBadge";
import {businessDate,incubationDay} from "../utils/incubationDay";
const batch={status:"CANDLED",incubationStartDate:"2026-12-01",veinedEggs:20};
describe("Incubation day and egg placement",()=>{
 it("uses Day 0 and IST midnight",()=>{
   expect(incubationDay(batch,"2026-12-01")).toBe(0);
   expect(incubationDay(batch,"2026-12-11")).toBe(10);
   expect(businessDate(new Date("2026-12-19T18:30:00Z"))).toBe("2026-12-20");
   render(<BatchDayBadge batch={batch} date="2026-12-11"/>);
   expect(screen.getByText("Day 10")).toHaveClass("text-emerald-800");
 });
 it("allows a single Day 19 confirmation, not before",()=>{
   const done=vi.fn();
   const {rerender}=render(<EggPlacementStatus batch={batch} date="2026-12-19" onDone={done}/>);
   expect(screen.queryByRole("button")).not.toBeInTheDocument();
   rerender(<EggPlacementStatus batch={batch} date="2026-12-20" onDone={done}/>);
   fireEvent.click(screen.getByRole("button",{name:"Done (Placed the eggs down)"}));
   expect(done).toHaveBeenCalledOnce();
   rerender(<EggPlacementStatus batch={{...batch,eggsPlacedDownDate:"2026-12-20"}} date="2026-12-21" onDone={done}/>);
   expect(screen.getByText(/Eggs placed down/)).toBeInTheDocument();
   expect(screen.queryByRole("button")).not.toBeInTheDocument();
 });
 it("hides the day for completed batches and placement for zero veined eggs",()=>{
   const {container}=render(<><BatchDayBadge batch={{...batch,status:"DELIVERED"}} date="2026-12-22"/><EggPlacementStatus batch={{...batch,veinedEggs:0}} date="2026-12-20"/></>);
   expect(container).toBeEmptyDOMElement();
 });
});
