import { describe, expect, it } from "vitest";
import {
  calculateEMI,
  calculateFD,
  calculateLumpsum,
  calculateRD,
  calculateRequiredSipForGoal,
  calculateRetirement,
  calculateSIP,
  formatDurationMonths,
  formatINR,
  formatINRCompact,
  formatPercent,
  safeNumber,
} from "../index";

describe("format helpers", () => {
  it("formats Indian currency accurately", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567");
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR(Number.NaN)).toBe("₹0");
    expect(formatINR(Number.POSITIVE_INFINITY)).toBe("₹0");
  });

  it("formats compact INR labels for chart axes", () => {
    expect(formatINRCompact(500)).toBe("₹500");
    expect(formatINRCompact(12500)).toBe("₹13K");
    expect(formatINRCompact(250000)).toBe("₹2.50L");
    expect(formatINRCompact(12500000)).toBe("₹1.25Cr");
    expect(formatINRCompact(-250000)).toBe("-₹2.50L");
  });

  it("formats percents and durations safely", () => {
    expect(formatPercent(8.567, 2)).toBe("8.57%");
    expect(formatPercent(Number.NaN)).toBe("0.00%");
    expect(formatDurationMonths(0)).toBe("0 mo");
    expect(formatDurationMonths(9)).toBe("9 mo");
    expect(formatDurationMonths(24)).toBe("2 yrs");
    expect(formatDurationMonths(27)).toBe("2y 3m");
    expect(safeNumber(Infinity, 42)).toBe(42);
  });
});

describe("EMI calculator", () => {
  it("matches standard ₹25L @ 8.5% for 20 years benchmark", () => {
    const res = calculateEMI({ loanAmount: 2_500_000, interestRate: 8.5, tenure: 20, tenureUnit: "years" });
    expect(Math.round(res.monthlyEmi)).toBe(21_696);
    expect(res.actualMonths).toBe(240);
    expect(res.yearlySchedule).toHaveLength(20);
    expect(res.monthlySchedule[res.monthlySchedule.length - 1].closingBalance).toBe(0);
    expect(res.interestSaved).toBe(0);
    expect(res.monthsSaved).toBe(0);
  });

  it("handles 0% interest rate without NaN", () => {
    const res = calculateEMI({ loanAmount: 120_000, interestRate: 0, tenure: 12, tenureUnit: "months" });
    expect(res.monthlyEmi).toBe(10_000);
    expect(res.totalInterest).toBe(0);
    expect(res.monthlySchedule[11].closingBalance).toBe(0);
  });

  it("handles zero loan amount cleanly", () => {
    const res = calculateEMI({ loanAmount: 0, interestRate: 9, tenure: 10, tenureUnit: "years" });
    expect(res.monthlyEmi).toBe(0);
    expect(res.totalPayment).toBe(0);
    expect(res.monthlySchedule).toHaveLength(0);
  });

  it("reduces tenure and saves interest with prepayments", () => {
    const base = calculateEMI({ loanAmount: 5_000_000, interestRate: 8.75, tenure: 20, tenureUnit: "years" });
    const prepaid = calculateEMI({
      loanAmount: 5_000_000,
      interestRate: 8.75,
      tenure: 20,
      tenureUnit: "years",
      extraMonthlyPayment: 10_000,
      annualPrepayment: 100_000,
      oneTimePrepayment: 200_000,
      oneTimePrepaymentMonth: 12,
    });
    expect(prepaid.actualMonths).toBeLessThan(base.actualMonths);
    expect(prepaid.monthsSaved).toBeGreaterThan(50);
    expect(prepaid.interestSaved).toBeGreaterThan(1_000_000);
    expect(prepaid.monthlySchedule[prepaid.monthlySchedule.length - 1].closingBalance).toBe(0);
  });

  it("computes effective APR higher than nominal rate when processing fee applies", () => {
    const res = calculateEMI({
      loanAmount: 1_000_000,
      interestRate: 10,
      tenure: 5,
      tenureUnit: "years",
      processingFeePercent: 2,
    });
    expect(res.processingFee).toBe(20_000);
    expect(res.effectiveApr).toBeGreaterThan(10.5);
  });
});

