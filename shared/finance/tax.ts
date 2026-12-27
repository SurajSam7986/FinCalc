import { z } from "zod";
import {
  NEW_TAX_REGIME_FY2627,
  OLD_TAX_REGIME_FY2627,
  SURCHARGE_TIERS,
} from "../constants/taxRates";
import { roundTo } from "./format";

export const taxInputSchema = z.object({
  annualSalary: z.number().min(0).max(500_000_000),
  otherIncome: z.number().min(0).max(500_000_000).default(0),
  interestIncome: z.number().min(0).max(50_000_000).default(0),
  isSalaried: z.boolean().default(true),
  ageGroup: z.enum(["below60", "senior60to79", "superSenior80Plus"]).default("below60"),
  // Old regime deductions/exemptions
  deduction80C: z.number().min(0).max(150_000).default(150_000),
  deduction80D: z.number().min(0).max(100_000).default(25_000),
  deduction80CCD1B: z.number().min(0).max(50_000).default(0),
  homeLoanInterest24b: z.number().min(0).max(200_000).default(0),
  hraExemption: z.number().min(0).max(50_000_000).default(0),
  otherDeductions: z.number().min(0).max(50_000_000).default(0),
});

export type TaxInput = z.infer<typeof taxInputSchema>;

export interface TaxSlabBreakdown {
  label: string;
  rate: number;
  taxableAmount: number;
  tax: number;
}

export interface RegimeTaxResult {
  grossIncome: number;
  totalDeductions: number;
  taxableIncome: number;
  slabTax: number;
  rebate: number;
  marginalRelief: number;
  taxAfterRebate: number;
  surcharge: number;
  cess: number;
  totalTax: number;
  effectiveRate: number;
  monthlyTakeHome: number;
  slabBreakdown: TaxSlabBreakdown[];
}

export interface TaxComparisonResult {
  newRegime: RegimeTaxResult;
  oldRegime: RegimeTaxResult;
  recommended: "new" | "old" | "tie";
  savings: number;
}

export const TAX_DEFAULTS: TaxInput = {
  annualSalary: 1_500_000,
  otherIncome: 0,
  interestIncome: 25_000,
  isSalaried: true,
  ageGroup: "below60",
  deduction80C: 150_000,
  deduction80D: 25_000,
  deduction80CCD1B: 50_000,
  homeLoanInterest24b: 0,
  hraExemption: 0,
  otherDeductions: 0,
};

function formatSlabLabel(min: number, max: number | null): string {
  const fmt = (n: number) => (n === 0 ? "₹0" : `₹${(n / 100_000).toFixed(n % 100_000 === 0 ? 0 : 1)}L`);
  return max === null ? `Above ${fmt(min)}` : `${fmt(min)} – ${fmt(max)}`;
}

function computeSlabTax(
  taxableIncome: number,
  slabs: ReadonlyArray<{ min: number; max: number | null; rate: number }>,
): { slabTax: number; breakdown: TaxSlabBreakdown[] } {
  let slabTax = 0;
  const breakdown: TaxSlabBreakdown[] = [];

  for (const slab of slabs) {
    if (taxableIncome <= slab.min) {
      breakdown.push({
        label: formatSlabLabel(slab.min, slab.max),
        rate: slab.rate,
        taxableAmount: 0,
        tax: 0,
      });
      continue;
    }
    const upper = slab.max === null ? taxableIncome : Math.min(taxableIncome, slab.max);
    const amount = Math.max(0, upper - slab.min);
    const tax = (amount * slab.rate) / 100;
    slabTax += tax;
    breakdown.push({
      label: formatSlabLabel(slab.min, slab.max),
      rate: slab.rate,
      taxableAmount: roundTo(amount, 2),
      tax: roundTo(tax, 2),
    });
  }

  return { slabTax, breakdown };
}

function computeSurchargeWithMarginalRelief(
  taxableIncome: number,
  baseTax: number,
  tiers: ReadonlyArray<{ threshold: number; rate: number }>,
  slabs: ReadonlyArray<{ min: number; max: number | null; rate: number }>,
): number {
  let activeTier: { threshold: number; rate: number } | null = null;
  for (const tier of tiers) {
    if (taxableIncome > tier.threshold) {
      activeTier = tier;
    }
  }
  if (!activeTier || baseTax <= 0) return 0;

  const rawTotal = baseTax * (1 + activeTier.rate / 100);
  const taxAtThreshold = computeSlabTax(activeTier.threshold, slabs).slabTax;
  // Determine surcharge rate applicable at threshold
  let prevRate = 0;
  for (const tier of tiers) {
    if (activeTier.threshold > tier.threshold) prevRate = tier.rate;
  }
  const totalAtThreshold = taxAtThreshold * (1 + prevRate / 100);
  const maxAllowedTotal = totalAtThreshold + (taxableIncome - activeTier.threshold);

  const finalTotal = Math.min(rawTotal, maxAllowedTotal);
  return Math.max(0, finalTotal - baseTax);
}

