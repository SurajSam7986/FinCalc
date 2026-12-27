import { z } from "zod";
import { DEPOSIT_TDS } from "../constants/taxRates";
import { roundTo } from "./format";

export const fdInputSchema = z.object({
  depositAmount: z.number().min(0).max(1_000_000_000),
  interestRate: z.number().min(0).max(25),
  tenureMonths: z.number().int().min(1).max(240),
  compoundingFrequency: z.enum(["monthly", "quarterly", "half-yearly", "yearly"]).default("quarterly"),
  payoutMode: z.enum(["cumulative", "monthly", "quarterly"]).default("cumulative"),
  isSeniorCitizen: z.boolean().default(false),
  taxSlabRate: z.number().min(0).max(45).default(0),
});

export type FDInput = z.infer<typeof fdInputSchema>;

export interface FDYearlyRow {
  year: number;
  openingBalance: number;
  interestEarned: number;
  estimatedTax: number;
  closingBalance: number;
}

export interface FDResult {
  principal: number;
  effectiveNominalRate: number;
  effectiveAnnualYield: number;
  maturityAmount: number;
  interestEarned: number;
  periodicPayout: number;
  roiPercent: number;
  estimatedTax: number;
  postTaxInterest: number;
  postTaxMaturity: number;
  postTaxYieldPercent: number;
  year1Interest: number;
  tdsThreshold: number;
  isTdsApplicable: boolean;
  estimatedTdsAnnual: number;
  yearlySchedule: FDYearlyRow[];
}

export const FD_DEFAULTS: FDInput = {
  depositAmount: 100_000,
  interestRate: 7,
  tenureMonths: 12,
  compoundingFrequency: "quarterly",
  payoutMode: "cumulative",
  isSeniorCitizen: false,
  taxSlabRate: 0,
};

const COMPOUNDING_MAP = {
  monthly: 12,
  quarterly: 4,
  "half-yearly": 2,
  yearly: 1,
} as const;

export function calculateFD(rawInput: Partial<FDInput>): FDResult {
  const input = fdInputSchema.parse({ ...FD_DEFAULTS, ...rawInput });
  const principal = input.depositAmount;
  const effectiveNominalRate =
    input.interestRate + (input.isSeniorCitizen ? DEPOSIT_TDS.seniorCitizenRateBonus : 0);
  const r = effectiveNominalRate / 100;
  const totalYears = input.tenureMonths / 12;
  const n = COMPOUNDING_MAP[input.compoundingFrequency];

  let maturityAmount = principal;
  let interestEarned = 0;
  let periodicPayout = 0;
  let effectiveAnnualYield = effectiveNominalRate;

  const yearlySchedule: FDYearlyRow[] = [];
  const totalFullYears = Math.ceil(totalYears);

  if (input.payoutMode === "cumulative") {
    effectiveAnnualYield = (Math.pow(1 + r / n, n) - 1) * 100;
    maturityAmount = principal * Math.pow(1 + r / n, n * totalYears);
    interestEarned = Math.max(0, maturityAmount - principal);

    let runningBalance = principal;
    for (let yr = 1; yr <= totalFullYears; yr++) {
      const yrEndYears = Math.min(yr, totalYears);
      const nextBalance = principal * Math.pow(1 + r / n, n * yrEndYears);
      const yrInterest = Math.max(0, nextBalance - runningBalance);
      yearlySchedule.push({
        year: yr,
        openingBalance: roundTo(runningBalance, 2),
        interestEarned: roundTo(yrInterest, 2),
        estimatedTax: roundTo((yrInterest * input.taxSlabRate) / 100, 2),
        closingBalance: roundTo(nextBalance, 2),
      });
      runningBalance = nextBalance;
    }
  } else {
    // Non-cumulative FD: interest is paid out periodically, principal remains unchanged
    const payoutsPerYear = input.payoutMode === "monthly" ? 12 : 4;
    periodicPayout = (principal * r) / payoutsPerYear;
    interestEarned = principal * r * totalYears;
    maturityAmount = principal;
    effectiveAnnualYield = effectiveNominalRate;

    for (let yr = 1; yr <= totalFullYears; yr++) {
      const prevYears = yr - 1;
      const elapsed = Math.min(yr, totalYears) - prevYears;
      const yrInterest = principal * r * elapsed;
      yearlySchedule.push({
        year: yr,
        openingBalance: roundTo(principal, 2),
        interestEarned: roundTo(yrInterest, 2),
        estimatedTax: roundTo((yrInterest * input.taxSlabRate) / 100, 2),
        closingBalance: roundTo(principal, 2),
      });
    }
  }

  const year1Interest = yearlySchedule[0]?.interestEarned ?? 0;
  const tdsThreshold = input.isSeniorCitizen
    ? DEPOSIT_TDS.thresholdSenior
    : DEPOSIT_TDS.thresholdGeneral;
  const isTdsApplicable = year1Interest > tdsThreshold;
  const estimatedTdsAnnual = isTdsApplicable
    ? (year1Interest * DEPOSIT_TDS.rateWithPan) / 100
    : 0;

  const estimatedTax = (interestEarned * input.taxSlabRate) / 100;
  const postTaxInterest = Math.max(0, interestEarned - estimatedTax);
  const postTaxMaturity =
    input.payoutMode === "cumulative" ? principal + postTaxInterest : principal;
  const postTaxYieldPercent = effectiveAnnualYield * (1 - input.taxSlabRate / 100);
  const roiPercent = principal > 0 ? (interestEarned / principal) * 100 : 0;

  return {
    principal: roundTo(principal, 2),
    effectiveNominalRate: roundTo(effectiveNominalRate, 2),
    effectiveAnnualYield: roundTo(effectiveAnnualYield, 2),
    maturityAmount: roundTo(maturityAmount, 2),
    interestEarned: roundTo(interestEarned, 2),
    periodicPayout: roundTo(periodicPayout, 2),
    roiPercent: roundTo(roiPercent, 2),
    estimatedTax: roundTo(estimatedTax, 2),
    postTaxInterest: roundTo(postTaxInterest, 2),
    postTaxMaturity: roundTo(postTaxMaturity, 2),
    postTaxYieldPercent: roundTo(postTaxYieldPercent, 2),
    year1Interest: roundTo(year1Interest, 2),
    tdsThreshold,
    isTdsApplicable,
    estimatedTdsAnnual: roundTo(estimatedTdsAnnual, 2),
    yearlySchedule,
  };
}
