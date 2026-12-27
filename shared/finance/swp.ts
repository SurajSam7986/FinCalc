import { z } from "zod";
import { roundTo } from "./format";

export const swpInputSchema = z.object({
  totalInvestment: z.number().min(0).max(1_000_000_000),
  monthlyWithdrawal: z.number().min(0).max(50_000_000),
  annualReturnRate: z.number().min(0).max(40),
  tenureYears: z.number().int().min(1).max(60),
  withdrawalIncreasePercent: z.number().min(0).max(20).default(0),
});

export type SWPInput = z.infer<typeof swpInputSchema>;

export interface SWPYearlyRow {
  year: number;
  monthlyWithdrawal: number;
  annualWithdrawn: number;
  interestEarned: number;
  closingBalance: number;
  cumulativeWithdrawn: number;
}

export interface SWPResult {
  initialInvestment: number;
  totalWithdrawn: number;
  totalReturnsEarned: number;
  finalBalance: number;
  depletedAtMonth: number | null;
  lastsFullTenure: boolean;
  requestedMonths: number;
  yearlySchedule: SWPYearlyRow[];
}

export const SWP_DEFAULTS: SWPInput = {
  totalInvestment: 5_000_000,
  monthlyWithdrawal: 35_000,
  annualReturnRate: 8,
  tenureYears: 20,
  withdrawalIncreasePercent: 0,
};

export function calculateSWP(rawInput: Partial<SWPInput>): SWPResult {
  const input = swpInputSchema.parse({ ...SWP_DEFAULTS, ...rawInput });
  const monthlyRate = input.annualReturnRate / 12 / 100;
  const requestedMonths = input.tenureYears * 12;

  let balance = input.totalInvestment;
  let totalWithdrawn = 0;
  let totalReturnsEarned = 0;
  let depletedAtMonth: number | null = null;
  const yearlySchedule: SWPYearlyRow[] = [];

  for (let year = 1; year <= input.tenureYears; year++) {
    const monthlyWithdrawal =
      input.monthlyWithdrawal * Math.pow(1 + input.withdrawalIncreasePercent / 100, year - 1);
    let annualWithdrawn = 0;
    let annualInterest = 0;

    for (let m = 1; m <= 12; m++) {
      const globalMonth = (year - 1) * 12 + m;
      if (balance <= 0) {
        if (depletedAtMonth === null && input.monthlyWithdrawal > 0) {
          depletedAtMonth = globalMonth;
        }
        continue;
      }

      // Growth earned during the month before end-of-month withdrawal
      const interest = balance * monthlyRate;
      balance += interest;
      annualInterest += interest;
      totalReturnsEarned += interest;

      const actualWithdrawal = Math.min(balance, monthlyWithdrawal);
      balance = Math.max(0, balance - actualWithdrawal);
      annualWithdrawn += actualWithdrawal;
      totalWithdrawn += actualWithdrawal;

      if (balance < 0.01) {
        balance = 0;
        if (depletedAtMonth === null && input.monthlyWithdrawal > 0) {
          depletedAtMonth = globalMonth;
        }
      }
    }

    yearlySchedule.push({
      year,
      monthlyWithdrawal: roundTo(monthlyWithdrawal, 2),
      annualWithdrawn: roundTo(annualWithdrawn, 2),
      interestEarned: roundTo(annualInterest, 2),
      closingBalance: roundTo(balance, 2),
      cumulativeWithdrawn: roundTo(totalWithdrawn, 2),
    });
  }

  return {
    initialInvestment: roundTo(input.totalInvestment, 2),
    totalWithdrawn: roundTo(totalWithdrawn, 2),
    totalReturnsEarned: roundTo(totalReturnsEarned, 2),
    finalBalance: roundTo(balance, 2),
    depletedAtMonth,
    lastsFullTenure: depletedAtMonth === null,
    requestedMonths,
    yearlySchedule,
  };
}