export function calculateIncomeTaxComparison(rawInput: Partial<TaxInput>): TaxComparisonResult {
  const input = taxInputSchema.parse({ ...TAX_DEFAULTS, ...rawInput });
  const grossIncome = input.annualSalary + input.otherIncome + input.interestIncome;

  // --- NEW TAX REGIME (FY 2026-27 Default) ---
  const newStdDed = input.isSalaried ? NEW_TAX_REGIME_FY2627.standardDeduction : 0;
  const newTaxable = Math.max(0, grossIncome - newStdDed);
  const { slabTax: newSlabTax, breakdown: newBreakdown } = computeSlabTax(
    newTaxable,
    NEW_TAX_REGIME_FY2627.slabs,
  );

  let newRebate = 0;
  let newMarginalRelief = 0;
  if (newTaxable <= NEW_TAX_REGIME_FY2627.rebateIncomeLimit) {
    newRebate = Math.min(newSlabTax, NEW_TAX_REGIME_FY2627.maxRebate);
  } else {
    // Sec 157 / 87A marginal relief: tax cannot exceed income over ₹12L
    const excessIncome = newTaxable - NEW_TAX_REGIME_FY2627.rebateIncomeLimit;
    if (newSlabTax > excessIncome) {
      newMarginalRelief = newSlabTax - excessIncome;
    }
  }

  const newTaxAfterRebate = Math.max(0, newSlabTax - newRebate - newMarginalRelief);
  const newSurcharge = computeSurchargeWithMarginalRelief(
    newTaxable,
    newTaxAfterRebate,
    SURCHARGE_TIERS.newRegime,
    NEW_TAX_REGIME_FY2627.slabs,
  );
  const newCess = ((newTaxAfterRebate + newSurcharge) * NEW_TAX_REGIME_FY2627.cessRate) / 100;
  const newTotalTax = newTaxAfterRebate + newSurcharge + newCess;

  const newRegime: RegimeTaxResult = {
    grossIncome: roundTo(grossIncome, 2),
    totalDeductions: roundTo(newStdDed, 2),
    taxableIncome: roundTo(newTaxable, 2),
    slabTax: roundTo(newSlabTax, 2),
    rebate: roundTo(newRebate, 2),
    marginalRelief: roundTo(newMarginalRelief, 2),
    taxAfterRebate: roundTo(newTaxAfterRebate, 2),
    surcharge: roundTo(newSurcharge, 2),
    cess: roundTo(newCess, 2),
    totalTax: roundTo(newTotalTax, 0),
    effectiveRate: grossIncome > 0 ? roundTo((newTotalTax / grossIncome) * 100, 2) : 0,
    monthlyTakeHome: roundTo(Math.max(0, (grossIncome - newTotalTax) / 12), 0),
    slabBreakdown: newBreakdown,
  };

  // --- OLD TAX REGIME (Optional) ---
  const oldStdDed = input.isSalaried ? OLD_TAX_REGIME_FY2627.standardDeduction : 0;
  const interestDedLimit =
    input.ageGroup === "below60"
      ? OLD_TAX_REGIME_FY2627.limits.sec80TTA
      : OLD_TAX_REGIME_FY2627.limits.sec80TTB;
  const interestDeduction = Math.min(input.interestIncome, interestDedLimit);

  const oldTotalDeductions =
    oldStdDed +
    Math.min(input.deduction80C, OLD_TAX_REGIME_FY2627.limits.sec80C) +
    Math.min(input.deduction80D, OLD_TAX_REGIME_FY2627.limits.sec80D) +
    Math.min(input.deduction80CCD1B, OLD_TAX_REGIME_FY2627.limits.sec80CCD1B) +
    Math.min(input.homeLoanInterest24b, OLD_TAX_REGIME_FY2627.limits.sec24b) +
    input.hraExemption +
    input.otherDeductions +
    interestDeduction;

  const oldSlabs = OLD_TAX_REGIME_FY2627.slabsByAge[input.ageGroup];
  const oldTaxable = Math.max(0, grossIncome - oldTotalDeductions);
  const { slabTax: oldSlabTax, breakdown: oldBreakdown } = computeSlabTax(oldTaxable, oldSlabs);

  const oldRebate =
    oldTaxable <= OLD_TAX_REGIME_FY2627.rebateIncomeLimit
      ? Math.min(oldSlabTax, OLD_TAX_REGIME_FY2627.maxRebate)
      : 0;
  const oldTaxAfterRebate = Math.max(0, oldSlabTax - oldRebate);
  const oldSurcharge = computeSurchargeWithMarginalRelief(
    oldTaxable,
    oldTaxAfterRebate,
    SURCHARGE_TIERS.oldRegime,
    oldSlabs,
  );
  const oldCess = ((oldTaxAfterRebate + oldSurcharge) * OLD_TAX_REGIME_FY2627.cessRate) / 100;
  const oldTotalTax = oldTaxAfterRebate + oldSurcharge + oldCess;

  const oldRegime: RegimeTaxResult = {
    grossIncome: roundTo(grossIncome, 2),
    totalDeductions: roundTo(oldTotalDeductions, 2),
    taxableIncome: roundTo(oldTaxable, 2),
    slabTax: roundTo(oldSlabTax, 2),
    rebate: roundTo(oldRebate, 2),
    marginalRelief: 0,
    taxAfterRebate: roundTo(oldTaxAfterRebate, 2),
    surcharge: roundTo(oldSurcharge, 2),
    cess: roundTo(oldCess, 2),
    totalTax: roundTo(oldTotalTax, 0),
    effectiveRate: grossIncome > 0 ? roundTo((oldTotalTax / grossIncome) * 100, 2) : 0,
    monthlyTakeHome: roundTo(Math.max(0, (grossIncome - oldTotalTax) / 12), 0),
    slabBreakdown: oldBreakdown,
  };

  const diff = oldRegime.totalTax - newRegime.totalTax;
  const recommended: "new" | "old" | "tie" =
    Math.abs(diff) < 1 ? "tie" : diff > 0 ? "new" : "old";

  return {
    newRegime,
    oldRegime,
    recommended,
    savings: Math.round(Math.abs(diff)),
  };
}
