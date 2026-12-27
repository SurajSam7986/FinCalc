var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/app.ts
import express from "express";
import helmet from "helmet";
import { rateLimit as rateLimit2 } from "express-rate-limit";

// server/auth.ts
import { randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import memorystore from "memorystore";

// server/db.ts
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  authCredentialsSchema: () => authCredentialsSchema,
  bulkImportCalculationsSchema: () => bulkImportCalculationsSchema,
  insertUserSchema: () => insertUserSchema,
  savedCalculationInputSchema: () => savedCalculationInputSchema,
  savedCalculations: () => savedCalculations,
  updateSavedCalculationSchema: () => updateSavedCalculationSchema,
  users: () => users
});
import { sql } from "drizzle-orm";
import { jsonb, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z as z14 } from "zod";

// shared/finance/format.ts
function safeNumber(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}
function roundTo(value, decimals = 2) {
  const safe = safeNumber(value, 0);
  const factor = Math.pow(10, decimals);
  return Math.round((safe + Number.EPSILON) * factor) / factor;
}

// shared/finance/emi.ts
import { z } from "zod";
var emiInputSchema = z.object({
  loanAmount: z.number().min(0).max(1e9),
  interestRate: z.number().min(0).max(50),
  tenure: z.number().min(1).max(600),
  tenureUnit: z.enum(["years", "months"]).default("years"),
  extraMonthlyPayment: z.number().min(0).max(1e8).default(0),
  annualPrepayment: z.number().min(0).max(1e8).default(0),
  oneTimePrepayment: z.number().min(0).max(1e9).default(0),
  oneTimePrepaymentMonth: z.number().int().min(1).max(600).default(12),
  processingFeePercent: z.number().min(0).max(10).default(0)
});
var EMI_DEFAULTS = {
  loanAmount: 25e5,
  interestRate: 8.5,
  tenure: 20,
  tenureUnit: "years",
  extraMonthlyPayment: 0,
  annualPrepayment: 0,
  oneTimePrepayment: 0,
  oneTimePrepaymentMonth: 12,
  processingFeePercent: 0
};
function computeBaseEmi(principal, monthlyRate, months) {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate === 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return principal * monthlyRate * factor / (factor - 1);
}
function solveEffectiveApr(netDisbursed, monthlyCashflows, nominalAnnualRate) {
  if (netDisbursed <= 0 || monthlyCashflows.length === 0) return nominalAnnualRate;
  const totalOutflow = monthlyCashflows.reduce((sum, cf) => sum + cf, 0);
  if (totalOutflow <= netDisbursed) return 0;
  let low = 0;
  let high = Math.max(0.05, nominalAnnualRate / 100 * 2 + 0.1);
  const npv = (monthlyR) => monthlyCashflows.reduce(
    (sum, cf, idx) => sum + cf / Math.pow(1 + monthlyR, idx + 1),
    -netDisbursed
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
  return roundTo((low + high) / 2 * 100, 2);
}
function calculateEMI(rawInput) {
  const input = emiInputSchema.parse({ ...EMI_DEFAULTS, ...rawInput });
  const principal = Math.max(0, input.loanAmount);
  const totalMonthsOriginal = Math.max(
    1,
    Math.min(600, Math.round(input.tenureUnit === "years" ? input.tenure * 12 : input.tenure))
  );
  const monthlyRate = input.interestRate / 12 / 100;
  const processingFee = principal * input.processingFeePercent / 100;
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
      yearlySchedule: []
    };
  }
  const baseEmi = computeBaseEmi(principal, monthlyRate, totalMonthsOriginal);
  const totalInterestWithoutPrepayment = Math.max(0, baseEmi * totalMonthsOriginal - principal);
  const monthlySchedule = [];
  const monthlyCashflows = [];
  let balance = principal;
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  let totalPrepayments = 0;
  for (let month = 1; month <= totalMonthsOriginal && balance > 5e-3; month++) {
    const openingBalance = balance;
    const interest = openingBalance * monthlyRate;
    let principalPart = baseEmi - interest;
    if (principalPart >= openingBalance - 0.01 || month === totalMonthsOriginal) {
      principalPart = openingBalance;
    }
    balance = Math.max(0, openingBalance - principalPart);
    const emiPaid = principalPart + interest;
    let prepayment = 0;
    if (balance > 5e-3) {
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
      cumulativePrincipal: roundTo(cumulativePrincipal, 2)
    });
  }
  const yearlyMap = /* @__PURE__ */ new Map();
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
        totalPaid: row.emi + row.prepayment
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
  const effectiveApr = processingFee > 0 ? solveEffectiveApr(netDisbursed, monthlyCashflows, input.interestRate) : roundTo(input.interestRate, 2);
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
    yearlySchedule: Array.from(yearlyMap.values())
  };
}

// shared/finance/sip.ts
import { z as z2 } from "zod";

// shared/constants/taxRates.ts
var TAX_YEAR_LABEL = "FY 2026-27";
var EQUITY_MF_TAX = {
  /** Short-term capital gains tax rate (<= 12 months holding) - Sec 196 */
  stcgRate: 20,
  /** Long-term capital gains tax rate (> 12 months holding) - Sec 198 */
  ltcgRate: 12.5,
  /** Annual LTCG exemption threshold in INR */
  ltcgExemption: 125e3
};
var DEPOSIT_TDS = {
  /** Standard TDS rate with PAN under Sec 393 (formerly 194A) */
  rateWithPan: 10,
  /** Higher TDS rate without PAN */
  rateWithoutPan: 20,
  /** Annual bank/post-office interest TDS threshold (general citizens) */
  thresholdGeneral: 5e4,
  /** Annual bank/post-office interest TDS threshold (senior citizens 60+) */
  thresholdSenior: 1e5,
  /** Unified self-declaration replacing Forms 15G/15H from April 1, 2026 */
  nilDeclarationForm: "Form 121",
  /** Typical senior citizen FD/RD rate uplift percentage points */
  seniorCitizenRateBonus: 0.5
};
var NEW_TAX_REGIME_FY2627 = {
  standardDeduction: 75e3,
  rebateIncomeLimit: 12e5,
  maxRebate: 6e4,
  cessRate: 4,
  slabs: [
    { min: 0, max: 4e5, rate: 0 },
    { min: 4e5, max: 8e5, rate: 5 },
    { min: 8e5, max: 12e5, rate: 10 },
    { min: 12e5, max: 16e5, rate: 15 },
    { min: 16e5, max: 2e6, rate: 20 },
    { min: 2e6, max: 24e5, rate: 25 },
    { min: 24e5, max: null, rate: 30 }
  ]
};
var TAX_SLAB_OPTIONS = [
  { label: "0% (Income \u2264 \u20B912L New Regime)", value: 0 },
  { label: "5% (+ 4% cess \u2248 5.2%)", value: 5.2 },
  { label: "10% (+ 4% cess \u2248 10.4%)", value: 10.4 },
  { label: "15% (+ 4% cess \u2248 15.6%)", value: 15.6 },
  { label: "20% (+ 4% cess \u2248 20.8%)", value: 20.8 },
  { label: "25% (+ 4% cess \u2248 26.0%)", value: 26 },
  { label: "30% (+ 4% cess \u2248 31.2%)", value: 31.2 }
];
var SMALL_SAVINGS_RATES_Q3_FY2627 = {
  quarter: "Oct\u2013Dec 2026 (Q3 FY 2026-27)",
  ppf: 7.1,
  ssy: 8.2,
  nsc: 7.7,
  scss: 8.2,
  postOfficeSavings: 4,
  /** Latest officially declared EPF rate (FY 2025-26, circular dated 1 July 2026; FY 2026-27 pending) */
  epf: 8.25,
  epfNote: "Latest approved (FY 2025-26); FY 2026-27 pending EPFO notification"
};
var OLD_TAX_REGIME_FY2627 = {
  standardDeduction: 5e4,
  rebateIncomeLimit: 5e5,
  maxRebate: 12500,
  cessRate: 4,
  limits: {
    sec80C: 15e4,
    sec80CCD1B: 5e4,
    sec80D: 1e5,
    sec24b: 2e5,
    sec80TTA: 1e4,
    sec80TTB: 5e4
  },
  slabsByAge: {
    below60: [
      { min: 0, max: 25e4, rate: 0 },
      { min: 25e4, max: 5e5, rate: 5 },
      { min: 5e5, max: 1e6, rate: 20 },
      { min: 1e6, max: null, rate: 30 }
    ],
    senior60to79: [
      { min: 0, max: 3e5, rate: 0 },
      { min: 3e5, max: 5e5, rate: 5 },
      { min: 5e5, max: 1e6, rate: 20 },
      { min: 1e6, max: null, rate: 30 }
    ],
    superSenior80Plus: [
      { min: 0, max: 5e5, rate: 0 },
      { min: 5e5, max: 1e6, rate: 20 },
      { min: 1e6, max: null, rate: 30 }
    ]
  }
};
var SURCHARGE_TIERS = {
  newRegime: [
    { threshold: 5e6, rate: 10 },
    { threshold: 1e7, rate: 15 },
    { threshold: 2e7, rate: 25 }
  ],
  oldRegime: [
    { threshold: 5e6, rate: 10 },
    { threshold: 1e7, rate: 15 },
    { threshold: 2e7, rate: 25 },
    { threshold: 5e7, rate: 37 }
  ]
};

