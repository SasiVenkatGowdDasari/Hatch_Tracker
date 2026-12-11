// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import ReminderTimePicker from "./ReminderTimePicker";
afterEach(cleanup);
describe("ReminderTimePicker responsive controls",()=>{
    it("keeps all minute options available and saves 24-hour time",()=>{
        const change=vi.fn();render(<ReminderTimePicker value="10:00" onChange={change}/>);
        fireEvent.click(screen.getByRole("button",{name:"Daily reminder minute: 00"}));
        expect(screen.getAllByRole("option")).toHaveLength(60);
        fireEvent.click(screen.getByRole("option",{name:"59"}));
        expect(change).toHaveBeenCalledWith("10:59");
        expect(screen.queryByRole("listbox")).toBeNull();
    });
    it("handles noon, midnight and Escape",()=>{
        const change=vi.fn();render(<ReminderTimePicker value="12:30" onChange={change}/>);
        fireEvent.click(screen.getByRole("button",{name:"Daily reminder period: PM"}));
        fireEvent.click(screen.getByRole("option",{name:"AM"}));
        expect(change).toHaveBeenCalledWith("00:30");
        fireEvent.click(screen.getByRole("button",{name:"Daily reminder hour: 12"}));
        fireEvent.keyDown(screen.getByRole("option",{name:"12"}),{key:"Escape"});
        expect(screen.queryByRole("listbox")).toBeNull();
    });
    it("does not open when disabled",()=>{
        render(<ReminderTimePicker value="10:00" onChange={vi.fn()} disabled/>);
        expect(screen.getByRole("button",{name:"Daily reminder hour: 10"}).disabled).toBe(true);
        expect(screen.queryByRole("listbox")).toBeNull();
    });
});
