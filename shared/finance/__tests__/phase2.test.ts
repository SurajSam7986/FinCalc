import { describe, expect, it } from "vitest";
import {
  calculateEPF,
  calculateIncomeTaxComparison,
  calculatePPF,
  calculatePrepayVsSip,
  calculateSSY,
  calculateSWP,
} from "../index";

describe("SWP calculator", () => {
  it("sustains corpus when return exceeds withdrawal rate", () => {
    const res = calculateSWP({
      totalInvestment: 5_000_000,
      monthlyWithdrawal: 25_000,
      annualReturnRate: 9,
      tenureYears: 20,
    });
    expect(res.lastsFullTenure).toBe(true);
    expect(res.depletedAtMonth).toBeNull();
    expect(res.totalWithdrawn).toBe(6_000_000);
    expect(res.finalBalance).toBeGreaterThan(5_000_000);
  });

  it("detects exact depletion month when withdrawals exceed growth", () => {
    const res = calculateSWP({
      totalInvestment: 1_200_000,
      monthlyWithdrawal: 100_000,
      annualReturnRate: 0,
      tenureYears: 5,
    });
    expect(res.lastsFullTenure).toBe(false);
    expect(res.depletedAtMonth).toBe(12);
    expect(res.totalWithdrawn).toBe(1_200_000);
    expect(res.finalBalance).toBe(0);
  });

  it("handles inflation step-up withdrawals cleanly", () => {
    const flat = calculateSWP({
      totalInvestment: 5_000_000,
      monthlyWithdrawal: 35_000,
      annualReturnRate: 8,
      tenureYears: 15,
      withdrawalIncreasePercent: 0,
    });
    const stepped = calculateSWP({
      totalInvestment: 5_000_000,
      monthlyWithdrawal: 35_000,
      annualReturnRate: 8,
      tenureYears: 15,
      withdrawalIncreasePercent: 6,
    });
    expect(stepped.totalWithdrawn).toBeGreaterThan(flat.totalWithdrawn);
    expect(stepped.finalBalance).toBeLessThan(flat.finalBalance);
  });
});

describe("Home Loan Prepayment vs SIP", () => {
  it("picks SIP when post-tax equity return materially beats loan rate", () => {
    const res = calculatePrepayVsSip({
      loanAmount: 5_000_000,
      loanInterestRate: 8.5,
      tenureYears: 20,
      monthlySurplus: 20_000,
      sipExpectedReturn: 14,
      applyTaxDeduction24b: true,
      taxSlabRate: 31.2,
      applySipLtcgTax: true,
    });
    expect(res.winner).toBe("sip");
    expect(res.monthsSaved).toBeGreaterThan(60);
    expect(res.taxBenefitLost24b).toBeGreaterThan(0);
    expect(res.effectiveLoanRate).toBeLessThan(8.5);
    expect(res.yearlyComparison).toHaveLength(20);
  });

  it("picks Prepayment when loan rate beats SIP return", () => {
    const res = calculatePrepayVsSip({
      loanAmount: 4_000_000,
      loanInterestRate: 11,
      tenureYears: 15,
      monthlySurplus: 15_000,
      sipExpectedReturn: 7,
      applyTaxDeduction24b: false,
      applySipLtcgTax: true,
    });
    expect(res.winner).toBe("prepay");
    expect(res.netWealthAdvantage).toBeGreaterThan(0);
  });
});

describe("India Small Savings & EPF schemes", () => {
  it("computes PPF 15-year maturity accurately (₹1.5L/yr @ 7.1% ≈ ₹40.68L)", () => {
    const res = calculatePPF({
      annualInvestment: 150_000,
      tenureYears: 15,
      interestRate: 7.1,
      depositFrequency: "yearly",
    });
    expect(res.totalInvested).toBe(2_250_000);
    expect(Math.round(res.maturityValue)).toBeGreaterThan(4_060_000);
    expect(Math.round(res.maturityValue)).toBeLessThan(4_075_000);
    expect(res.yearlySchedule).toHaveLength(15);
  });

  it("computes SSY (15 deposit yrs, 21 maturity yrs @ 8.2%)", () => {
    const res = calculateSSY({
      annualInvestment: 150_000,
      girlAge: 2,
      interestRate: 8.2,
    });
    expect(res.totalInvested).toBe(2_250_000);
    expect(res.maturityAge).toBe(23);
    expect(res.yearlySchedule).toHaveLength(21);
    expect(res.maturityValue).toBeGreaterThan(6_900_000);
    expect(res.balanceAtAge18).toBeGreaterThan(4_000_000);
  });

  it("computes EPF using monthly running balance with salary increment", () => {
    const res = calculateEPF({
      monthlyBasicDa: 50_000,
      currentAge: 28,
      retirementAge: 58,
      annualSalaryIncrement: 6,
      existingBalance: 200_000,
      interestRate: 8.25,
    });
    expect(res.yearsRemaining).toBe(30);
    expect(res.yearlySchedule).toHaveLength(30);
    expect(res.finalBalance).toBeGreaterThan(res.totalEmployeeContribution + res.totalEmployerContribution);
    expect(res.finalBalance).toBeGreaterThan(10_000_000);
  });
});

describe("Income Tax Comparator (FY 2026-27)", () => {
  it("gives zero tax in New Regime for ₹12.75L gross salary", () => {
    const res = calculateIncomeTaxComparison({
      annualSalary: 1_275_000,
      otherIncome: 0,
      interestIncome: 0,
      isSalaried: true,
      deduction80C: 150_000,
      deduction80D: 25_000,
      deduction80CCD1B: 0,
      homeLoanInterest24b: 0,
      hraExemption: 0,
      otherDeductions: 0,
    });
    expect(res.newRegime.taxableIncome).toBe(1_200_000);
    expect(res.newRegime.totalTax).toBe(0);
    expect(res.recommended).toBe("new");
  });

  it("applies Sec 157 / 87A marginal relief just above ₹12L taxable income", () => {
    const res = calculateIncomeTaxComparison({
      annualSalary: 1_285_000, // ₹12,10,000 taxable after ₹75K std ded
      otherIncome: 0,
      interestIncome: 0,
      isSalaried: true,
    });
    // Excess over ₹12L is ₹10,000; raw slab tax would be ₹61,500
    expect(res.newRegime.taxAfterRebate).toBe(10_000);
    expect(res.newRegime.totalTax).toBe(10_400); // ₹10,000 + 4% cess
    expect(res.newRegime.marginalRelief).toBe(51_500);
  });

  it("recommends Old Regime when deductions are large enough", () => {
    const res = calculateIncomeTaxComparison({
      annualSalary: 1_800_000,
      otherIncome: 0,
      interestIncome: 0,
      isSalaried: true,
      deduction80C: 150_000,
      deduction80D: 50_000,
      deduction80CCD1B: 50_000,
      homeLoanInterest24b: 200_000,
      hraExemption: 300_000,
      otherDeductions: 0,
    });
    expect(res.recommended).toBe("old");
    expect(res.oldRegime.totalTax).toBeLessThan(res.newRegime.totalTax);
    expect(res.savings).toBeGreaterThan(0);
  });

  it("handles ₹0 income cleanly without NaN", () => {
    const res = calculateIncomeTaxComparison({ annualSalary: 0, interestIncome: 0 });
    expect(res.newRegime.totalTax).toBe(0);
    expect(res.newRegime.effectiveRate).toBe(0);
    expect(res.oldRegime.totalTax).toBe(0);
    expect(res.recommended).toBe("tie");
  });
});
