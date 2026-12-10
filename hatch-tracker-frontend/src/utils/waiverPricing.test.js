import {describe, it, expect} from "vitest";
import {validBatchRate, registrationRate, correctionNeedsRate, correctionRate} from "./waiverPricing";
describe("waived payment pricing", () => {
    it("accepts waiver with zero or blank rate", () => {
        expect(validBatchRate("0", "WAIVED")).toBe(true);
        expect(validBatchRate("", "WAIVED")).toBe(true);
    });
    it("does not submit an entered rate for free registration", () => {
        expect(registrationRate("0", "WAIVED")).toBeNull();
        expect(registrationRate("25", "WAIVED")).toBeNull();
    });
    it("keeps paid batch validation and custom rates", () => {
        for (const status of ["PENDING", "PARTIAL", "PAID"]) {
            expect(validBatchRate("0", status)).toBe(false);
            expect(validBatchRate("", status)).toBe(false);
            expect(validBatchRate("10", status)).toBe(true);
            expect(registrationRate("10", status)).toBe(10);
        }
    });
    it("does not need a draft rate for waiver or refund", () => {
        for (const [operation,status] of [["WAIVE","PENDING"],["CORRECT","WAIVED"],["REFUND","PAID"]]) {
            expect(correctionNeedsRate(operation,status)).toBe(false);
            expect(correctionRate(operation,status,"0",25)).toBe(25);
        }
    });
    it("restores the rate input when correcting to a billable status", () => {
        expect(correctionNeedsRate("CORRECT","PENDING")).toBe(true);
        expect(correctionRate("CORRECT","PENDING","10",30)).toBe(10);
    });
});
