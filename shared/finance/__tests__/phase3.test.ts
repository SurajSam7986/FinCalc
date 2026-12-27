import { describe, expect, it } from "vitest";
import { calculateCAGR, calculateRentVsBuy, calculateXIRR } from "../index";

describe("CAGR calculator", () => {
  it("matches exact compound annual growth rate (₹1L -> ₹3,10,585 in 10 yrs = 12%)", () => {
    const res = calculateCAGR({ initialValue: 100_000, finalValue: 310_585, years: 10 });
    expect(res.cagrPercent).toBeCloseTo(12, 1);
    expect(res.multiple).toBeCloseTo(3.11, 2);
    expect(res.yearlySchedule).toHaveLength(11);
  });

  it("handles zero initial value and loss scenarios cleanly", () => {
    const zero = calculateCAGR({ initialValue: 0, finalValue: 50_000, years: 5 });
    expect(zero.cagrPercent).toBe(0);
    expect(Number.isNaN(zero.cagrPercent)).toBe(false);

    const loss = calculateCAGR({ initialValue: 100_000, finalValue: 50_000, years: 2 });
    expect(loss.cagrPercent).toBeCloseTo(-29.29, 1);
  });
});

describe("XIRR calculator", () => {
  it("computes accurate annualized XIRR for a 1-year +10% cashflow", () => {
    const res = calculateXIRR({
      cashflows: [
        { date: "2025-01-01", amount: -100_000 },
        { date: "2026-01-01", amount: 110_000 },
      ],
    });
    expect(res.converged).toBe(true);
    expect(res.xirrPercent).toBeCloseTo(10, 1);
    expect(res.netGain).toBe(10_000);
  });

  it("computes accurate XIRR for irregular multi-year SIP cashflows", () => {
    const res = calculateXIRR({
      cashflows: [
        { date: "2023-01-10", amount: -50_000 },
        { date: "2023-07-15", amount: -50_000 },
        { date: "2024-02-01", amount: -50_000 },
        { date: "2025-01-10", amount: -50_000 },
        { date: "2026-12-27", amount: 278_000 },
      ],
    });
    expect(res.converged).toBe(true);
    expect(res.xirrPercent).toBeGreaterThan(10);
    expect(res.xirrPercent).toBeLessThan(20);
    expect(res.totalInvested).toBe(200_000);
    expect(res.totalRedeemed).toBe(278_000);
  });

  it("returns friendly error when all cashflows share the same sign", () => {
    const res = calculateXIRR({
      cashflows: [
        { date: "2024-01-01", amount: -10_000 },
        { date: "2025-01-01", amount: -10_000 },
      ],
    });
    expect(res.converged).toBe(false);
    expect(res.xirrPercent).toBeNull();
    expect(res.error).toBeDefined();
  });
});

describe("Rent vs Buy calculator", () => {
  it("picks Rent + Invest when equity return strongly beats appreciation & rent is low", () => {
    const res = calculateRentVsBuy({
      propertyPrice: 10_000_000,
      downPaymentPercent: 20,
      stampDutyPercent: 7,
      loanInterestRate: 8.5,
      loanTenureYears: 20,
      propertyAppreciationRate: 5,
      maintenancePercentPerYear: 1,
      monthlyRent: 30_000,
      rentEscalationPercent: 6,
      investmentReturnRate: 12,
      horizonYears: 20,
      applyLtcgTax: true,
    });
    expect(res.winner).toBe("rent");
    expect(res.netAdvantage).toBeGreaterThan(0);
    expect(res.yearlyComparison).toHaveLength(20);
    expect(res.yearlyComparison[19].loanBalance).toBe(0);
  });

  it("picks Buy when property appreciation is high and rent is expensive", () => {
    const res = calculateRentVsBuy({
      propertyPrice: 8_000_000,
      downPaymentPercent: 25,
      stampDutyPercent: 5,
      loanInterestRate: 8,
      loanTenureYears: 20,
      propertyAppreciationRate: 11,
      maintenancePercentPerYear: 0.5,
      monthlyRent: 50_000,
      rentEscalationPercent: 8,
      investmentReturnRate: 8,
      horizonYears: 20,
      applyLtcgTax: true,
    });
    expect(res.winner).toBe("buy");
    expect(res.breakEvenYear).not.toBeNull();
  });
});
