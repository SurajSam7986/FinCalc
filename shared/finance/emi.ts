import { z } from "zod";
import { roundTo, safeNumber } from "./format";

export const emiInputSchema = z.object({
  loanAmount: z.number().min(0).max(1_000_000_000),
  interestRate: z.number().min(0).max(50),
  tenure: z.number().min(1).max(600),
  tenureUnit: z.enum(["years", "months"]).default("years"),
  extraMonthlyPayment: z.number().min(0).max(100_000_000).default(0),
  annualPrepayment: z.number().min(0).max(100_000_000).default(0),
  oneTimePrepayment: z.number().min(0).max(1_000_000_000).default(0),
  oneTimePrepaymentMonth: z.number().int().min(1).max(600).default(12),
  processingFeePercent: z.number().min(0).max(10).default(0),
});

export type EMIInput = z.infer<typeof emiInputSchema>;

export interface EMIScheduleRow {
  month: number;
  year: number;
  openingBalance: number;
  emi: number;
  principal: number;
  interest: number;
  prepayment: number;
  closingBalance: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
}

export interface EMIYearlyRow {
  year: number;
  openingBalance: number;
  principal: number;
  interest: number;
  prepayment: number;
  closingBalance: number;
  totalPaid: number;
}

export interface EMIResult {
  monthlyEmi: number;
  totalMonthsOriginal: number;
  actualMonths: number;
  monthsSaved: number;
  principalAmount: number;
  totalInterest: number;
  totalInterestWithoutPrepayment: number;
  interestSaved: number;
  totalPrepayments: number;
  totalPayment: number;
  processingFee: number;
  effectiveApr: number;
  monthlySchedule: EMIScheduleRow[];
  yearlySchedule: EMIYearlyRow[];
}

export const EMI_DEFAULTS: EMIInput = {
  loanAmount: 2_500_000,
  interestRate: 8.5,
  tenure: 20,
  tenureUnit: "years",
  extraMonthlyPayment: 0,
  annualPrepayment: 0,
  oneTimePrepayment: 0,
  oneTimePrepaymentMonth: 12,
  processingFeePercent: 0,
};

function computeBaseEmi(principal: number, monthlyRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate === 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
}

/**
 * Bisection solver for annualized effective APR when an upfront processing fee applies.
 */
