import { describe, expect, it } from "vitest";
import { computeInvoiceLine, invoiceStatusFor } from "../src/lib/billing";
import { MAX_GENERATED_SESSIONS, expandRule, periodRange, weekdayOf } from "../src/lib/schedules";

describe("expandRule", () => {
  it("lists every matching weekday inside the range", () => {
    // 2026-12-01 is a Tuesday.
    expect(weekdayOf("2026-12-01")).toBe(2);
    const days = expandRule({ weekday: 4, valid_from: "2026-12-01", valid_until: null }, "2026-12-31");
    expect(days).toEqual(["2026-12-03", "2026-12-10", "2026-12-17", "2026-12-24", "2026-12-31"]);
  });

  it("includes the start day when it matches and stops at valid_until", () => {
    const days = expandRule(
      { weekday: 2, valid_from: "2026-12-01", valid_until: "2026-12-15" },
      "2027-06-30",
    );
    expect(days).toEqual(["2026-12-01", "2026-12-08", "2026-12-15"]);
  });

  it("respects notBefore and empty ranges", () => {
    const rule = { weekday: 1, valid_from: "2026-12-01", valid_until: null };
    expect(expandRule(rule, "2026-12-31", "2026-12-20")).toEqual(["2026-12-21", "2026-12-28"]);
    expect(expandRule(rule, "2026-11-01")).toEqual([]);
  });

  it("caps the number of generated sessions", () => {
    const days = expandRule({ weekday: 1, valid_from: "2000-01-01", valid_until: null }, "2100-01-01");
    expect(days).toHaveLength(MAX_GENERATED_SESSIONS);
  });

  it("computes month ranges", () => {
    expect(periodRange("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(periodRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(periodRange("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
});

describe("computeInvoiceLine", () => {
  const attendances = ["present", "late", "excused", "absent"] as const;

  it("charges per billable session", () => {
    const line = computeInvoiceLine({
      billingType: "per_session",
      classFee: 150_000,
      feeOverride: null,
      attendances: [...attendances],
      chargeUnexcused: false,
    });
    expect(line).toMatchObject({ sessions_count: 2, unit_price: 150_000, amount: 300_000 });
  });

  it("can charge unexcused absences and applies overrides and discounts", () => {
    const line = computeInvoiceLine({
      billingType: "per_session",
      classFee: 150_000,
      feeOverride: 100_000,
      attendances: [...attendances],
      chargeUnexcused: true,
      discount: 50_000,
    });
    expect(line).toMatchObject({ sessions_count: 3, unit_price: 100_000, amount: 250_000 });
  });

  it("charges a flat monthly fee and never goes negative", () => {
    const base = { billingType: "monthly" as const, classFee: 1_200_000, attendances: [], chargeUnexcused: false };
    expect(computeInvoiceLine({ ...base, feeOverride: null }).amount).toBe(1_200_000);
    expect(computeInvoiceLine({ ...base, feeOverride: 1_000_000 }).amount).toBe(1_000_000);
    expect(computeInvoiceLine({ ...base, feeOverride: null, discount: 2_000_000 }).amount).toBe(0);
  });

  it("derives invoice status from payments", () => {
    expect(invoiceStatusFor(100, 0)).toBe("unpaid");
    expect(invoiceStatusFor(100, 40)).toBe("partial");
    expect(invoiceStatusFor(100, 100)).toBe("paid");
    expect(invoiceStatusFor(0, 0)).toBe("paid");
  });
});