// shared/finance/sip.ts
var sipInputSchema = z2.object({
  monthlyInvestment: z2.number().min(0).max(1e8),
  returnRate: z2.number().min(0).max(50),
  timePeriod: z2.number().int().min(1).max(60),
  stepUpPercent: z2.number().min(0).max(50).default(0),
  inflationRate: z2.number().min(0).max(20).default(6),
  applyTax: z2.boolean().default(false)
});
var SIP_DEFAULTS = {
  monthlyInvestment: 1e4,
  returnRate: 12,
  timePeriod: 10,
  stepUpPercent: 0,
  inflationRate: 6,
  applyTax: false
};
function calculateSIP(rawInput) {
  const input = sipInputSchema.parse({ ...SIP_DEFAULTS, ...rawInput });
  const monthlyRate = input.returnRate / 12 / 100;
  const inflationFactorBase = 1 + input.inflationRate / 100;
  let balance = 0;
  let totalInvested = 0;
  const yearlySchedule = [];
  for (let year = 1; year <= input.timePeriod; year++) {
    const monthlySip = input.monthlyInvestment * Math.pow(1 + input.stepUpPercent / 100, year - 1);
    for (let month = 1; month <= 12; month++) {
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
      realValue: roundTo(realValue, 2)
    });
  }
  const estimatedReturns = Math.max(0, balance - totalInvested);
  const realFutureValue = balance / Math.pow(inflationFactorBase, input.timePeriod);
  const taxableGain = Math.max(0, estimatedReturns - EQUITY_MF_TAX.ltcgExemption);
  const estimatedTax = input.applyTax ? taxableGain * EQUITY_MF_TAX.ltcgRate / 100 : 0;
  const postTaxFutureValue = balance - estimatedTax;
  return {
    totalInvestment: roundTo(totalInvested, 2),
    estimatedReturns: roundTo(estimatedReturns, 2),
    futureValue: roundTo(balance, 2),
    realFutureValue: roundTo(realFutureValue, 2),
    estimatedTax: roundTo(estimatedTax, 2),
    postTaxFutureValue: roundTo(postTaxFutureValue, 2),
    absoluteReturnPercent: totalInvested > 0 ? roundTo(estimatedReturns / totalInvested * 100, 2) : 0,
    wealthMultiplier: totalInvested > 0 ? roundTo(balance / totalInvested, 2) : 0,
    yearlySchedule
  };
}

// shared/finance/lumpsum.ts
import { z as z3 } from "zod";
var lumpsumInputSchema = z3.object({
  investment: z3.number().min(0).max(1e9),
  returnRate: z3.number().min(0).max(50),
  timePeriod: z3.number().int().min(1).max(60),
  compoundingFrequency: z3.enum(["1", "2", "4", "12"]).default("1"),
  inflationRate: z3.number().min(0).max(20).default(6),
  applyTax: z3.boolean().default(false)
});
var LUMPSUM_DEFAULTS = {
  investment: 1e5,
  returnRate: 12,
  timePeriod: 10,
  compoundingFrequency: "1",
  inflationRate: 6,
  applyTax: false
};
function calculateLumpsum(rawInput) {
  const input = lumpsumInputSchema.parse({ ...LUMPSUM_DEFAULTS, ...rawInput });
  const n = Number(input.compoundingFrequency);
  const r = input.returnRate / 100;
  const inflationBase = 1 + input.inflationRate / 100;
  const equivalentMonthlySip = input.investment / (input.timePeriod * 12);
  const effectiveAnnualRate = (Math.pow(1 + r / n, n) - 1) * 100;
  const sipComparison = calculateSIP({
    monthlyInvestment: equivalentMonthlySip,
    returnRate: effectiveAnnualRate,
    timePeriod: input.timePeriod,
    inflationRate: input.inflationRate,
    applyTax: false
  });
  const yearlySchedule = [];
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
      equivalentSipTotal: sipComparison.yearlySchedule[year - 1]?.total ?? 0
    });
  }
  const futureValue = input.investment * Math.pow(1 + r / n, n * input.timePeriod);
  const totalReturns = Math.max(0, futureValue - input.investment);
  const realFutureValue = futureValue / Math.pow(inflationBase, input.timePeriod);
  const taxableGain = Math.max(0, totalReturns - EQUITY_MF_TAX.ltcgExemption);
  const estimatedTax = input.applyTax ? taxableGain * EQUITY_MF_TAX.ltcgRate / 100 : 0;
  return {
    principal: roundTo(input.investment, 2),
    futureValue: roundTo(futureValue, 2),
    totalReturns: roundTo(totalReturns, 2),
    realFutureValue: roundTo(realFutureValue, 2),
    estimatedTax: roundTo(estimatedTax, 2),
    postTaxFutureValue: roundTo(futureValue - estimatedTax, 2),
    effectiveAnnualRate: roundTo(effectiveAnnualRate, 2),
    absoluteReturnPercent: input.investment > 0 ? roundTo(totalReturns / input.investment * 100, 2) : 0,
    wealthMultiplier: input.investment > 0 ? roundTo(futureValue / input.investment, 2) : 0,
    equivalentMonthlySip: roundTo(equivalentMonthlySip, 2),
    equivalentSipFutureValue: sipComparison.futureValue,
    yearlySchedule
  };
}

// shared/finance/fd.ts
import { z as z4 } from "zod";
var fdInputSchema = z4.object({
  depositAmount: z4.number().min(0).max(1e9),
  interestRate: z4.number().min(0).max(25),
  tenureMonths: z4.number().int().min(1).max(240),
  compoundingFrequency: z4.enum(["monthly", "quarterly", "half-yearly", "yearly"]).default("quarterly"),
  payoutMode: z4.enum(["cumulative", "monthly", "quarterly"]).default("cumulative"),
  isSeniorCitizen: z4.boolean().default(false),
  taxSlabRate: z4.number().min(0).max(45).default(0)
});
var FD_DEFAULTS = {
  depositAmount: 1e5,
  interestRate: 7,
  tenureMonths: 12,
  compoundingFrequency: "quarterly",
  payoutMode: "cumulative",
  isSeniorCitizen: false,
  taxSlabRate: 0
};
var COMPOUNDING_MAP = {
  monthly: 12,
  quarterly: 4,
  "half-yearly": 2,
  yearly: 1
};
function calculateFD(rawInput) {
  const input = fdInputSchema.parse({ ...FD_DEFAULTS, ...rawInput });
  const principal = input.depositAmount;
  const effectiveNominalRate = input.interestRate + (input.isSeniorCitizen ? DEPOSIT_TDS.seniorCitizenRateBonus : 0);
  const r = effectiveNominalRate / 100;
  const totalYears = input.tenureMonths / 12;
  const n = COMPOUNDING_MAP[input.compoundingFrequency];
  let maturityAmount = principal;
  let interestEarned = 0;
  let periodicPayout = 0;
  let effectiveAnnualYield = effectiveNominalRate;
  const yearlySchedule = [];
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
        estimatedTax: roundTo(yrInterest * input.taxSlabRate / 100, 2),
        closingBalance: roundTo(nextBalance, 2)
      });
      runningBalance = nextBalance;
    }
  } else {
    const payoutsPerYear = input.payoutMode === "monthly" ? 12 : 4;
    periodicPayout = principal * r / payoutsPerYear;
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
        estimatedTax: roundTo(yrInterest * input.taxSlabRate / 100, 2),
        closingBalance: roundTo(principal, 2)
      });
    }
  }
  const year1Interest = yearlySchedule[0]?.interestEarned ?? 0;
  const tdsThreshold = input.isSeniorCitizen ? DEPOSIT_TDS.thresholdSenior : DEPOSIT_TDS.thresholdGeneral;
  const isTdsApplicable = year1Interest > tdsThreshold;
  const estimatedTdsAnnual = isTdsApplicable ? year1Interest * DEPOSIT_TDS.rateWithPan / 100 : 0;
  const estimatedTax = interestEarned * input.taxSlabRate / 100;
  const postTaxInterest = Math.max(0, interestEarned - estimatedTax);
  const postTaxMaturity = input.payoutMode === "cumulative" ? principal + postTaxInterest : principal;
  const postTaxYieldPercent = effectiveAnnualYield * (1 - input.taxSlabRate / 100);
  const roiPercent = principal > 0 ? interestEarned / principal * 100 : 0;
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
    yearlySchedule
  };
}

// shared/finance/rd.ts
import { z as z5 } from "zod";
var rdInputSchema = z5.object({
  monthlyDeposit: z5.number().min(0).max(1e7),
  interestRate: z5.number().min(0).max(25),
  tenureMonths: z5.number().int().min(1).max(240),
  isSeniorCitizen: z5.boolean().default(false),
  taxSlabRate: z5.number().min(0).max(45).default(0)
});
var RD_DEFAULTS = {
  monthlyDeposit: 5e3,
  interestRate: 7,
  tenureMonths: 12,
  isSeniorCitizen: false,
  taxSlabRate: 0
};
function rdBalanceAtMonth(monthlyDeposit, annualRateDecimal, months) {
  if (monthlyDeposit <= 0 || months <= 0) return 0;
  if (annualRateDecimal === 0) return monthlyDeposit * months;
  let total = 0;
  const quarterlyFactor = 1 + annualRateDecimal / 4;
  for (let k = 1; k <= months; k++) {
    const monthsRemaining = months - k + 1;
    const quarters = monthsRemaining / 3;
    total += monthlyDeposit * Math.pow(quarterlyFactor, quarters);
  }
  return total;
}
function calculateRD(rawInput) {
  const input = rdInputSchema.parse({ ...RD_DEFAULTS, ...rawInput });
  const effectiveNominalRate = input.interestRate + (input.isSeniorCitizen ? DEPOSIT_TDS.seniorCitizenRateBonus : 0);
  const r = effectiveNominalRate / 100;
  const P = input.monthlyDeposit;
  const n = input.tenureMonths;
  const maturityAmount = rdBalanceAtMonth(P, r, n);
  const totalDeposit = P * n;
  const interestEarned = Math.max(0, maturityAmount - totalDeposit);
  const yearlySchedule = [];
  const totalYears = Math.ceil(n / 12);
  for (let yr = 1; yr <= totalYears; yr++) {
    const m = Math.min(yr * 12, n);
    const val = rdBalanceAtMonth(P, r, m);
    const dep = P * m;
    yearlySchedule.push({
      year: yr,
      cumulativeDeposit: roundTo(dep, 2),
      cumulativeInterest: roundTo(Math.max(0, val - dep), 2),
      totalValue: roundTo(val, 2)
    });
  }
  const year1Interest = yearlySchedule[0]?.cumulativeInterest ?? 0;
  const tdsThreshold = input.isSeniorCitizen ? DEPOSIT_TDS.thresholdSenior : DEPOSIT_TDS.thresholdGeneral;
  const isTdsApplicable = year1Interest > tdsThreshold;
  const estimatedTax = interestEarned * input.taxSlabRate / 100;
  const postTaxInterest = Math.max(0, interestEarned - estimatedTax);
  const postTaxMaturity = totalDeposit + postTaxInterest;
  const roiPercent = totalDeposit > 0 ? interestEarned / totalDeposit * 100 : 0;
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
    yearlySchedule
  };
}

