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
        expect(screen.getByText("02/12/2026 · 8:00 AM IST")).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder hour: 8"})).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder period: AM"})).toBeInTheDocument();
    });
    it("saves the selected wall-clock time and uses the returned schedule",async()=>{
        const next={preferences:{...prefs,reminderTime:"21:00"},nextScheduledAt:"2026-12-01T21:00"};
        csrfPut.mockResolvedValue(next);
        render(<NotificationSettings/>);
        fireEvent.click(await screen.findByRole("button",{name:"Daily reminder hour: 8"}));
        fireEvent.click(screen.getByRole("option",{name:"9"}));
        fireEvent.click(screen.getByRole("button",{name:"Daily reminder period: AM"}));
        fireEvent.click(screen.getByRole("option",{name:"PM"}));
        expect(screen.getByRole("button",{name:"Daily reminder hour: 9"})).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder period: PM"})).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button",{name:"Save account preferences"}));
        await waitFor(()=>expect(csrfPut).toHaveBeenCalledWith("/push/preferences",next.preferences));
        expect(await screen.findByText("Account settings saved on all devices.")).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder hour: 9"})).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder period: PM"})).toBeInTheDocument();
        expect(screen.getByText("01/12/2026 · 9:00 PM IST")).toBeInTheDocument();
    });
    it("keeps the saved time even if connecting the device fails",async()=>{
        supported.mockReturnValue(true);
        vi.stubGlobal("Notification",{permission:"granted"});
        Object.defineProperty(navigator,"serviceWorker",{configurable:true,value:{getRegistration:async()=>undefined}});
        csrfPut.mockResolvedValue(account);
        connectPush.mockRejectedValue(new Error("offline"));
        render(<NotificationSettings/>);
        await screen.findByRole("button",{name:"Daily reminder hour: 8"});
        fireEvent.click(screen.getByRole("button",{name:"Save account preferences"}));
        expect(await screen.findByText(/Account settings saved. Device connection check failed/)).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder hour: 8"})).toBeInTheDocument();
        expect(screen.getByRole("button",{name:"Daily reminder period: AM"})).toBeInTheDocument();
    });
});
