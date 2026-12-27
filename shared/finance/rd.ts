import { z } from "zod";
import { DEPOSIT_TDS } from "../constants/taxRates";
import { roundTo } from "./format";

export const rdInputSchema = z.object({
  monthlyDeposit: z.number().min(0).max(10_000_000),
  interestRate: z.number().min(0).max(25),
  tenureMonths: z.number().int().min(1).max(240),
  isSeniorCitizen: z.boolean().default(false),
  taxSlabRate: z.number().min(0).max(45).default(0),
});

export type RDInput = z.infer<typeof rdInputSchema>;

export interface RDYearlyRow {
  year: number;
  cumulativeDeposit: number;
  cumulativeInterest: number;
  totalValue: number;
}

export interface RDResult {
  monthlyDeposit: number;
  effectiveNominalRate: number;
  totalDeposit: number;
  interestEarned: number;
  maturityAmount: number;
  roiPercent: number;
  estimatedTax: number;
  postTaxInterest: number;
  postTaxMaturity: number;
  year1Interest: number;
  tdsThreshold: number;
  isTdsApplicable: boolean;
  yearlySchedule: RDYearlyRow[];
}

export const RD_DEFAULTS: RDInput = {
  monthlyDeposit: 5_000,
  interestRate: 7,
  tenureMonths: 12,
  isSeniorCitizen: false,
  taxSlabRate: 0,
};

/**
 * Exact Indian Bank RD maturity formula (quarterly compounding on monthly deposits):
 * M = sum_{k=1}^{n} P * (1 + r/4)^(4 * (n - k + 1) / 12)
 */
function rdBalanceAtMonth(monthlyDeposit: number, annualRateDecimal: number, months: number): number {
  if (monthlyDeposit <= 0 || months <= 0) return 0;
  if (annualRateDecimal === 0) return monthlyDeposit * months;

  let total = 0;
  const quarterlyFactor = 1 + annualRateDecimal / 4;
  for (let k = 1; k <= months; k++) {
    const monthsRemaining = months - k + 1;
    const quarters = monthsRemaining / 3; // (4 * monthsRemaining) / 12
    total += monthlyDeposit * Math.pow(quarterlyFactor, quarters);
  }
  return total;
}

export function calculateRD(rawInput: Partial<RDInput>): RDResult {
  const input = rdInputSchema.parse({ ...RD_DEFAULTS, ...rawInput });
  const effectiveNominalRate =
    input.interestRate + (input.isSeniorCitizen ? DEPOSIT_TDS.seniorCitizenRateBonus : 0);
  const r = effectiveNominalRate / 100;
  const P = input.monthlyDeposit;
  const n = input.tenureMonths;

  const maturityAmount = rdBalanceAtMonth(P, r, n);
  const totalDeposit = P * n;
  const interestEarned = Math.max(0, maturityAmount - totalDeposit);

  const yearlySchedule: RDYearlyRow[] = [];
  const totalYears = Math.ceil(n / 12);
  for (let yr = 1; yr <= totalYears; yr++) {
    const m = Math.min(yr * 12, n);
    const val = rdBalanceAtMonth(P, r, m);
    const dep = P * m;
    yearlySchedule.push({
      year: yr,
      cumulativeDeposit: roundTo(dep, 2),
      cumulativeInterest: roundTo(Math.max(0, val - dep), 2),
      totalValue: roundTo(val, 2),
    });
  }

  const year1Interest = yearlySchedule[0]?.cumulativeInterest ?? 0;
  const tdsThreshold = input.isSeniorCitizen
    ? DEPOSIT_TDS.thresholdSenior
    : DEPOSIT_TDS.thresholdGeneral;
  const isTdsApplicable = year1Interest > tdsThreshold;

  const estimatedTax = (interestEarned * input.taxSlabRate) / 100;
  const postTaxInterest = Math.max(0, interestEarned - estimatedTax);
  const postTaxMaturity = totalDeposit + postTaxInterest;
  const roiPercent = totalDeposit > 0 ? (interestEarned / totalDeposit) * 100 : 0;

  return {
    monthlyDeposit: roundTo(P, 2),
    effectiveNominalRate: roundTo(effectiveNominalRate, 2),
    totalDeposit: roundTo(totalDeposit, 2),
    interestEarned: roundTo(interestEarned, 2),
    maturityAmount: roundTo(maturityAmount, 2),
    roiPercent: roundTo(roiPercent, 2),
    estimatedTax: roundTo(estimatedTax, 2),
    postTaxInterest: roundTo(postTaxInterest, 2),
    postTaxMaturity: roundTo(postTaxMaturity, 2),
    year1Interest: roundTo(year1Interest, 2),
    tdsThreshold,
    isTdsApplicable,
    yearlySchedule,
  };
}