// shared/finance/retirement.ts
import { z as z6 } from "zod";
var retirementInputSchema = z6.object({
  currentAge: z6.number().int().min(18).max(85),
  retirementAge: z6.number().int().min(20).max(90),
  lifeExpectancy: z6.number().int().min(40).max(110),
  monthlyExpensesToday: z6.number().min(0).max(5e7),
  existingCorpus: z6.number().min(0).max(1e9).default(0),
  inflationRate: z6.number().min(0).max(20),
  preRetirementReturn: z6.number().min(0).max(30),
  postRetirementReturn: z6.number().min(0).max(25)
});
var RETIREMENT_DEFAULTS = {
  currentAge: 30,
  retirementAge: 60,
  lifeExpectancy: 85,
  monthlyExpensesToday: 5e4,
  existingCorpus: 5e5,
  inflationRate: 6,
  preRetirementReturn: 12,
  postRetirementReturn: 8
};
function calculateRetirement(rawInput) {
  const merged = { ...RETIREMENT_DEFAULTS, ...rawInput };
  const input = retirementInputSchema.parse(merged);
  const currentAge = input.currentAge;
  const retirementAge = Math.max(currentAge, input.retirementAge);
  const lifeExpectancy = Math.max(retirementAge + 1, input.lifeExpectancy);
  const yearsToRetirement = Math.max(0, retirementAge - currentAge);
  const yearsInRetirement = Math.max(1, lifeExpectancy - retirementAge);
  const inflation = input.inflationRate / 100;
  const rPre = input.preRetirementReturn / 100;
  const rPost = input.postRetirementReturn / 100;
  const futureMonthlyExpenses = input.monthlyExpensesToday * Math.pow(1 + inflation, yearsToRetirement);
  const futureAnnualExpenses = futureMonthlyExpenses * 12;
  const realPostReturn = (1 + rPost) / (1 + inflation) - 1;
  let corpusNeeded = 0;
  if (futureAnnualExpenses > 0) {
    if (Math.abs(realPostReturn) < 1e-9) {
      corpusNeeded = futureAnnualExpenses * yearsInRetirement;
    } else {
      corpusNeeded = futureAnnualExpenses * ((1 - Math.pow(1 + realPostReturn, -yearsInRetirement)) / realPostReturn) * (1 + realPostReturn);
    }
  }
  const rPreMonthly = rPre / 12;
  const accumulationMonths = yearsToRetirement * 12;
  const existingCorpusAtRetirement = input.existingCorpus * Math.pow(1 + rPreMonthly, accumulationMonths);
  const corpusShortfall = Math.max(0, corpusNeeded - existingCorpusAtRetirement);
  const isGoalAlreadyFunded = existingCorpusAtRetirement >= corpusNeeded;
  let monthlySavingsRequired = 0;
  if (yearsToRetirement > 0 && corpusShortfall > 0) {
    if (rPreMonthly === 0) {
      monthlySavingsRequired = corpusShortfall / accumulationMonths;
    } else {
      const fvFactor = (Math.pow(1 + rPreMonthly, accumulationMonths) - 1) / rPreMonthly * (1 + rPreMonthly);
      monthlySavingsRequired = corpusShortfall / fvFactor;
    }
  }
  const projection = [];
  let runningCorpus = input.existingCorpus;
  projection.push({
    age: currentAge,
    phase: "accumulation",
    annualExpense: roundTo(input.monthlyExpensesToday * 12, 2),
    annualContribution: 0,
    corpusNominal: roundTo(runningCorpus, 2),
    corpusReal: roundTo(runningCorpus, 2)
  });
  for (let age = currentAge + 1; age <= retirementAge; age++) {
    const yearsElapsed = age - currentAge;
    for (let m = 0; m < 12; m++) {
      runningCorpus = (runningCorpus + monthlySavingsRequired) * (1 + rPreMonthly);
    }
    const nominal = runningCorpus;
    const real = nominal / Math.pow(1 + inflation, yearsElapsed);
    projection.push({
      age,
      phase: "accumulation",
      annualExpense: roundTo(input.monthlyExpensesToday * 12 * Math.pow(1 + inflation, yearsElapsed), 2),
      annualContribution: roundTo(monthlySavingsRequired * 12, 2),
      corpusNominal: roundTo(nominal, 2),
      corpusReal: roundTo(real, 2)
    });
  }
  let drawdownCorpus = isGoalAlreadyFunded ? runningCorpus : corpusNeeded;
  for (let yr = 1; yr <= yearsInRetirement; yr++) {
    const age = retirementAge + yr;
    const yearsElapsed = age - currentAge;
    const withdrawalThisYear = futureAnnualExpenses * Math.pow(1 + inflation, yr - 1);
    drawdownCorpus = (drawdownCorpus - withdrawalThisYear) * (1 + rPost);
    if (yr === yearsInRetirement && !isGoalAlreadyFunded && Math.abs(drawdownCorpus) < 100) {
      drawdownCorpus = 0;
    }
    drawdownCorpus = Math.max(0, drawdownCorpus);
    const real = drawdownCorpus / Math.pow(1 + inflation, yearsElapsed);
    projection.push({
      age,
      phase: "retirement",
      annualExpense: roundTo(withdrawalThisYear, 2),
      annualContribution: 0,
      corpusNominal: roundTo(drawdownCorpus, 2),
      corpusReal: roundTo(real, 2)
    });
  }
  return {
    yearsToRetirement,
    yearsInRetirement,
    futureMonthlyExpenses: roundTo(futureMonthlyExpenses, 2),
    corpusNeeded: roundTo(corpusNeeded, 2),
    existingCorpusAtRetirement: roundTo(existingCorpusAtRetirement, 2),
    corpusShortfall: roundTo(corpusShortfall, 2),
    isGoalAlreadyFunded,
    monthlySavingsRequired: roundTo(monthlySavingsRequired, 2),
    realPostRetirementReturn: roundTo(realPostReturn * 100, 2),
    projection
  };
}

// shared/finance/swp.ts
import { z as z7 } from "zod";
var swpInputSchema = z7.object({
  totalInvestment: z7.number().min(0).max(1e9),
  monthlyWithdrawal: z7.number().min(0).max(5e7),
  annualReturnRate: z7.number().min(0).max(40),
  tenureYears: z7.number().int().min(1).max(60),
  withdrawalIncreasePercent: z7.number().min(0).max(20).default(0)
});
var SWP_DEFAULTS = {
  totalInvestment: 5e6,
  monthlyWithdrawal: 35e3,
  annualReturnRate: 8,
  tenureYears: 20,
  withdrawalIncreasePercent: 0
};
function calculateSWP(rawInput) {
  const input = swpInputSchema.parse({ ...SWP_DEFAULTS, ...rawInput });
  const monthlyRate = input.annualReturnRate / 12 / 100;
  const requestedMonths = input.tenureYears * 12;
  let balance = input.totalInvestment;
  let totalWithdrawn = 0;
  let totalReturnsEarned = 0;
  let depletedAtMonth = null;
  const yearlySchedule = [];
  for (let year = 1; year <= input.tenureYears; year++) {
    const monthlyWithdrawal = input.monthlyWithdrawal * Math.pow(1 + input.withdrawalIncreasePercent / 100, year - 1);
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
      cumulativeWithdrawn: roundTo(totalWithdrawn, 2)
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
    yearlySchedule
  };
}