describe("SIP calculator", () => {
  it("matches standard ₹10K/mo @ 12% for 10 years annuity-due formula", () => {
    const res = calculateSIP({ monthlyInvestment: 10_000, returnRate: 12, timePeriod: 10 });
    expect(res.totalInvestment).toBe(1_200_000);
    expect(Math.round(res.futureValue)).toBe(2_323_391);
    expect(res.realFutureValue).toBeLessThan(res.futureValue);
    expect(res.yearlySchedule).toHaveLength(10);
  });

  it("handles 0% return rate without NaN", () => {
    const res = calculateSIP({ monthlyInvestment: 5_000, returnRate: 0, timePeriod: 5 });
    expect(res.totalInvestment).toBe(300_000);
    expect(res.futureValue).toBe(300_000);
    expect(res.estimatedReturns).toBe(0);
    expect(res.wealthMultiplier).toBe(1);
  });

  it("computes Step-Up SIP greater than flat SIP and applies FY 2026-27 LTCG tax", () => {
    const flat = calculateSIP({ monthlyInvestment: 10_000, returnRate: 12, timePeriod: 15, stepUpPercent: 0 });
    const stepUp = calculateSIP({
      monthlyInvestment: 10_000,
      returnRate: 12,
      timePeriod: 15,
      stepUpPercent: 10,
      applyTax: true,
    });
    expect(stepUp.totalInvestment).toBeGreaterThan(flat.totalInvestment);
    expect(stepUp.futureValue).toBeGreaterThan(flat.futureValue);
    const expectedTax = (stepUp.estimatedReturns - 125_000) * 0.125;
    expect(Math.abs(stepUp.estimatedTax - expectedTax)).toBeLessThan(1);
  });

  it("Goal Seek round-trips accurately", () => {
    const target = 5_000_000;
    const reqSip = calculateRequiredSipForGoal({
      targetAmount: target,
      returnRate: 12,
      timePeriod: 12,
      stepUpPercent: 10,
    });
    const verify = calculateSIP({
      monthlyInvestment: reqSip,
      returnRate: 12,
      timePeriod: 12,
      stepUpPercent: 10,
    });
    expect(Math.abs(verify.futureValue - target)).toBeLessThan(5_000);
  });
});

describe("Lumpsum calculator", () => {
  it("compares compounding frequencies and equivalent SIP", () => {
    const annual = calculateLumpsum({ investment: 100_000, returnRate: 12, timePeriod: 5, compoundingFrequency: "1" });
    const monthly = calculateLumpsum({ investment: 100_000, returnRate: 12, timePeriod: 5, compoundingFrequency: "12" });
    expect(Math.round(annual.futureValue)).toBe(176_234);
    expect(monthly.futureValue).toBeGreaterThan(annual.futureValue);
    expect(annual.yearlySchedule).toHaveLength(5);
    expect(annual.futureValue).toBeGreaterThan(annual.equivalentSipFutureValue);
  });

  it("handles 0% return cleanly", () => {
    const res = calculateLumpsum({ investment: 100_000, returnRate: 0, timePeriod: 5 });
    expect(res.futureValue).toBe(100_000);
    expect(res.totalReturns).toBe(0);
    expect(res.absoluteReturnPercent).toBe(0);
  });
});

describe("FD calculator", () => {
  it("computes true Effective Annual Yield (APY) different from nominal rate", () => {
    const res = calculateFD({
      depositAmount: 100_000,
      interestRate: 7,
      tenureMonths: 12,
      compoundingFrequency: "quarterly",
    });
    // (1 + 0.07/4)^4 - 1 = 7.1859% -> 7.19%
    expect(res.effectiveAnnualYield).toBeCloseTo(7.19, 2);
    expect(Math.round(res.maturityAmount)).toBe(107_186);
    expect(res.isTdsApplicable).toBe(false);
  });

  it("applies FY 2026-27 TDS thresholds (₹50K general / ₹1L senior) and +0.50% senior bonus", () => {
    const general = calculateFD({
      depositAmount: 1_000_000,
      interestRate: 7,
      tenureMonths: 12,
      isSeniorCitizen: false,
      taxSlabRate: 20.8,
    });
    expect(general.isTdsApplicable).toBe(true);
    expect(general.tdsThreshold).toBe(50_000);
    expect(general.estimatedTax).toBeGreaterThan(0);

    const senior = calculateFD({
      depositAmount: 1_000_000,
      interestRate: 7,
      tenureMonths: 12,
      isSeniorCitizen: true,
    });
    expect(senior.effectiveNominalRate).toBe(7.5);
    expect(senior.tdsThreshold).toBe(100_000);
    expect(senior.isTdsApplicable).toBe(false); // ~₹77K < ₹1L
  });

  it("handles zero deposit without NaN ROI", () => {
    const res = calculateFD({ depositAmount: 0, interestRate: 7, tenureMonths: 12 });
    expect(res.roiPercent).toBe(0);
    expect(Number.isNaN(res.roiPercent)).toBe(false);
  });

  it("supports non-cumulative payout mode", () => {
    const res = calculateFD({
      depositAmount: 1_200_000,
      interestRate: 7,
      tenureMonths: 24,
      payoutMode: "monthly",
    });
    expect(res.maturityAmount).toBe(1_200_000);
    expect(res.periodicPayout).toBe(7_000);
    expect(res.interestEarned).toBe(168_000);
  });
});

