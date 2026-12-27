import { z } from "zod";
import { EQUITY_MF_TAX } from "../constants/taxRates";
import { roundTo } from "./format";

export const sipInputSchema = z.object({
  monthlyInvestment: z.number().min(0).max(100_000_000),
  returnRate: z.number().min(0).max(50),
  timePeriod: z.number().int().min(1).max(60),
  stepUpPercent: z.number().min(0).max(50).default(0),
  inflationRate: z.number().min(0).max(20).default(6),
  applyTax: z.boolean().default(false),
});

export type SIPInput = z.infer<typeof sipInputSchema>;

export interface SIPYearlyRow {
  year: number;
  monthlySip: number;
  invested: number;
  returns: number;
  total: number;
  realValue: number;
}

export interface SIPResult {
  totalInvestment: number;
  estimatedReturns: number;
  futureValue: number;
  realFutureValue: number;
  estimatedTax: number;
  postTaxFutureValue: number;
  absoluteReturnPercent: number;
  wealthMultiplier: number;
  yearlySchedule: SIPYearlyRow[];
}

export const SIP_DEFAULTS: SIPInput = {
  monthlyInvestment: 10_000,
  returnRate: 12,
  timePeriod: 10,
  stepUpPercent: 0,
  inflationRate: 6,
  applyTax: false,
};

export function calculateSIP(rawInput: Partial<SIPInput>): SIPResult {
  const input = sipInputSchema.parse({ ...SIP_DEFAULTS, ...rawInput });
  const monthlyRate = input.returnRate / 12 / 100;
  const inflationFactorBase = 1 + input.inflationRate / 100;

  let balance = 0;
  let totalInvested = 0;
  const yearlySchedule: SIPYearlyRow[] = [];

  for (let year = 1; year <= input.timePeriod; year++) {
    const monthlySip =
      input.monthlyInvestment * Math.pow(1 + input.stepUpPercent / 100, year - 1);

    for (let month = 1; month <= 12; month++) {
      // Annuity-due: contribution made at start of each month
      balance = (balance + monthlySip) * (1 + monthlyRate);
      totalInvested += monthlySip;
    }

    const realValue = balance / Math.pow(inflationFactorBase, year);
    yearlySchedule.push({
      year,
      monthlySip: roundTo(monthlySip, 2),
      invested: roundTo(totalInvested, 2),
      returns: roundTo(balance - totalInvested, 2),
      total: roundTo(balance, 2),
      realValue: roundTo(realValue, 2),
    });
  }

  const estimatedReturns = Math.max(0, balance - totalInvested);
  const realFutureValue = balance / Math.pow(inflationFactorBase, input.timePeriod);
  const taxableGain = Math.max(0, estimatedReturns - EQUITY_MF_TAX.ltcgExemption);
  const estimatedTax = input.applyTax ? (taxableGain * EQUITY_MF_TAX.ltcgRate) / 100 : 0;
  const postTaxFutureValue = balance - estimatedTax;

  return {
    totalInvestment: roundTo(totalInvested, 2),
    estimatedReturns: roundTo(estimatedReturns, 2),
    futureValue: roundTo(balance, 2),
    realFutureValue: roundTo(realFutureValue, 2),
    estimatedTax: roundTo(estimatedTax, 2),
    postTaxFutureValue: roundTo(postTaxFutureValue, 2),
    absoluteReturnPercent:
      totalInvested > 0 ? roundTo((estimatedReturns / totalInvested) * 100, 2) : 0,
    wealthMultiplier: totalInvested > 0 ? roundTo(balance / totalInvested, 2) : 0,
    yearlySchedule,
  };
}

/**
 * Goal Seek: reverse-solves the starting monthly SIP needed to hit a target corpus.
 */
export function calculateRequiredSipForGoal(params: {
  targetAmount: number;
  returnRate: number;
  timePeriod: number;
  stepUpPercent?: number;
}): number {
  const { targetAmount, returnRate, timePeriod, stepUpPercent = 0 } = params;
  if (targetAmount <= 0 || timePeriod <= 0) return 0;

  let low = 0;
  let high = targetAmount / (timePeriod * 12);
  // Compute value for unit ₹1 starting SIP to solve linearly (SIP future value is strictly linear in P)
  const unitResult = calculateSIP({
    monthlyInvestment: 1,
    returnRate,
    timePeriod,
    stepUpPercent,
    inflationRate: 0,
    applyTax: false,
  });

  if (unitResult.futureValue <= 0) return roundTo(high, 0);
  low = targetAmount / unitResult.futureValue;
  return roundTo(low, 0);
}