// shared/finance/prepay-vs-sip.ts
import { z as z8 } from "zod";
var prepayVsSipInputSchema = z8.object({
  loanAmount: z8.number().min(0).max(5e8),
  loanInterestRate: z8.number().min(0).max(30),
  tenureYears: z8.number().int().min(1).max(40),
  monthlySurplus: z8.number().min(0).max(1e7),
  sipExpectedReturn: z8.number().min(0).max(35),
  applyTaxDeduction24b: z8.boolean().default(false),
  taxSlabRate: z8.number().min(0).max(45).default(31.2),
  applySipLtcgTax: z8.boolean().default(true)
});
var PREPAY_VS_SIP_DEFAULTS = {
  loanAmount: 5e6,
  loanInterestRate: 8.75,
  tenureYears: 20,
  monthlySurplus: 2e4,
  sipExpectedReturn: 12,
  applyTaxDeduction24b: false,
  taxSlabRate: 31.2,
  applySipLtcgTax: true
};
function computeLtcgTax(invested, value, apply) {
  if (!apply) return 0;
  const gain = Math.max(0, value - invested);
  return Math.max(0, gain - EQUITY_MF_TAX.ltcgExemption) * EQUITY_MF_TAX.ltcgRate / 100;
}
function calculatePrepayVsSip(rawInput) {
  const input = prepayVsSipInputSchema.parse({ ...PREPAY_VS_SIP_DEFAULTS, ...rawInput });
  const baseLoan = calculateEMI({
    loanAmount: input.loanAmount,
    interestRate: input.loanInterestRate,
    tenure: input.tenureYears,
    tenureUnit: "years"
  });
  const prepayLoan = calculateEMI({
    loanAmount: input.loanAmount,
    interestRate: input.loanInterestRate,
    tenure: input.tenureYears,
    tenureUnit: "years",
    extraMonthlyPayment: input.monthlySurplus
  });
  let taxBenefitLost24b = 0;
  if (input.applyTaxDeduction24b && input.taxSlabRate > 0) {
    for (let yr = 1; yr <= input.tenureYears; yr++) {
      const baseInt = baseLoan.yearlySchedule.find((r) => r.year === yr)?.interest ?? 0;
      const prepayInt = prepayLoan.yearlySchedule.find((r) => r.year === yr)?.interest ?? 0;
      const dedBase = Math.min(baseInt, 2e5);
      const dedPrepay = Math.min(prepayInt, 2e5);
      taxBenefitLost24b += (dedBase - dedPrepay) * input.taxSlabRate / 100;
    }
  }
  const monthlySipRate = input.sipExpectedReturn / 12 / 100;
  const totalMonths = input.tenureYears * 12;
  let optionBSipBalance = 0;
  let optionBSipInvested = 0;
  let optionASipBalance = 0;
  let optionASipInvested = 0;
  const yearlyComparison = [];
  for (let month = 1; month <= totalMonths; month++) {
    optionBSipBalance = (optionBSipBalance + input.monthlySurplus) * (1 + monthlySipRate);
    optionBSipInvested += input.monthlySurplus;
    if (month > prepayLoan.actualMonths && input.loanAmount > 0) {
      const redirected = baseLoan.monthlyEmi + input.monthlySurplus;
      optionASipBalance = (optionASipBalance + redirected) * (1 + monthlySipRate);
      optionASipInvested += redirected;
    } else if (optionASipBalance > 0) {
      optionASipBalance *= 1 + monthlySipRate;
    }
    if (month % 12 === 0) {
      const yr = month / 12;
      const baseBal = baseLoan.yearlySchedule.find((r) => r.year === yr)?.closingBalance ?? 0;
      const prepayBal = prepayLoan.yearlySchedule.find((r) => r.year === yr)?.closingBalance ?? 0;
      const optBTax = computeLtcgTax(optionBSipInvested, optionBSipBalance, input.applySipLtcgTax);
      const optATax = computeLtcgTax(optionASipInvested, optionASipBalance, input.applySipLtcgTax);
      const prepayNet = optionASipBalance - optATax - prepayBal;
      const sipNet = optionBSipBalance - optBTax - baseBal;
      yearlyComparison.push({
        year: yr,
        prepayLoanBalance: roundTo(prepayBal, 2),
        baselineLoanBalance: roundTo(baseBal, 2),
        sipValuePreTax: roundTo(optionBSipBalance, 2),
        sipValuePostTax: roundTo(optionBSipBalance - optBTax, 2),
        prepayNetBenefit: roundTo(prepayNet, 2),
        sipNetBenefit: roundTo(sipNet, 2)
      });
    }
  }
  const sipTaxB = computeLtcgTax(optionBSipInvested, optionBSipBalance, input.applySipLtcgTax);
  const sipTaxA = computeLtcgTax(optionASipInvested, optionASipBalance, input.applySipLtcgTax);
  const netOptionBWealth = optionBSipBalance - sipTaxB;
  const netOptionAWealth = optionASipBalance - sipTaxA - taxBenefitLost24b;
  const grossInterestSaved = Math.max(0, baseLoan.totalInterest - prepayLoan.totalInterest);
  const netPrepayBenefit = Math.max(0, grossInterestSaved - taxBenefitLost24b);
  const netWealthAdvantage = netOptionBWealth - netOptionAWealth;
  const winner = Math.abs(netWealthAdvantage) < 1e3 ? "tie" : netWealthAdvantage > 0 ? "sip" : "prepay";
  const effectiveLoanRate = input.applyTaxDeduction24b ? input.loanInterestRate * (1 - input.taxSlabRate / 100) : input.loanInterestRate;
  return {
    baseEmi: baseLoan.monthlyEmi,
    originalMonths: baseLoan.totalMonthsOriginal,
    prepayMonths: prepayLoan.actualMonths,
    monthsSaved: prepayLoan.monthsSaved,
    interestWithoutPrepay: baseLoan.totalInterest,
    interestWithPrepay: prepayLoan.totalInterest,
    grossInterestSaved: roundTo(grossInterestSaved, 2),
    taxBenefitLost24b: roundTo(taxBenefitLost24b, 2),
    netPrepayBenefit: roundTo(netPrepayBenefit, 2),
    effectiveLoanRate: roundTo(effectiveLoanRate, 2),
    totalSurplusDeployed: roundTo(optionBSipInvested, 2),
    sipFinalValuePreTax: roundTo(optionBSipBalance, 2),
    sipEstimatedTax: roundTo(sipTaxB, 2),
    sipNetGainPostTax: roundTo(Math.max(0, optionBSipBalance - sipTaxB - optionBSipInvested), 2),
    netWealthAdvantage: roundTo(Math.abs(netWealthAdvantage), 2),
    winner,
    yearlyComparison
  };
}

// shared/finance/schemes.ts
import { z as z9 } from "zod";
var ppfInputSchema = z9.object({
  annualInvestment: z9.number().min(0).max(15e4),
  tenureYears: z9.number().int().min(15).max(50).default(15),
  interestRate: z9.number().min(0).max(15).default(SMALL_SAVINGS_RATES_Q3_FY2627.ppf),
  depositFrequency: z9.enum(["yearly", "monthly"]).default("yearly")
});
var PPF_DEFAULTS = {
  annualInvestment: 15e4,
  tenureYears: 15,
  interestRate: SMALL_SAVINGS_RATES_Q3_FY2627.ppf,
  depositFrequency: "yearly"
};
function calculatePPF(rawInput) {
  const input = ppfInputSchema.parse({ ...PPF_DEFAULTS, ...rawInput });
  const r = input.interestRate / 100;
  let balance = 0;
  let totalInvested = 0;
  const yearlySchedule = [];
  for (let yr = 1; yr <= input.tenureYears; yr++) {
    let annualInterest = 0;
    if (input.depositFrequency === "yearly") {
      balance += input.annualInvestment;
      totalInvested += input.annualInvestment;
      annualInterest = balance * r;
      balance += annualInterest;
    } else {
      const monthly = input.annualInvestment / 12;
      let running = balance;
      for (let m = 1; m <= 12; m++) {
        running += monthly;
        totalInvested += monthly;
        annualInterest += running * (r / 12);
      }
      balance = running + annualInterest;
    }
    yearlySchedule.push({
      year: yr,
      contribution: roundTo(input.annualInvestment, 2),
      interestEarned: roundTo(annualInterest, 2),
      closingBalance: roundTo(balance, 2),
      cumulativeInvested: roundTo(totalInvested, 2)
    });
  }
  return {
    totalInvested: roundTo(totalInvested, 2),
    totalInterest: roundTo(Math.max(0, balance - totalInvested), 2),
    maturityValue: roundTo(balance, 2),
    yearlySchedule
  };
}
var ssyInputSchema = z9.object({
  annualInvestment: z9.number().min(0).max(15e4),
  girlAge: z9.number().int().min(0).max(10).default(2),
  interestRate: z9.number().min(0).max(15).default(SMALL_SAVINGS_RATES_Q3_FY2627.ssy)
});
var SSY_DEFAULTS = {
  annualInvestment: 15e4,
  girlAge: 2,
  interestRate: SMALL_SAVINGS_RATES_Q3_FY2627.ssy
};
function calculateSSY(rawInput) {
  const input = ssyInputSchema.parse({ ...SSY_DEFAULTS, ...rawInput });
  const r = input.interestRate / 100;
  const depositYears = 15;
  const maturityYears = 21;
  let balance = 0;
  let totalInvested = 0;
  let balanceAtAge18 = 0;
  const yearlySchedule = [];
  for (let yr = 1; yr <= maturityYears; yr++) {
    const contribution = yr <= depositYears ? input.annualInvestment : 0;
    balance += contribution;
    totalInvested += contribution;
    const interest = balance * r;
    balance += interest;
    if (input.girlAge + yr === 18) {
      balanceAtAge18 = balance;
    }
    yearlySchedule.push({
      year: yr,
      contribution: roundTo(contribution, 2),
      interestEarned: roundTo(interest, 2),
      closingBalance: roundTo(balance, 2),
      cumulativeInvested: roundTo(totalInvested, 2)
    });
  }
  return {
    depositYears,
    maturityYears,
    maturityAge: input.girlAge + maturityYears,
    totalInvested: roundTo(totalInvested, 2),
    totalInterest: roundTo(Math.max(0, balance - totalInvested), 2),
    maturityValue: roundTo(balance, 2),
    balanceAtAge18: roundTo(balanceAtAge18 || balance, 2),
    yearlySchedule
  };
}
var epfInputSchema = z9.object({
  monthlyBasicDa: z9.number().min(0).max(1e6),
  currentAge: z9.number().int().min(18).max(59),
  retirementAge: z9.number().int().min(40).max(65).default(58),
  employeeContributionPercent: z9.number().min(0).max(100).default(12),
  employerContributionPercent: z9.number().min(0).max(20).default(3.67),
  annualSalaryIncrement: z9.number().min(0).max(30).default(6),
  existingBalance: z9.number().min(0).max(1e8).default(0),
  interestRate: z9.number().min(0).max(15).default(SMALL_SAVINGS_RATES_Q3_FY2627.epf)
});
var EPF_DEFAULTS = {
  monthlyBasicDa: 5e4,
  currentAge: 28,
  retirementAge: 58,
  employeeContributionPercent: 12,
  employerContributionPercent: 3.67,
  annualSalaryIncrement: 6,
  existingBalance: 2e5,
  interestRate: SMALL_SAVINGS_RATES_Q3_FY2627.epf
};
function calculateEPF(rawInput) {
  const input = epfInputSchema.parse({ ...EPF_DEFAULTS, ...rawInput });
  const retirementAge = Math.max(input.currentAge + 1, input.retirementAge);
  const yearsRemaining = retirementAge - input.currentAge;
  const r = input.interestRate / 100;
  let balance = input.existingBalance;
  let totalEmployeeContribution = 0;
  let totalEmployerContribution = 0;
  let totalInterestEarned = 0;
  const yearlySchedule = [];
  for (let yr = 1; yr <= yearsRemaining; yr++) {
    const monthlyBasic = input.monthlyBasicDa * Math.pow(1 + input.annualSalaryIncrement / 100, yr - 1);
    const empMonthly = monthlyBasic * input.employeeContributionPercent / 100;
    const emplrMonthly = monthlyBasic * input.employerContributionPercent / 100;
    let running = balance;
    let annualInterest = 0;
    for (let m = 1; m <= 12; m++) {
      running += empMonthly + emplrMonthly;
      annualInterest += running * (r / 12);
    }
    balance = running + annualInterest;
    const empAnnual = empMonthly * 12;
    const emplrAnnual = emplrMonthly * 12;
    totalEmployeeContribution += empAnnual;
    totalEmployerContribution += emplrAnnual;
    totalInterestEarned += annualInterest;
    yearlySchedule.push({
      age: input.currentAge + yr,
      year: yr,
      monthlyBasic: roundTo(monthlyBasic, 2),
      annualEmployeeContrib: roundTo(empAnnual, 2),
      annualEmployerContrib: roundTo(emplrAnnual, 2),
      interestEarned: roundTo(annualInterest, 2),
      closingBalance: roundTo(balance, 2)
    });
  }
  return {
    yearsRemaining,
    totalEmployeeContribution: roundTo(totalEmployeeContribution, 2),
    totalEmployerContribution: roundTo(totalEmployerContribution, 2),
    totalInterestEarned: roundTo(totalInterestEarned, 2),
    finalBalance: roundTo(balance, 2),
    yearlySchedule
  };
}

