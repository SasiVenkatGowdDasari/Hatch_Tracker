import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";
import NotificationSettings from "./NotificationSettings";
import {apiGet} from "../services/api";
import {csrfPost,csrfPut} from "../services/csrfService";
import {connectPush,supported} from "../services/pushAccount";

vi.mock("../services/api",()=>({apiGet:vi.fn()}));
vi.mock("../services/csrfService",()=>({csrfPost:vi.fn(),csrfPut:vi.fn()}));
vi.mock("../services/pushAccount",()=>({connectPush:vi.fn(),supported:vi.fn()}));
const prefs={notificationsEnabled:true,reminderTime:"08:00",candling:true,hatching:true,delivery:true,overdue:true};
const account={preferences:prefs,nextScheduledAt:"2026-12-02T08:00"};
let swDescriptor;
beforeEach(()=>{
    vi.resetAllMocks();
    apiGet.mockResolvedValue(account);
    supported.mockReturnValue(false);
    swDescriptor=Object.getOwnPropertyDescriptor(navigator,"serviceWorker");
});
afterEach(()=>{
    cleanup();
    if(swDescriptor)Object.defineProperty(navigator,"serviceWorker",swDescriptor);
    else delete navigator.serviceWorker;
    vi.unstubAllGlobals();
});
describe("Account reminder schedule",()=>{
    it("does not use the stale device schedule",async()=>{
        supported.mockReturnValue(true);
        Object.defineProperty(navigator,"serviceWorker",{configurable:true,value:{getRegistration:async()=>({pushManager:{getSubscription:async()=>({endpoint:"https://fcm.googleapis.com/test"})}})}});
        csrfPost.mockResolvedValue({registered:true,nextScheduledAt:"2026-12-01T21:00"});
        render(<NotificationSettings/>);
        expect(await screen.findByText("Browser connected")).toBeInTheDocument();
        expect(screen.getByText(new Date("2026-12-02T08:00+05:30").toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}))).toBeInTheDocument();
        expect(screen.getByLabelText(/Daily reminder time/)).toHaveValue("08:00");
    });
    it("saves the selected wall-clock time and uses the returned schedule",async()=>{
        const next={preferences:{...prefs,reminderTime:"21:00"},nextScheduledAt:"2026-12-01T21:00"};
        csrfPut.mockResolvedValue(next);
        render(<NotificationSettings/>);
        const input=await screen.findByLabelText(/Daily reminder time/);
        fireEvent.change(input,{target:{value:"21:00"}});
        fireEvent.click(screen.getByRole("button",{name:"Save account preferences"}));
        await waitFor(()=>expect(csrfPut).toHaveBeenCalledWith("/push/preferences",next.preferences));
        expect(await screen.findByText("Account settings saved on all devices.")).toBeInTheDocument();
        expect(input).toHaveValue("21:00");
        expect(screen.getByText(new Date("2026-12-01T21:00+05:30").toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}))).toBeInTheDocument();
    });
    it("keeps the saved time even if connecting the device fails",async()=>{
        supported.mockReturnValue(true);
        vi.stubGlobal("Notification",{permission:"granted"});
        Object.defineProperty(navigator,"serviceWorker",{configurable:true,value:{getRegistration:async()=>undefined}});
        csrfPut.mockResolvedValue(account);
        connectPush.mockRejectedValue(new Error("offline"));
        render(<NotificationSettings/>);
        await screen.findByLabelText(/Daily reminder time/);
        fireEvent.click(screen.getByRole("button",{name:"Save account preferences"}));
        expect(await screen.findByText(/Account settings saved. Device connection check failed/)).toBeInTheDocument();
        expect(screen.getByLabelText(/Daily reminder time/)).toHaveValue("08:00");
    });
});
