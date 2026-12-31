import { describe,it,expect,vi,beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import DashboardPage from "./DashboardPage";
import { getDashboard } from "../services/businessService";
import { createAuthState,renderWithAuth } from "../test/helpers/authTestUtils";
vi.mock("../services/businessService",()=>({getDashboard:vi.fn()}));
const snapshot={today:"2026-11-26",capacity:{maximum:2000,occupied:40,available:1960},totalCustomers:1,activeBatches:1,pendingStart:0,reminders:[{batchId:2,batchCode:"HT-TEST",customer:{id:1,name:"Test customer",village:"Village",phoneNumber:"9000000001"},action:"CANDLE",dueDate:"2026-11-26",count:40,timing:"TODAY"}]};
beforeEach(()=>{vi.resetAllMocks();getDashboard.mockResolvedValue(snapshot);});
function renderPage(){return renderWithAuth(<DashboardPage/>,{auth:createAuthState("authenticated"),initialEntries:["/dashboard"]});}
describe("Live dashboard",()=>{
 it("displays welcome heading and live capacity",async()=>{renderPage();expect(screen.getByRole("heading", {
    name: "Welcome",
    exact: true
})).toBeInTheDocument();expect(await screen.findByRole("progressbar")).toHaveAttribute("aria-valuenow","40");expect(screen.getByText("1960 available")).toBeInTheDocument();});
 it("links reminders to the correct batch",async()=>{renderPage();expect(await screen.findByRole("link",{name:/Day 10 — Candling/})).toHaveAttribute("href","/customers/1/batches/2?action=CANDLE");});
 it("shows the Day 19 reminder and opens its batch",async()=>{
   getDashboard.mockResolvedValue({...snapshot,reminders:[{...snapshot.reminders[0],action:"PLACE_DOWN",count:12}]});
   renderPage();
   expect(await screen.findByRole("link",{name:/Day 19 — Place veined eggs down/})).toHaveAttribute("href","/customers/1/batches/2?action=PLACE_DOWN");
 });
 it("differentiates whole reminder cards by action",async()=>{
   getDashboard.mockResolvedValue({...snapshot,reminders:["CANDLE","HATCH","DELIVER"].map((action,index)=>({...snapshot.reminders[0],action,batchId:10+index}))});
   renderPage();
   expect(await screen.findByRole("link",{name:/Day 10 — Candling/})).toHaveClass("bg-amber-50");
   expect(screen.getByRole("link",{name:/Day 19\+ — Hatching/})).toHaveClass("bg-sky-50");
   expect(screen.getByRole("link",{name:/Deliver chicks/})).toHaveClass("bg-violet-50");
 });
 it("does not show payment overview",async()=>{renderPage();await screen.findByRole("progressbar");expect(screen.queryByText(/payment overview/i)).not.toBeInTheDocument();});
 it("shows API error",async()=>{getDashboard.mockRejectedValue(new Error("Unavailable"));renderPage();expect(await screen.findByRole("alert")).toHaveTextContent("Unavailable");});
});