// shared/finance/tax.ts
import { z as z10 } from "zod";
var taxInputSchema = z10.object({
  annualSalary: z10.number().min(0).max(5e8),
  otherIncome: z10.number().min(0).max(5e8).default(0),
  interestIncome: z10.number().min(0).max(5e7).default(0),
  isSalaried: z10.boolean().default(true),
  ageGroup: z10.enum(["below60", "senior60to79", "superSenior80Plus"]).default("below60"),
  // Old regime deductions/exemptions
  deduction80C: z10.number().min(0).max(15e4).default(15e4),
  deduction80D: z10.number().min(0).max(1e5).default(25e3),
  deduction80CCD1B: z10.number().min(0).max(5e4).default(0),
  homeLoanInterest24b: z10.number().min(0).max(2e5).default(0),
  hraExemption: z10.number().min(0).max(5e7).default(0),
  otherDeductions: z10.number().min(0).max(5e7).default(0)
});
var TAX_DEFAULTS = {
  annualSalary: 15e5,
  otherIncome: 0,
  interestIncome: 25e3,
  isSalaried: true,
  ageGroup: "below60",
  deduction80C: 15e4,
  deduction80D: 25e3,
  deduction80CCD1B: 5e4,
  homeLoanInterest24b: 0,
  hraExemption: 0,
  otherDeductions: 0
};
function formatSlabLabel(min, max) {
  const fmt = (n) => n === 0 ? "\u20B90" : `\u20B9${(n / 1e5).toFixed(n % 1e5 === 0 ? 0 : 1)}L`;
  return max === null ? `Above ${fmt(min)}` : `${fmt(min)} \u2013 ${fmt(max)}`;
}
function computeSlabTax(taxableIncome, slabs) {
  let slabTax = 0;
  const breakdown = [];
  for (const slab of slabs) {
    if (taxableIncome <= slab.min) {
      breakdown.push({
        label: formatSlabLabel(slab.min, slab.max),
        rate: slab.rate,
        taxableAmount: 0,
        tax: 0
      });
      continue;
    }
    const upper = slab.max === null ? taxableIncome : Math.min(taxableIncome, slab.max);
    const amount = Math.max(0, upper - slab.min);
    const tax = amount * slab.rate / 100;
    slabTax += tax;
    breakdown.push({
      label: formatSlabLabel(slab.min, slab.max),
      rate: slab.rate,
      taxableAmount: roundTo(amount, 2),
      tax: roundTo(tax, 2)
    });
  }
  return { slabTax, breakdown };
}
function computeSurchargeWithMarginalRelief(taxableIncome, baseTax, tiers, slabs) {
  let activeTier = null;
  for (const tier of tiers) {
    if (taxableIncome > tier.threshold) {
      activeTier = tier;
    }
  }
  if (!activeTier || baseTax <= 0) return 0;
  const rawTotal = baseTax * (1 + activeTier.rate / 100);
  const taxAtThreshold = computeSlabTax(activeTier.threshold, slabs).slabTax;
  let prevRate = 0;
  for (const tier of tiers) {
    if (activeTier.threshold > tier.threshold) prevRate = tier.rate;
  }
  const totalAtThreshold = taxAtThreshold * (1 + prevRate / 100);
  const maxAllowedTotal = totalAtThreshold + (taxableIncome - activeTier.threshold);
  const finalTotal = Math.min(rawTotal, maxAllowedTotal);
  return Math.max(0, finalTotal - baseTax);
}
function calculateIncomeTaxComparison(rawInput) {
  const input = taxInputSchema.parse({ ...TAX_DEFAULTS, ...rawInput });
  const grossIncome = input.annualSalary + input.otherIncome + input.interestIncome;
  const newStdDed = input.isSalaried ? NEW_TAX_REGIME_FY2627.standardDeduction : 0;
  const newTaxable = Math.max(0, grossIncome - newStdDed);
  const { slabTax: newSlabTax, breakdown: newBreakdown } = computeSlabTax(
    newTaxable,
    NEW_TAX_REGIME_FY2627.slabs
  );
  let newRebate = 0;
  let newMarginalRelief = 0;
  if (newTaxable <= NEW_TAX_REGIME_FY2627.rebateIncomeLimit) {
    newRebate = Math.min(newSlabTax, NEW_TAX_REGIME_FY2627.maxRebate);
  } else {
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
    NEW_TAX_REGIME_FY2627.slabs
  );
  const newCess = (newTaxAfterRebate + newSurcharge) * NEW_TAX_REGIME_FY2627.cessRate / 100;
  const newTotalTax = newTaxAfterRebate + newSurcharge + newCess;
  const newRegime = {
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
    effectiveRate: grossIncome > 0 ? roundTo(newTotalTax / grossIncome * 100, 2) : 0,
    monthlyTakeHome: roundTo(Math.max(0, (grossIncome - newTotalTax) / 12), 0),
    slabBreakdown: newBreakdown
  };
  const oldStdDed = input.isSalaried ? OLD_TAX_REGIME_FY2627.standardDeduction : 0;
  const interestDedLimit = input.ageGroup === "below60" ? OLD_TAX_REGIME_FY2627.limits.sec80TTA : OLD_TAX_REGIME_FY2627.limits.sec80TTB;
  const interestDeduction = Math.min(input.interestIncome, interestDedLimit);
  const oldTotalDeductions = oldStdDed + Math.min(input.deduction80C, OLD_TAX_REGIME_FY2627.limits.sec80C) + Math.min(input.deduction80D, OLD_TAX_REGIME_FY2627.limits.sec80D) + Math.min(input.deduction80CCD1B, OLD_TAX_REGIME_FY2627.limits.sec80CCD1B) + Math.min(input.homeLoanInterest24b, OLD_TAX_REGIME_FY2627.limits.sec24b) + input.hraExemption + input.otherDeductions + interestDeduction;
  const oldSlabs = OLD_TAX_REGIME_FY2627.slabsByAge[input.ageGroup];
  const oldTaxable = Math.max(0, grossIncome - oldTotalDeductions);
  const { slabTax: oldSlabTax, breakdown: oldBreakdown } = computeSlabTax(oldTaxable, oldSlabs);
  const oldRebate = oldTaxable <= OLD_TAX_REGIME_FY2627.rebateIncomeLimit ? Math.min(oldSlabTax, OLD_TAX_REGIME_FY2627.maxRebate) : 0;
  const oldTaxAfterRebate = Math.max(0, oldSlabTax - oldRebate);
  const oldSurcharge = computeSurchargeWithMarginalRelief(
    oldTaxable,
    oldTaxAfterRebate,
    SURCHARGE_TIERS.oldRegime,
    oldSlabs
  );
  const oldCess = (oldTaxAfterRebate + oldSurcharge) * OLD_TAX_REGIME_FY2627.cessRate / 100;
  const oldTotalTax = oldTaxAfterRebate + oldSurcharge + oldCess;
  const oldRegime = {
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
    effectiveRate: grossIncome > 0 ? roundTo(oldTotalTax / grossIncome * 100, 2) : 0,
    monthlyTakeHome: roundTo(Math.max(0, (grossIncome - oldTotalTax) / 12), 0),
    slabBreakdown: oldBreakdown
  };
  const diff = oldRegime.totalTax - newRegime.totalTax;
  const recommended = Math.abs(diff) < 1 ? "tie" : diff > 0 ? "new" : "old";
  return {
    newRegime,
    oldRegime,
    recommended,
    savings: Math.round(Math.abs(diff))
  };
}