describe("RD calculator (Indian bank quarterly compounding)", () => {
  it("fixes the 3x interest bug: ₹5,000/mo @ 7% for 12m ≈ ₹62,311 (NOT ₹66,825)", () => {
    const res = calculateRD({ monthlyDeposit: 5_000, interestRate: 7, tenureMonths: 12 });
    expect(res.totalDeposit).toBe(60_000);
    expect(res.maturityAmount).toBeGreaterThan(62_250);
    expect(res.maturityAmount).toBeLessThan(62_400);
    expect(res.interestEarned).toBeGreaterThan(2_250);
    expect(res.interestEarned).toBeLessThan(2_400);
  });

  it("handles 0% rate and ₹0 deposit without NaN", () => {
    const zeroRate = calculateRD({ monthlyDeposit: 5_000, interestRate: 0, tenureMonths: 12 });
    expect(zeroRate.maturityAmount).toBe(60_000);
    expect(zeroRate.interestEarned).toBe(0);

    const zeroDep = calculateRD({ monthlyDeposit: 0, interestRate: 7, tenureMonths: 12 });
    expect(zeroDep.roiPercent).toBe(0);
    expect(Number.isNaN(zeroDep.roiPercent)).toBe(false);
  });
});

describe("Retirement calculator", () => {
  it("uses PV of growing annuity-due and depletes cleanly to ₹0 at life expectancy (with existing corpus)", () => {
    const res = calculateRetirement({
      currentAge: 30,
      retirementAge: 60,
      lifeExpectancy: 85,
      monthlyExpensesToday: 50_000,
      existingCorpus: 500_000,
      inflationRate: 6,
      preRetirementReturn: 12,
      postRetirementReturn: 8,
    });
    expect(res.yearsToRetirement).toBe(30);
    expect(res.yearsInRetirement).toBe(25);
    expect(res.corpusNeeded).toBeGreaterThan(50_000_000);
    expect(res.monthlySavingsRequired).toBeGreaterThan(10_000);
    const lastPoint = res.projection[res.projection.length - 1];
    expect(lastPoint.age).toBe(85);
    expect(lastPoint.corpusNominal).toBe(0);
    expect(lastPoint.corpusReal).toBe(0);
  });

  it("handles realReturn === 0 (postRetirementReturn === inflationRate)", () => {
    const res = calculateRetirement({
      currentAge: 40,
      retirementAge: 60,
      lifeExpectancy: 80,
      monthlyExpensesToday: 50_000,
      existingCorpus: 0,
      inflationRate: 6,
      preRetirementReturn: 10,
      postRetirementReturn: 6,
    });
    const expectedCorpus = res.futureMonthlyExpenses * 12 * 20;
    expect(Math.abs(res.corpusNeeded - expectedCorpus)).toBeLessThan(100);
    expect(res.projection[res.projection.length - 1].corpusNominal).toBe(0);
  });

  it("recognizes already-funded existing corpus and handles 0% pre-ret return", () => {
    const funded = calculateRetirement({
      currentAge: 35,
      retirementAge: 60,
      lifeExpectancy: 80,
      monthlyExpensesToday: 20_000,
      existingCorpus: 20_000_000,
      inflationRate: 5,
      preRetirementReturn: 10,
      postRetirementReturn: 7,
    });
    expect(funded.isGoalAlreadyFunded).toBe(true);
    expect(funded.monthlySavingsRequired).toBe(0);

    const zeroReturn = calculateRetirement({
      currentAge: 30,
      retirementAge: 40,
      lifeExpectancy: 50,
      monthlyExpensesToday: 10_000,
      existingCorpus: 0,
      inflationRate: 0,
      preRetirementReturn: 0,
      postRetirementReturn: 0,
    });
    expect(zeroReturn.corpusNeeded).toBe(1_200_000);
    expect(zeroReturn.monthlySavingsRequired).toBe(10_000);
  });
});
