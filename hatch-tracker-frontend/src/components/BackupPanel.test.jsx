import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {describe,it,expect,vi,beforeEach} from "vitest";
import {BackupPanel} from "./UpgradeForms";
import * as api from "../services/businessService";
vi.mock("../services/businessService",()=>({backupStatus:vi.fn(),syncPendingBackup:vi.fn()}));
const status={enabled:true,configured:true,pending:3,synced:10,lastSync:"2026-12-11T12:02:22.234Z",sheetUrl:"https://docs.google.com/spreadsheets/d/test/edit"};
beforeEach(()=>vi.resetAllMocks());
describe("Recovery backup controls",()=>{
    it("checks the queue before requesting pending sync",async()=>{api.backupStatus.mockResolvedValue(status);api.syncPendingBackup.mockResolvedValue({requested:true});render(<BackupPanel/>);expect(await screen.findByText("Changes waiting")).toBeInTheDocument();const sync=screen.getByRole("button",{name:"Sync changes"});expect(sync).toBeDisabled();fireEvent.click(screen.getByRole("button",{name:"Check for changes"}));await waitFor(()=>expect(sync).toBeEnabled());fireEvent.click(sync);await waitFor(()=>expect(api.syncPendingBackup).toHaveBeenCalledTimes(1));expect(screen.getByText("11/12/2026 · 5:32 PM IST")).toBeInTheDocument();});
    it("does not sync when there are no queued changes",async()=>{api.backupStatus.mockResolvedValue({...status,pending:0});render(<BackupPanel/>);expect(await screen.findByText("Up to date")).toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Check for changes"}));expect(await screen.findByText("No pending changes to sync.")).toBeInTheDocument();expect(screen.getByRole("button",{name:"Sync changes"})).toBeDisabled();});
});