// shared/finance/cagr-xirr.ts
import { z as z11 } from "zod";
var cagrInputSchema = z11.object({
  initialValue: z11.number().min(0).max(1e10),
  finalValue: z11.number().min(0).max(1e10),
  years: z11.number().min(0.08).max(100)
});
var CAGR_DEFAULTS = {
  initialValue: 1e5,
  finalValue: 310585,
  years: 10
};
function calculateCAGR(rawInput) {
  const input = cagrInputSchema.parse({ ...CAGR_DEFAULTS, ...rawInput });
  const { initialValue, finalValue, years } = input;
  if (initialValue <= 0 || years <= 0) {
    return {
      cagrPercent: 0,
      absoluteReturn: roundTo(finalValue - initialValue, 2),
      absoluteReturnPercent: 0,
      multiple: 0,
      yearlySchedule: []
    };
  }
  const ratio = finalValue / initialValue;
  const cagr = ratio <= 0 ? -1 : Math.pow(ratio, 1 / years) - 1;
  const absoluteReturn = finalValue - initialValue;
  const absoluteReturnPercent = absoluteReturn / initialValue * 100;
  const fullYears = Math.max(1, Math.ceil(years));
  const yearlySchedule = [];
  for (let y = 0; y <= fullYears; y++) {
    const t = Math.min(y, years);
    const val = ratio <= 0 ? t === years ? 0 : initialValue : initialValue * Math.pow(1 + cagr, t);
    yearlySchedule.push({
      year: roundTo(t, 2),
      projectedValue: roundTo(safeNumber(val, 0), 2)
    });
    if (t >= years) break;
  }
  return {
    cagrPercent: roundTo(safeNumber(cagr * 100, 0), 2),
    absoluteReturn: roundTo(absoluteReturn, 2),
    absoluteReturnPercent: roundTo(absoluteReturnPercent, 2),
    multiple: roundTo(ratio, 2),
    yearlySchedule
  };
}
var xirrCashflowSchema = z11.object({
  date: z11.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  amount: z11.number().finite()
});
var xirrInputSchema = z11.object({
  cashflows: z11.array(xirrCashflowSchema).min(2).max(2e3)
});
var XIRR_DEFAULTS = {
  cashflows: [
    { date: "2023-01-10", amount: -5e4 },
    { date: "2023-07-15", amount: -5e4 },
    { date: "2024-02-01", amount: -5e4 },
    { date: "2025-01-10", amount: -5e4 },
    { date: "2026-12-27", amount: 278e3 }
  ]
};
function parseUtcDays(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 864e5);
}
function calculateXIRR(rawInput) {
  const input = xirrInputSchema.parse({ ...XIRR_DEFAULTS, ...rawInput });
  const flows = [...input.cashflows].filter((cf) => Number.isFinite(cf.amount) && cf.amount !== 0).map((cf) => ({ days: parseUtcDays(cf.date), amount: cf.amount })).sort((a, b) => a.days - b.days);
  const totalInvested = flows.filter((f) => f.amount < 0).reduce((sum, f) => sum + Math.abs(f.amount), 0);
  const totalRedeemed = flows.filter((f) => f.amount > 0).reduce((sum, f) => sum + f.amount, 0);
  const netGain = totalRedeemed - totalInvested;
  const absoluteReturnPercent = totalInvested > 0 ? netGain / totalInvested * 100 : 0;
  if (flows.length < 2 || totalInvested === 0 || totalRedeemed === 0) {
    return {
      xirrPercent: null,
      totalInvested: roundTo(totalInvested, 2),
      totalRedeemed: roundTo(totalRedeemed, 2),
      netGain: roundTo(netGain, 2),
      absoluteReturnPercent: roundTo(absoluteReturnPercent, 2),
      durationDays: 0,
      converged: false,
      error: "Include at least one negative investment (outflow) and one positive value (inflow)."
    };
  }
  const t0 = flows[0].days;
  const durationDays = flows[flows.length - 1].days - t0;
  if (durationDays <= 0) {
    return {
      xirrPercent: null,
      totalInvested: roundTo(totalInvested, 2),
      totalRedeemed: roundTo(totalRedeemed, 2),
      netGain: roundTo(netGain, 2),
      absoluteReturnPercent: roundTo(absoluteReturnPercent, 2),
      durationDays: 0,
      converged: false,
      error: "Cashflows must span at least two distinct dates."
    };
  }
  const years = flows.map((f) => (f.days - t0) / 365);
  const npv = (rate2) => {
    let total = 0;
    for (let i = 0; i < flows.length; i++) {
      total += flows[i].amount / Math.pow(1 + rate2, years[i]);
    }
    return total;
  };
  const dNpv = (rate2) => {
    let total = 0;
    for (let i = 0; i < flows.length; i++) {
      if (years[i] === 0) continue;
      total -= years[i] * flows[i].amount / Math.pow(1 + rate2, years[i] + 1);
    }
    return total;
  };
  let rate = 0.1;
  let converged = false;
  for (let iter = 0; iter < 80; iter++) {
    if (rate <= -0.9999) break;
    const fVal = npv(rate);
    const dfVal = dNpv(rate);
    if (!Number.isFinite(fVal) || !Number.isFinite(dfVal) || Math.abs(dfVal) < 1e-12) break;
    const next = rate - fVal / dfVal;
    if (Math.abs(next - rate) < 1e-9 && Number.isFinite(next) && next > -0.9999 && next < 100) {
      rate = next;
      converged = true;
      break;
    }
    rate = next;
  }
  if (!converged || Math.abs(npv(rate)) > 1e-3) {
    let low = -0.99;
    let high = 10;
    let fLow = npv(low);
    let fHigh = npv(high);
    let guard = 0;
    while (fLow * fHigh > 0 && high < 100 && guard < 10) {
      high *= 2;
      fHigh = npv(high);
      guard++;
    }
    if (fLow * fHigh <= 0) {
      for (let i = 0; i < 120; i++) {
        const mid = (low + high) / 2;
        const fMid = npv(mid);
        if (Math.abs(fMid) < 1e-7 || (high - low) / 2 < 1e-9) {
          rate = mid;
          converged = true;
          break;
        }
        if (fLow * fMid < 0) {
          high = mid;
          fHigh = fMid;
        } else {
          low = mid;
          fLow = fMid;
        }
      }
    }
  }
  return {
    xirrPercent: converged ? roundTo(rate * 100, 2) : null,
    totalInvested: roundTo(totalInvested, 2),
    totalRedeemed: roundTo(totalRedeemed, 2),
    netGain: roundTo(netGain, 2),
    absoluteReturnPercent: roundTo(absoluteReturnPercent, 2),
    durationDays,
    converged,
    ...converged ? {} : { error: "Could not converge on a unique XIRR for these cashflows." }
  };
}