function solveEffectiveApr(
  netDisbursed: number,
  monthlyCashflows: number[],
  nominalAnnualRate: number,
): number {
  if (netDisbursed <= 0 || monthlyCashflows.length === 0) return nominalAnnualRate;
  const totalOutflow = monthlyCashflows.reduce((sum, cf) => sum + cf, 0);
  if (totalOutflow <= netDisbursed) return 0;

  let low = 0;
  let high = Math.max(0.05, (nominalAnnualRate / 100) * 2 + 0.1);
  // Expand upper bound if processing fee is very high on a short loan
  const npv = (monthlyR: number) =>
    monthlyCashflows.reduce(
      (sum, cf, idx) => sum + cf / Math.pow(1 + monthlyR, idx + 1),
      -netDisbursed,
    );

  let guard = 0;
  while (npv(high / 12) > 0 && guard < 20) {
    high *= 2;
    guard++;
  }

  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (npv(mid / 12) > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return roundTo(((low + high) / 2) * 100, 2);
}

export function calculateEMI(rawInput: Partial<EMIInput>): EMIResult {
  const input = emiInputSchema.parse({ ...EMI_DEFAULTS, ...rawInput });
  const principal = Math.max(0, input.loanAmount);
  const totalMonthsOriginal = Math.max(
    1,
    Math.min(600, Math.round(input.tenureUnit === "years" ? input.tenure * 12 : input.tenure)),
  );
  const monthlyRate = input.interestRate / 12 / 100;
  const processingFee = (principal * input.processingFeePercent) / 100;

  if (principal === 0) {
    return {
      monthlyEmi: 0,
      totalMonthsOriginal,
      actualMonths: 0,
      monthsSaved: 0,
      principalAmount: 0,
      totalInterest: 0,
      totalInterestWithoutPrepayment: 0,
      interestSaved: 0,
      totalPrepayments: 0,
      totalPayment: 0,
      processingFee: 0,
      effectiveApr: 0,
      monthlySchedule: [],
      yearlySchedule: [],
    };
  }

  const baseEmi = computeBaseEmi(principal, monthlyRate, totalMonthsOriginal);
  const totalInterestWithoutPrepayment = Math.max(0, baseEmi * totalMonthsOriginal - principal);

  const monthlySchedule: EMIScheduleRow[] = [];
  const monthlyCashflows: number[] = [];
  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  let totalPrepayments = 0;

  for (let month = 1; month <= totalMonthsOriginal && balance > 0.005; month++) {
    const openingBalance = balance;
    const interest = openingBalance * monthlyRate;
    let principalPart = baseEmi - interest;

    // Reconcile final month to ensure closing balance hits exact zero
    if (principalPart >= openingBalance - 0.01 || month === totalMonthsOriginal) {
      principalPart = openingBalance;
    }

    balance = Math.max(0, openingBalance - principalPart);
    const emiPaid = principalPart + interest;

    let prepayment = 0;
    if (balance > 0.005) {
      if (input.extraMonthlyPayment > 0) {
        prepayment += input.extraMonthlyPayment;
      }
      if (input.annualPrepayment > 0 && month % 12 === 0) {
        prepayment += input.annualPrepayment;
      }
      if (input.oneTimePrepayment > 0 && month === input.oneTimePrepaymentMonth) {
        prepayment += input.oneTimePrepayment;
      }
      prepayment = Math.min(prepayment, balance);
      balance = Math.max(0, balance - prepayment);
    }

    if (balance < 0.01) {
      balance = 0;
    }

    cumulativeInterest += interest;
    cumulativePrincipal += principalPart + prepayment;
    totalPrepayments += prepayment;
    monthlyCashflows.push(emiPaid + prepayment);

    monthlySchedule.push({
      month,
      year: Math.ceil(month / 12),
      openingBalance: roundTo(openingBalance, 2),
      emi: roundTo(emiPaid, 2),
      principal: roundTo(principalPart, 2),
      interest: roundTo(interest, 2),
      prepayment: roundTo(prepayment, 2),
      closingBalance: roundTo(balance, 2),
      cumulativeInterest: roundTo(cumulativeInterest, 2),
      cumulativePrincipal: roundTo(cumulativePrincipal, 2),
    });
  }

  // Group into year-wise schedule
  const yearlyMap = new Map<number, EMIYearlyRow>();
  for (const row of monthlySchedule) {
    const existing = yearlyMap.get(row.year);
    if (!existing) {
      yearlyMap.set(row.year, {
        year: row.year,
        openingBalance: row.openingBalance,
        principal: row.principal,
        interest: row.interest,
        prepayment: row.prepayment,
        closingBalance: row.closingBalance,
        totalPaid: row.emi + row.prepayment,
      });
    } else {
      existing.principal = roundTo(existing.principal + row.principal, 2);
      existing.interest = roundTo(existing.interest + row.interest, 2);
      existing.prepayment = roundTo(existing.prepayment + row.prepayment, 2);
      existing.closingBalance = row.closingBalance;
      existing.totalPaid = roundTo(existing.totalPaid + row.emi + row.prepayment, 2);
    }
  }

  const actualMonths = monthlySchedule.length;
  const interestSaved = Math.max(0, totalInterestWithoutPrepayment - cumulativeInterest);
  const monthsSaved = Math.max(0, totalMonthsOriginal - actualMonths);
  const netDisbursed = principal - processingFee;
  const effectiveApr =
    processingFee > 0
      ? solveEffectiveApr(netDisbursed, monthlyCashflows, input.interestRate)
      : roundTo(input.interestRate, 2);

  return {
    monthlyEmi: roundTo(safeNumber(baseEmi), 2),
    totalMonthsOriginal,
    actualMonths,
    monthsSaved,
    principalAmount: roundTo(principal, 2),
    totalInterest: roundTo(cumulativeInterest, 2),
    totalInterestWithoutPrepayment: roundTo(totalInterestWithoutPrepayment, 2),
    interestSaved: roundTo(interestSaved, 2),
    totalPrepayments: roundTo(totalPrepayments, 2),
    totalPayment: roundTo(principal + cumulativeInterest + processingFee, 2),
    processingFee: roundTo(processingFee, 2),
    effectiveApr,
    monthlySchedule,
    yearlySchedule: Array.from(yearlyMap.values()),
  };
}
