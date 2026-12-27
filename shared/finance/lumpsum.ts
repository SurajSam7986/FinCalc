import { z } from "zod";
import { EQUITY_MF_TAX } from "../constants/taxRates";
import { roundTo } from "./format";
import { calculateSIP } from "./sip";

export const lumpsumInputSchema = z.object({
  investment: z.number().min(0).max(1_000_000_000),
  returnRate: z.number().min(0).max(50),
  timePeriod: z.number().int().min(1).max(60),
  compoundingFrequency: z.enum(["1", "2", "4", "12"]).default("1"),
  inflationRate: z.number().min(0).max(20).default(6),
  applyTax: z.boolean().default(false),
});

export type LumpsumInput = z.infer<typeof lumpsumInputSchema>;

export interface LumpsumYearlyRow {
  year: number;
  principal: number;
  returns: number;
  total: number;
  realValue: number;
  equivalentSipTotal: number;
}

export interface LumpsumResult {
  principal: number;
  futureValue: number;
  totalReturns: number;
  realFutureValue: number;
  estimatedTax: number;
  postTaxFutureValue: number;
  effectiveAnnualRate: number;
  absoluteReturnPercent: number;
  wealthMultiplier: number;
  equivalentMonthlySip: number;
  equivalentSipFutureValue: number;
  yearlySchedule: LumpsumYearlyRow[];
}

export const LUMPSUM_DEFAULTS: LumpsumInput = {
  investment: 100_000,
  returnRate: 12,
  timePeriod: 10,
  compoundingFrequency: "1",
  inflationRate: 6,
  applyTax: false,
};

export function calculateLumpsum(rawInput: Partial<LumpsumInput>): LumpsumResult {
  const input = lumpsumInputSchema.parse({ ...LUMPSUM_DEFAULTS, ...rawInput });
  const n = Number(input.compoundingFrequency);
  const r = input.returnRate / 100;
  const inflationBase = 1 + input.inflationRate / 100;
  const equivalentMonthlySip = input.investment / (input.timePeriod * 12);

  // Use effective annual rate for fair SIP comparison
  const effectiveAnnualRate = (Math.pow(1 + r / n, n) - 1) * 100;
  const sipComparison = calculateSIP({
    monthlyInvestment: equivalentMonthlySip,
    returnRate: effectiveAnnualRate,
    timePeriod: input.timePeriod,
    inflationRate: input.inflationRate,
    applyTax: false,
  });

  const yearlySchedule: LumpsumYearlyRow[] = [];
  for (let year = 1; year <= input.timePeriod; year++) {
    const total = input.investment * Math.pow(1 + r / n, n * year);
    const returns = total - input.investment;
    const realValue = total / Math.pow(inflationBase, year);
    yearlySchedule.push({
      year,
      principal: roundTo(input.investment, 2),
      returns: roundTo(returns, 2),
      total: roundTo(total, 2),
      realValue: roundTo(realValue, 2),
      equivalentSipTotal: sipComparison.yearlySchedule[year - 1]?.total ?? 0,
    });
  }

  const futureValue = input.investment * Math.pow(1 + r / n, n * input.timePeriod);
  const totalReturns = Math.max(0, futureValue - input.investment);
  const realFutureValue = futureValue / Math.pow(inflationBase, input.timePeriod);
  const taxableGain = Math.max(0, totalReturns - EQUITY_MF_TAX.ltcgExemption);
  const estimatedTax = input.applyTax ? (taxableGain * EQUITY_MF_TAX.ltcgRate) / 100 : 0;

  return {
    principal: roundTo(input.investment, 2),
    futureValue: roundTo(futureValue, 2),
    totalReturns: roundTo(totalReturns, 2),
    realFutureValue: roundTo(realFutureValue, 2),
    estimatedTax: roundTo(estimatedTax, 2),
    postTaxFutureValue: roundTo(futureValue - estimatedTax, 2),
    effectiveAnnualRate: roundTo(effectiveAnnualRate, 2),
    absoluteReturnPercent:
      input.investment > 0 ? roundTo((totalReturns / input.investment) * 100, 2) : 0,
    wealthMultiplier: input.investment > 0 ? roundTo(futureValue / input.investment, 2) : 0,
    equivalentMonthlySip: roundTo(equivalentMonthlySip, 2),
    equivalentSipFutureValue: sipComparison.futureValue,
    yearlySchedule,
  };
}