// shared/finance/rent-vs-buy.ts
import { z as z12 } from "zod";
var rentVsBuyInputSchema = z12.object({
  propertyPrice: z12.number().min(1e5).max(5e8),
  downPaymentPercent: z12.number().min(0).max(100).default(20),
  stampDutyPercent: z12.number().min(0).max(15).default(7),
  loanInterestRate: z12.number().min(0).max(25).default(8.5),
  loanTenureYears: z12.number().int().min(1).max(35).default(20),
  propertyAppreciationRate: z12.number().min(-10).max(20).default(6),
  maintenancePercentPerYear: z12.number().min(0).max(10).default(1),
  monthlyRent: z12.number().min(0).max(5e6).default(35e3),
  rentEscalationPercent: z12.number().min(0).max(20).default(7),
  investmentReturnRate: z12.number().min(0).max(25).default(12),
  horizonYears: z12.number().int().min(1).max(40).default(20),
  applyLtcgTax: z12.boolean().default(true)
});
var RENT_VS_BUY_DEFAULTS = {
  propertyPrice: 1e7,
  downPaymentPercent: 20,
  stampDutyPercent: 7,
  loanInterestRate: 8.5,
  loanTenureYears: 20,
  propertyAppreciationRate: 6,
  maintenancePercentPerYear: 1,
  monthlyRent: 35e3,
  rentEscalationPercent: 7,
  investmentReturnRate: 12,
  horizonYears: 20,
  applyLtcgTax: true
};
function calculateRentVsBuy(rawInput) {
  const input = rentVsBuyInputSchema.parse({ ...RENT_VS_BUY_DEFAULTS, ...rawInput });
  const downPaymentAmount = input.propertyPrice * input.downPaymentPercent / 100;
  const stampDutyAmount = input.propertyPrice * input.stampDutyPercent / 100;
  const upfrontBuyCost = downPaymentAmount + stampDutyAmount;
  const loanAmount = Math.max(0, input.propertyPrice - downPaymentAmount);
  const emiResult = calculateEMI({
    loanAmount,
    interestRate: input.loanInterestRate,
    tenure: input.loanTenureYears,
    tenureUnit: "years"
  });
  const monthlyInvRate = input.investmentReturnRate / 12 / 100;
  let rentPortfolio = upfrontBuyCost;
  let rentInvested = upfrontBuyCost;
  let totalRentPaid = 0;
  let totalBuyCashOutflow = upfrontBuyCost;
  let breakEvenYear = null;
  const yearlyComparison = [];
  for (let year = 1; year <= input.horizonYears; year++) {
    const propertyValue = input.propertyPrice * Math.pow(1 + input.propertyAppreciationRate / 100, year);
    const currentMonthlyRent = input.monthlyRent * Math.pow(1 + input.rentEscalationPercent / 100, year - 1);
    const annualMaintenance = propertyValue * input.maintenancePercentPerYear / 100;
    const monthlyMaintenance = annualMaintenance / 12;
    const isLoanActive = year <= input.loanTenureYears && loanAmount > 0;
    const monthlyBuyOutflow = (isLoanActive ? emiResult.monthlyEmi : 0) + monthlyMaintenance;
    for (let m = 1; m <= 12; m++) {
      totalRentPaid += currentMonthlyRent;
      totalBuyCashOutflow += monthlyBuyOutflow;
      const monthlyDiff = monthlyBuyOutflow - currentMonthlyRent;
      rentPortfolio = rentPortfolio * (1 + monthlyInvRate) + monthlyDiff;
      rentInvested += monthlyDiff;
      if (rentPortfolio < 0) rentPortfolio = 0;
    }
    const loanBalance = year <= input.loanTenureYears ? emiResult.yearlySchedule.find((r) => r.year === year)?.closingBalance ?? 0 : 0;
    const buyNetWorth = propertyValue - loanBalance;
    const rentGain = Math.max(0, rentPortfolio - Math.max(0, rentInvested));
    const ltcgTax = input.applyLtcgTax ? Math.max(0, rentGain - EQUITY_MF_TAX.ltcgExemption) * EQUITY_MF_TAX.ltcgRate / 100 : 0;
    const rentNetWorthPostTax = Math.max(0, rentPortfolio - ltcgTax);
    if (breakEvenYear === null && buyNetWorth >= rentNetWorthPostTax) {
      breakEvenYear = year;
    }
    yearlyComparison.push({
      year,
      propertyValue: roundTo(propertyValue, 2),
      loanBalance: roundTo(loanBalance, 2),
      buyNetWorth: roundTo(buyNetWorth, 2),
      rentPortfolioValue: roundTo(rentPortfolio, 2),
      rentNetWorthPostTax: roundTo(rentNetWorthPostTax, 2),
      monthlyRent: roundTo(currentMonthlyRent, 2),
      monthlyBuyOutflow: roundTo(monthlyBuyOutflow, 2)
    });
  }
  const last = yearlyComparison[yearlyComparison.length - 1];
  const finalBuyNetWorth = last?.buyNetWorth ?? 0;
  const finalRentNetWorth = last?.rentNetWorthPostTax ?? 0;
  const diff = finalBuyNetWorth - finalRentNetWorth;
  const winner = Math.abs(diff) < 1e4 ? "tie" : diff > 0 ? "buy" : "rent";
  return {
    downPaymentAmount: roundTo(downPaymentAmount, 2),
    stampDutyAmount: roundTo(stampDutyAmount, 2),
    upfrontBuyCost: roundTo(upfrontBuyCost, 2),
    loanAmount: roundTo(loanAmount, 2),
    monthlyEmi: emiResult.monthlyEmi,
    totalRentPaid: roundTo(totalRentPaid, 2),
    totalBuyCashOutflow: roundTo(totalBuyCashOutflow, 2),
    finalBuyNetWorth: roundTo(finalBuyNetWorth, 2),
    finalRentNetWorth: roundTo(finalRentNetWorth, 2),
    netAdvantage: roundTo(Math.abs(diff), 2),
    winner,
    breakEvenYear,
    yearlyComparison
  };
}

// shared/finance/index.ts
import { z as z13 } from "zod";
var CALCULATOR_TYPES = [
  "emi",
  "sip",
  "lumpsum",
  "fd",
  "rd",
  "retirement",
  "swp",
  "prepay-vs-sip",
  "ppf",
  "ssy",
  "epf",
  "tax",
  "cagr",
  "xirr",
  "rent-vs-buy"
];
var calculatorTypeSchema = z13.enum(CALCULATOR_TYPES);
function runCalculator(type, input) {
  switch (type) {
    case "emi":
      return calculateEMI(emiInputSchema.parse(input));
    case "sip":
      return calculateSIP(sipInputSchema.parse(input));
    case "lumpsum":
      return calculateLumpsum(lumpsumInputSchema.parse(input));
    case "fd":
      return calculateFD(fdInputSchema.parse(input));
    case "rd":
      return calculateRD(rdInputSchema.parse(input));
    case "retirement":
      return calculateRetirement(retirementInputSchema.parse(input));
    case "swp":
      return calculateSWP(swpInputSchema.parse(input));
    case "prepay-vs-sip":
      return calculatePrepayVsSip(prepayVsSipInputSchema.parse(input));
    case "ppf":
      return calculatePPF(ppfInputSchema.parse(input));
    case "ssy":
      return calculateSSY(ssyInputSchema.parse(input));
    case "epf":
      return calculateEPF(epfInputSchema.parse(input));
    case "tax":
      return calculateIncomeTaxComparison(taxInputSchema.parse(input));
    case "cagr":
      return calculateCAGR(cagrInputSchema.parse(input));
    case "xirr":
      return calculateXIRR(xirrInputSchema.parse(input));
    case "rent-vs-buy":
      return calculateRentVsBuy(rentVsBuyInputSchema.parse(input));
  }
}

// shared/schema.ts
var users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var savedCalculations = pgTable("saved_calculations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  name: text("name").notNull(),
  inputs: jsonb("inputs").$type().notNull(),
  summary: jsonb("summary").$type().notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var authCredentialsSchema = z14.object({
  username: z14.string().trim().min(3, "Username must be at least 3 characters").max(32, "Username must be at most 32 characters").regex(/^[a-zA-Z0-9_.-]+$/, "Use only letters, numbers, dots, hyphens, or underscores"),
  password: z14.string().min(8, "Password must be at least 8 characters").max(128, "Password must be at most 128 characters")
});
var insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true
});
var savedCalculationInputSchema = z14.object({
  type: calculatorTypeSchema,
  name: z14.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  inputs: z14.record(z14.unknown()),
  summary: z14.record(z14.union([z14.string(), z14.number()])),
  notes: z14.string().max(500).optional()
});
var updateSavedCalculationSchema = z14.object({
  name: z14.string().trim().min(1).max(80).optional(),
  notes: z14.string().max(500).optional().nullable()
});
var bulkImportCalculationsSchema = z14.object({
  items: z14.array(savedCalculationInputSchema).max(100)
});

// server/db.ts
var poolInstance = null;
var dbInstance = null;
function getDatabaseUrl() {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : void 0;
}
function getDb() {
  if (dbInstance) return dbInstance;
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) return null;
  neonConfig.webSocketConstructor = ws;
  poolInstance = new Pool({ connectionString: databaseUrl });
  dbInstance = drizzle({ client: poolInstance, schema: schema_exports });
  return dbInstance;
}
function getPool() {
  if (!poolInstance && getDatabaseUrl()) {
    getDb();
  }
  return poolInstance;
}

// server/logger.ts
function log(message, source = "express") {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

// server/auth.ts
var scryptAsync = promisify(scrypt);
var KEY_LENGTH = 64;
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, KEY_LENGTH);
  return `${salt}:${derived.toString("hex")}`;
}
async function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expectedBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = await scryptAsync(password, salt, KEY_LENGTH);
  if (expectedBuffer.length !== derivedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, derivedBuffer);
}
function setupSession(app2) {
  const isProd = process.env.NODE_ENV === "production";
  const secret = process.env.SESSION_SECRET?.trim() || (isProd ? randomBytes(32).toString("hex") : "fincalc-dev-session-secret-change-in-prod");
  if (isProd && !process.env.SESSION_SECRET?.trim()) {
    log("SESSION_SECRET not set in production; using ephemeral secret (sessions reset on restart)", "security");
  }
  const pool = getPool();
  let store;
  if (pool) {
    const PgStore = connectPgSimple(session);
    store = new PgStore({
      pool,
      createTableIfMissing: true
    });
  } else {
    const MemoryStore = memorystore(session);
    store = new MemoryStore({
      checkPeriod: 864e5
      // 24h prune
    });
  }
  if (isProd) {
    app2.set("trust proxy", 1);
  }
  app2.use(
    session({
      name: "fincalc.sid",
      secret,
      resave: false,
      saveUninitialized: false,
      store,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1e3
        // 7 days
      }
    })
  );
}
var requireAuth = (req, res, next) => {
  if (!req.session?.userId) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  next();
};

// server/routes.ts
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";

