import {render,screen,fireEvent,within} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {beforeEach,describe,it,expect,vi} from "vitest";
import FinancePage from "./FinancePage";
import {getFinance,settleFinance,reviewFinanceExpense} from "../services/financeService";
vi.mock("../services/financeService",()=>({getFinance:vi.fn(),setupFinance:vi.fn(),historicalSetupFinance:vi.fn(),addFinance:vi.fn(),correctFinance:vi.fn(),settleFinance:vi.fn(),getFinanceAudit:vi.fn(),submitFinanceExpense:vi.fn(),reviewFinanceExpense:vi.fn()}));
const entry={key:"F:1",id:1,version:0,type:"EXPENSE",name:"Electricity",amount:1500,date:"2026-12-13",notes:"",included:true,balance:8500};
function show(data){getFinance.mockResolvedValue(data);return render(<MemoryRouter><FinancePage/></MemoryRouter>);}
describe("finance interface",()=>{
 beforeEach(()=>vi.clearAllMocks());
 it("requires historical bank balance agreement",async()=>{
    show({configured:false,owner:true,entries:[{key:"P:1",type:"COLLECTION",amount:3000,date:"2026-12-01",name:"Customer",included:false}]});
    const activate=await screen.findByRole("button",{name:"Activate historical finance"});
    expect(activate).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Actual business bank balance (₹)"),{target:{value:"2999"}});
    expect(activate).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Actual business bank balance (₹)"),{target:{value:"3000"}});
    expect(activate).toBeEnabled();
 });
 it("updates distribution preview immediately and submits adjusted shares",async()=>{
    const d={configured:true,owner:true,opening:{startDate:"2026-12-01",bankBalance:0},balance:1231,collections:2354,refunds:0,expenses:1000,profit:1354,withdrawals:123,outstanding:7860,liabilities:0,partners:[{name:"Nagababu",allocated:677,remaining:554,withdrawn:123},{name:"Sasi",allocated:677,remaining:677,withdrawn:0}],entries:[]};
    show(d);settleFinance.mockResolvedValue(d);
    fireEvent.click(await screen.findByRole("button",{name:/Partner profit status/}));
    fireEvent.click(screen.getByRole("button",{name:"Distribute remaining profit"}));
    fireEvent.change(screen.getByLabelText("Keep in bank for future expenses (₹)"),{target:{value:"100"}});
    const form=screen.getByRole("heading",{name:"Profit distribution"}).closest("form");
    const view=within(form);
    expect(view.getByText("₹504.00")).toBeInTheDocument();
    expect(view.getByText("₹627.00")).toBeInTheDocument();
    expect(view.getByText("₹100.00")).toBeInTheDocument();
    expect(view.getByText("₹1,131.00")).toBeInTheDocument();
    expect(screen.queryByText("Customer refunds")).not.toBeInTheDocument();
    const confirm=view.getByLabelText("I confirm the payouts shown above.");
    const save=view.getByRole("button",{name:"Confirm distribution"});
    expect(save).toBeDisabled();
    fireEvent.click(confirm);
    fireEvent.change(view.getByLabelText("Keep in bank for future expenses (₹)"),{target:{value:"1232"}});
    expect(save).toBeDisabled();
    fireEvent.change(view.getByLabelText("Keep in bank for future expenses (₹)"),{target:{value:"100"}});
    expect(confirm).not.toBeChecked();
    fireEvent.click(confirm);
    fireEvent.click(save);
    expect(settleFinance).toHaveBeenCalledWith(expect.objectContaining({reserve:"100",expectedNagababu:504,expectedSasi:627}));
 });
 it("shows Admin profits and pending requests but no owner actions",async()=>{
    show({configured:true,owner:false,opening:{startDate:"2026-12-01"},balance:10000,collections:10000,expenses:0,profit:10000,withdrawals:0,liabilities:0,outstanding:0,partners:[{name:"Nagababu",allocated:5000,remaining:5000,withdrawn:0},{name:"Sasi",allocated:5000,remaining:5000,withdrawn:0}],entries:[],expenseRequests:[{id:1,reason:"Electricity",amount:500,date:"2026-12-13",submittedName:"Admin",status:"PENDING"}]});
    fireEvent.click(await screen.findByRole("button",{name:/Partner profit status/}));
    fireEvent.click(screen.getByRole("button",{name:/Expense approvals/}));
    expect(screen.getByText("Nagababu")).toBeInTheDocument();
    expect(screen.getByText("Sasi")).toBeInTheDocument();
    expect(screen.getByText("Pending approval")).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Withdraw share"})).not.toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Distribute remaining profit"})).not.toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Approve & debit"})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"+ Submit expense for approval"}));
    expect(screen.getByRole("button",{name:"Submit for approval"})).toBeInTheDocument();
 });
 it("opens balance and detailed expense and pending views",async()=>{
    const d={configured:true,owner:false,opening:{startDate:"2026-12-01"},balance:8500,collections:10000,expenses:1500,profit:8500,withdrawals:0,outstanding:800,liabilities:0,partners:[],entries:[entry],pendingPayments:[{batchId:22,customer:"Pending Customer",batchCode:"B-22",billingDate:"2026-12-13",gross:1000,payable:1000,paid:200,pending:800,lastPaidDate:"2026-12-14",receipts:[{amount:200,date:"2026-12-14",type:"COLLECTION"}]}]};
    show(d);
    fireEvent.click(await screen.findByRole("button",{name:"Check balance"}));
    const dialog=screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Actual bank balance (₹)"),{target:{value:"8500"}});
    fireEvent.click(within(dialog).getByRole("button",{name:"Verify balance"}));
    expect(within(dialog).getByText("Balance matched")).toBeInTheDocument();
 });
 it("shows batch balances, dates, and recorded expenses in their separate detail dialogs",async()=>{
    const d={configured:true,owner:false,opening:{startDate:"2026-12-01"},balance:8500,collections:10000,expenses:1500,profit:8500,withdrawals:0,outstanding:800,liabilities:0,partners:[],entries:[entry],pendingPayments:[{batchId:22,customer:"Pending Customer",batchCode:"B-22",billingDate:"2026-12-13",gross:1000,payable:1000,paid:200,pending:800,lastPaidDate:"2026-12-14",receipts:[]}]};
    const view=show(d);
    fireEvent.click(await screen.findByRole("button",{name:/Customer pending amount/}));
    expect(within(screen.getByRole("dialog")).getByText("Pending Customer")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("14/12/2026")).toBeInTheDocument();
    view.unmount();show(d);
    fireEvent.click(await screen.findByRole("button",{name:/Business expenses/}));
    expect(within(screen.getByRole("dialog")).getByText("Electricity")).toBeInTheDocument();
 });
 it("uses an in-app confirmation to delete an unapproved request",async()=>{
    const d={configured:true,owner:true,opening:{startDate:"2026-12-01"},balance:10000,collections:10000,expenses:0,profit:10000,withdrawals:0,outstanding:0,liabilities:0,partners:[],entries:[],expenseRequests:[{id:1,reason:"Test request",amount:1,date:"2026-12-13",submittedName:"Admin",status:"REJECTED"}]};
    show(d);reviewFinanceExpense.mockResolvedValue({...d,expenseRequests:[{...d.expenseRequests[0],status:"DELETED_REJECTED"}]});
    fireEvent.click(await screen.findByRole("button",{name:/Expense approvals/}));
    fireEvent.click(screen.getByRole("button",{name:"Delete"}));
    expect(reviewFinanceExpense).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button",{name:"Confirm delete"}));
    expect(reviewFinanceExpense).toHaveBeenCalledWith(1,{decision:"DELETE",confirmed:true,note:""});
 });
 it("shows full dates and opens edit form for owner",async()=>{
    show({configured:true,owner:true,opening:{startDate:"2026-12-01",bankBalance:10000},balance:8500,collections:0,refunds:0,expenses:1500,profit:-1500,withdrawals:0,outstanding:0,liabilities:0,partners:[{name:"Nagababu",allocated:4250,remaining:4250,withdrawn:0,reimbursementDue:0},{name:"Sasi",allocated:4250,remaining:4250,withdrawn:0,reimbursementDue:0}],entries:[entry]});
    expect(await screen.findByText("13/12/2026")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"+ Add business expense"}));
    const types=screen.getByLabelText("Type",{selector:"form select"});
    expect(Array.from(types.options).map(o=>o.textContent)).toEqual(["Business expense","Partner share"]);
    expect(screen.queryByRole("button",{name:"Partner transactions"})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
    fireEvent.click(screen.getByRole("button",{name:"Edit"}));
    expect(screen.getByRole("heading",{name:"Edit transaction"})).toBeInTheDocument();
    expect(screen.getByLabelText("Amount (₹)")).toHaveValue(1500);
 });
});
