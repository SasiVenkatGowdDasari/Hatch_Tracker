import {describe,it,expect,vi,beforeEach,afterEach} from "vitest";
import {screen,fireEvent,within,waitFor} from "@testing-library/react";
import {Routes,Route} from "react-router-dom";
import BusinessPage from "./BusinessPage";
import * as api from "../services/businessService";
import {createAuthState,renderWithAuth,TEST_ADMIN} from "../test/helpers/authTestUtils";
vi.mock("../services/businessService",()=>({listCustomers:vi.fn(),listBatches:vi.fn(),getCapacity:vi.fn(),updateHatchCount:vi.fn()}));
vi.mock("../components/FeedbackPlayer",()=>({default:()=>null}));
vi.mock("../components/DeliveryPhoto",()=>({default:()=>null,PhotoInput:()=>null}));
const customer={id:1,name:"Test Customer",village:"Test village",phoneNumber:"9000000001"};
const batch={id:2,customer,batchCode:"TEST",status:"HATCHED",incubationStartDate:"2026-12-11",receivedDate:"2026-12-11",scheduledCandlingDate:"2026-12-21",candlingDate:"2026-12-21",scheduledHatchingDate:"2027-01-01",hatchingDate:"2026-12-30",eggsPlacedDownDate:"2026-12-30",totalEggs:26,occupiedEggs:8,veinedEggs:8,hatchedChicks:0,hatchRate:0,pricePerEgg:30,totalAmount:780,receivedAmount:0,remainingAmount:780,paymentStatus:"PENDING"};
const owner=createAuthState("authenticated",{admin:{...TEST_ADMIN,role:"OWNER"}});
function page(action="HATCH",b=batch){
  api.listBatches.mockResolvedValue([b]);
  return renderWithAuth(<Routes><Route path="/customers/:customerId/batches/:batchId" element={<BusinessPage/>}/></Routes>,{auth:owner,initialEntries:[`/customers/1/batches/2?action=${action}`]});
}
beforeEach(()=>{vi.resetAllMocks();vi.useFakeTimers({toFake:["Date"]});vi.setSystemTime(new Date("2026-12-31T10:00:00+05:30"));api.listCustomers.mockResolvedValue([customer]);api.getCapacity.mockResolvedValue({available:1992,occupied:8,maximum:2000});});
afterEach(()=>vi.useRealTimers());
describe("Hatching reminder routing and clearance eligibility",()=>{
  it("opens the live counter on Day 20 even if the stored status is HATCHED and count is zero",async()=>{
    page();
    expect(await screen.findByText("HATCHING IN PROGRESS")).toBeInTheDocument();
    const counter=screen.getByRole("region",{name:"Live hatch count"});
    fireEvent.click(screen.getByRole("button",{name:"Update hatch count"}));
    expect(counter).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(counter).getByRole("button",{name:"Increase hatch count by 1"})).toBeEnabled();
    fireEvent.click(screen.getByRole("button",{name:"Edit batch"}));
    expect(screen.queryByRole("option",{name:"Confirm incubator cleared"})).not.toBeInTheDocument();
    expect(screen.getByText(/Incubator clearance is available from 2027-01-01/)).toBeInTheDocument();
  });
  it("routes a Day 21 clearance reminder into the eligible form",async()=>{
    vi.setSystemTime(new Date("2027-01-01T10:00:00+05:30"));
    page("CLEAR",{...batch,hatchedChicks:5});
    fireEvent.click(await screen.findByRole("button",{name:"Open reminder action"}));
    expect(screen.getByLabelText("Batch status / next step")).toHaveValue("CLEAR");
    expect(screen.getByLabelText("Date")).toHaveValue("2027-01-01");
    expect(screen.queryByText(/operation is not yet eligible/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("All remaining eggs and chicks physically removed"));
    expect(screen.getByRole("button",{name:"Save batch changes"})).toBeEnabled();
  });
  it("keeps the counter usable after clearance until delivery",async()=>{
    vi.setSystemTime(new Date("2027-01-01T10:00:00+05:30"));
    page("DELIVER",{...batch,occupiedEggs:0,hatchedChicks:3});
    expect(await screen.findByText("HATCHED")).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Increase hatch count by 1"})).toBeEnabled();
    fireEvent.click(screen.getByRole("button",{name:"Open reminder action"}));
    expect(screen.getByLabelText("Batch status / next step")).toHaveValue("DELIVER");
  });
  it("retains normal +/- saving from the reminder",async()=>{
    api.updateHatchCount.mockResolvedValue({...batch,hatchedChicks:1});
    page();
    await screen.findByRole("region",{name:"Live hatch count"});
    api.listBatches.mockResolvedValue([{...batch,hatchedChicks:1}]);
    fireEvent.click(screen.getByRole("button",{name:"Increase hatch count by 1"}));
    await waitFor(()=>expect(api.updateHatchCount).toHaveBeenCalledWith(2,{expectedCount:0,count:1}));
    expect(await screen.findByText("Hatch count saved.")).toBeInTheDocument();
  });
});