// server/storage.ts
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
function toSafeUser(user) {
  const { password: _password, ...safe } = user;
  return safe;
}
var MemStorage = class {
  mode = "memory";
  users = /* @__PURE__ */ new Map();
  calculations = /* @__PURE__ */ new Map();
  async getUser(id) {
    return this.users.get(id);
  }
  async getUserByUsername(username) {
    const normalized = username.toLowerCase();
    return Array.from(this.users.values()).find(
      (user) => user.username.toLowerCase() === normalized
    );
  }
  async createUser(insertUser) {
    const id = randomUUID();
    const user = {
      ...insertUser,
      id,
      createdAt: /* @__PURE__ */ new Date()
    };
    this.users.set(id, user);
    return user;
  }
  async listCalculationsByUser(userId) {
    return Array.from(this.calculations.values()).filter((item) => item.userId === userId).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }
  async getCalculationById(id, userId) {
    const item = this.calculations.get(id);
    if (!item || item.userId !== userId) return void 0;
    return item;
  }
  async createCalculation(userId, data) {
    const now = /* @__PURE__ */ new Date();
    const item = {
      id: randomUUID(),
      userId,
      type: data.type,
      name: data.name,
      inputs: data.inputs,
      summary: data.summary,
      notes: data.notes ?? null,
      createdAt: now,
      updatedAt: now
    };
    this.calculations.set(item.id, item);
    return item;
  }
  async updateCalculation(id, userId, patch) {
    const existing = this.calculations.get(id);
    if (!existing || existing.userId !== userId) return void 0;
    const updated = {
      ...existing,
      name: patch.name !== void 0 ? patch.name : existing.name,
      notes: patch.notes !== void 0 ? patch.notes : existing.notes,
      updatedAt: /* @__PURE__ */ new Date()
    };
    this.calculations.set(id, updated);
    return updated;
  }
  async deleteCalculation(id, userId) {
    const existing = this.calculations.get(id);
    if (!existing || existing.userId !== userId) return false;
    return this.calculations.delete(id);
  }
  async bulkCreateCalculations(userId, items) {
    const created = [];
    for (const data of items) {
      created.push(await this.createCalculation(userId, data));
    }
    return created;
  }
};
var PgStorage = class {
  mode = "postgres";
  get database() {
    const db = getDb();
    if (!db) {
      throw new Error("PostgreSQL database is not initialized");
    }
    return db;
  }
  async getUser(id) {
    const [user] = await this.database.select().from(users).where(eq(users.id, id));
    return user;
  }
  async getUserByUsername(username) {
    const [user] = await this.database.select().from(users).where(eq(users.username, username));
    return user;
  }
  async createUser(insertUser) {
    const [user] = await this.database.insert(users).values(insertUser).returning();
    return user;
  }
  async listCalculationsByUser(userId) {
    return this.database.select().from(savedCalculations).where(eq(savedCalculations.userId, userId)).orderBy(desc(savedCalculations.updatedAt));
  }
  async getCalculationById(id, userId) {
    const [item] = await this.database.select().from(savedCalculations).where(and(eq(savedCalculations.id, id), eq(savedCalculations.userId, userId)));
    return item;
  }
  async createCalculation(userId, data) {
    const [item] = await this.database.insert(savedCalculations).values({
      userId,
      type: data.type,
      name: data.name,
      inputs: data.inputs,
      summary: data.summary,
      notes: data.notes ?? null
    }).returning();
    return item;
  }
  async updateCalculation(id, userId, patch) {
    const updates = {
      updatedAt: /* @__PURE__ */ new Date()
    };
    if (patch.name !== void 0) updates.name = patch.name;
    if (patch.notes !== void 0) updates.notes = patch.notes;
    const [updated] = await this.database.update(savedCalculations).set(updates).where(and(eq(savedCalculations.id, id), eq(savedCalculations.userId, userId))).returning();
    return updated;
  }
  async deleteCalculation(id, userId) {
    const deleted = await this.database.delete(savedCalculations).where(and(eq(savedCalculations.id, id), eq(savedCalculations.userId, userId))).returning({ id: savedCalculations.id });
    return deleted.length > 0;
  }
  async bulkCreateCalculations(userId, items) {
    if (items.length === 0) return [];
    return this.database.insert(savedCalculations).values(
      items.map((data) => ({
        userId,
        type: data.type,
        name: data.name,
        inputs: data.inputs,
        summary: data.summary,
        notes: data.notes ?? null
      }))
    ).returning();
  }
};
function createStorage() {
  if (getDb()) {
    return new PgStorage();
  }
  return new MemStorage();
}
var storage = createStorage();

// server/routes.ts
function formatZodError(error) {
  return error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
}
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
function registerRoutes(app2, storage2 = storage) {
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1e3,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many authentication attempts. Please try again later." }
  });
  app2.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      storage: storage2.mode,
      taxYear: TAX_YEAR_LABEL,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app2.get("/api/rates", (_req, res) => {
    res.set("Cache-Control", "public, max-age=3600");
    res.json({
      taxYear: TAX_YEAR_LABEL,
      equityMutualFunds: EQUITY_MF_TAX,
      depositTds: DEPOSIT_TDS,
      newTaxRegime: NEW_TAX_REGIME_FY2627,
      taxSlabOptions: TAX_SLAB_OPTIONS,
      smallSavings: SMALL_SAVINGS_RATES_Q3_FY2627
    });
  });
  app2.post("/api/calculate/:type", (req, res) => {
    const typeParsed = calculatorTypeSchema.safeParse(req.params.type);
    if (!typeParsed.success) {
      res.status(400).json({ message: "Unsupported calculator type" });
      return;
    }
    try {
      const result = runCalculator(typeParsed.data, req.body ?? {});
      res.json({ type: typeParsed.data, result });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: formatZodError(error), issues: error.issues });
        return;
      }
      throw error;
    }
  });
  app2.post(
    "/api/auth/register",
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = authCredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const existing = await storage2.getUserByUsername(parsed.data.username);
      if (existing) {
        res.status(409).json({ message: "Username is already taken" });
        return;
      }
      const passwordHash = await hashPassword(parsed.data.password);
      const user = await storage2.createUser({
        username: parsed.data.username,
        password: passwordHash
      });
      await new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      req.session.userId = user.id;
      res.status(201).json({ user: toSafeUser(user) });
    })
  );
  app2.post(
    "/api/auth/login",
    authLimiter,
    asyncHandler(async (req, res) => {
      const parsed = authCredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const user = await storage2.getUserByUsername(parsed.data.username);
      if (!user || !await verifyPassword(parsed.data.password, user.password)) {
        res.status(401).json({ message: "Invalid username or password" });
        return;
      }
      await new Promise((resolve, reject) => {
        req.session.regenerate((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      req.session.userId = user.id;
      res.json({ user: toSafeUser(user) });
    })
  );
  app2.post("/api/auth/logout", (req, res, next) => {
    req.session.destroy((err) => {
      if (err) {
        next(err);
        return;
      }
      res.clearCookie("fincalc.sid");
      res.json({ ok: true });
    });
  });
  app2.get(
    "/api/auth/me",
    asyncHandler(async (req, res) => {
      if (!req.session?.userId) {
        res.json({ user: null });
        return;
      }
      const user = await storage2.getUser(req.session.userId);
      if (!user) {
        req.session.userId = void 0;
        res.json({ user: null });
        return;
      }
      res.json({ user: toSafeUser(user) });
    })
  );
  app2.get(
    "/api/calculations",
    requireAuth,
    asyncHandler(async (req, res) => {
      const items = await storage2.listCalculationsByUser(req.session.userId);
      res.json({ items });
    })
  );
  app2.get(
    "/api/calculations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const item = await storage2.getCalculationById(req.params.id, req.session.userId);
      if (!item) {
        res.status(404).json({ message: "Saved calculation not found" });
        return;
      }
      res.json({ item });
    })
  );
  app2.post(
    "/api/calculations",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = savedCalculationInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const item = await storage2.createCalculation(req.session.userId, parsed.data);
      res.status(201).json({ item });
    })
  );
  app2.patch(
    "/api/calculations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = updateSavedCalculationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const updated = await storage2.updateCalculation(
        req.params.id,
        req.session.userId,
        parsed.data
      );
      if (!updated) {
        res.status(404).json({ message: "Saved calculation not found" });
        return;
      }
      res.json({ item: updated });
    })
  );
  app2.delete(
    "/api/calculations/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
      const deleted = await storage2.deleteCalculation(req.params.id, req.session.userId);
      if (!deleted) {
        res.status(404).json({ message: "Saved calculation not found" });
        return;
      }
      res.json({ ok: true });
    })
  );
  app2.post(
    "/api/calculations/bulk-import",
    requireAuth,
    asyncHandler(async (req, res) => {
      const parsed = bulkImportCalculationsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ message: formatZodError(parsed.error) });
        return;
      }
      const items = await storage2.bulkCreateCalculations(req.session.userId, parsed.data.items);
      res.status(201).json({ items });
    })
  );
}

// server/app.ts
function createApp(options) {
  const app2 = express();
  const isProd = process.env.NODE_ENV === "production";
  app2.disable("x-powered-by");
  app2.use(
    helmet({
      contentSecurityPolicy: isProd ? {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          imgSrc: ["'self'", "data:", "blob:"],
          connectSrc: ["'self'"]
        }
      } : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: false
    })
  );
  app2.use(express.json({ limit: "100kb" }));
  app2.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app2.use(
    "/api",
    rateLimit2({
      windowMs: 60 * 1e3,
      limit: 180,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: "Too many requests. Please slow down." }
    })
  );
  setupSession(app2);
  app2.use((req, res, next) => {
    const start = Date.now();
    const path = req.path;
    res.on("finish", () => {
      if (path.startsWith("/api")) {
        const duration = Date.now() - start;
        log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
      }
    });
    next();
  });
  registerRoutes(app2, options?.storage ?? storage);
  app2.use("/api/*", (_req, res) => {
    res.status(404).json({ message: "API endpoint not found" });
  });
  app2.use((err, _req, res, _next) => {
    const status = typeof err?.status === "number" ? err.status : typeof err?.statusCode === "number" ? err.statusCode : 500;
    const isClientError = status >= 400 && status < 500;
    const message = isClientError || !isProd ? err?.message || "Internal Server Error" : "Internal Server Error";
    log(`Error ${status}: ${err?.message || "Unknown error"}`, "error");
    if (!res.headersSent) {
      res.status(status).json({ message });
    }
  });
  return app2;
}

// server/vercel.ts
var app = createApp();
var vercel_default = app;
export {
  vercel_default as default
};
