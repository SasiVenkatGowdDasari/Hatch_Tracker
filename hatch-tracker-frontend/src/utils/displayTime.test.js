import {describe,it,expect} from "vitest";
import {formatClock12,clockParts,clockValue,formatDateTimeIST} from "./displayTime";
describe("12-hour IST display",()=>{
    it("formats midnight and noon",()=>{expect(formatClock12("00:00")).toBe("12:00 AM");expect(formatClock12("12:00")).toBe("12:00 PM");expect(formatClock12("21:05")).toBe("9:05 PM");});
    it("keeps API time in 24-hour form",()=>{for(const t of ["00:00","08:05","12:00","21:59"])expect(clockValue(clockParts(t))).toBe(t);});
    it("converts UTC timestamps to IST",()=>{expect(formatDateTimeIST("2026-12-11T12:02:22.234Z")).toBe("11/12/2026 · 5:32 PM IST");expect(formatDateTimeIST("2026-12-11T20:00:00Z")).toBe("12/12/2026 · 1:30 AM IST");});
    it("preserves existing IST local times and date-only values",()=>{expect(formatDateTimeIST("2026-12-11T00:07:41.058777")).toBe("11/12/2026 · 12:07 AM IST");expect(formatDateTimeIST("2026-12-11")).toBe("11/12/2026");});
});
