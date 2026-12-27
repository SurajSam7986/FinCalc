import { z } from "zod";
import { EQUITY_MF_TAX } from "../constants/taxRates";
import { calculateEMI } from "./emi";
import { roundTo } from "./format";

export const prepayVsSipInputSchema = z.object({
  loanAmount: z.number().min(0).max(500_000_000),
  loanInterestRate: z.number().min(0).max(30),
  tenureYears: z.number().int().min(1).max(40),
  monthlySurplus: z.number().min(0).max(10_000_000),
  sipExpectedReturn: z.number().min(0).max(35),
  applyTaxDeduction24b: z.boolean().default(false),
  taxSlabRate: z.number().min(0).max(45).default(31.2),
  applySipLtcgTax: z.boolean().default(true),
});

export type PrepayVsSipInput = z.infer<typeof prepayVsSipInputSchema>;

export interface PrepayVsSipYearlyRow {
  year: number;
  prepayLoanBalance: number;
  baselineLoanBalance: number;
  sipValuePreTax: number;
  sipValuePostTax: number;
  prepayNetBenefit: number;
  sipNetBenefit: number;
}

export interface PrepayVsSipResult {
  baseEmi: number;
  originalMonths: number;
  prepayMonths: number;
  monthsSaved: number;
  interestWithoutPrepay: number;
  interestWithPrepay: number;
  grossInterestSaved: number;
  taxBenefitLost24b: number;
  netPrepayBenefit: number;
  effectiveLoanRate: number;
  totalSurplusDeployed: number;
  sipFinalValuePreTax: number;
  sipEstimatedTax: number;
  sipNetGainPostTax: number;
  netWealthAdvantage: number;
  winner: "sip" | "prepay" | "tie";
  yearlyComparison: PrepayVsSipYearlyRow[];
}

export const PREPAY_VS_SIP_DEFAULTS: PrepayVsSipInput = {
  loanAmount: 5_000_000,
  loanInterestRate: 8.75,
  tenureYears: 20,
  monthlySurplus: 20_000,
  sipExpectedReturn: 12,
  applyTaxDeduction24b: false,
  taxSlabRate: 31.2,
  applySipLtcgTax: true,
};

function computeLtcgTax(invested: number, value: number, apply: boolean): number {
  if (!apply) return 0;
  const gain = Math.max(0, value - invested);
  return (Math.max(0, gain - EQUITY_MF_TAX.ltcgExemption) * EQUITY_MF_TAX.ltcgRate) / 100;
}

export function calculatePrepayVsSip(rawInput: Partial<PrepayVsSipInput>): PrepayVsSipResult {
  const input = prepayVsSipInputSchema.parse({ ...PREPAY_VS_SIP_DEFAULTS, ...rawInput });
  const baseLoan = calculateEMI({
    loanAmount: input.loanAmount,
    interestRate: input.loanInterestRate,
    tenure: input.tenureYears,
    tenureUnit: "years",
  });

  const prepayLoan = calculateEMI({
    loanAmount: input.loanAmount,
    interestRate: input.loanInterestRate,
    tenure: input.tenureYears,
    tenureUnit: "years",
    extraMonthlyPayment: input.monthlySurplus,
  });

  // Compute Old Regime Sec 24(b) deduction difference per year (capped at ₹2,00,000/yr)
  let taxBenefitLost24b = 0;
  if (input.applyTaxDeduction24b && input.taxSlabRate > 0) {
    for (let yr = 1; yr <= input.tenureYears; yr++) {
      const baseInt = baseLoan.yearlySchedule.find((r) => r.year === yr)?.interest ?? 0;
      const prepayInt = prepayLoan.yearlySchedule.find((r) => r.year === yr)?.interest ?? 0;
      const dedBase = Math.min(baseInt, 200_000);
      const dedPrepay = Math.min(prepayInt, 200_000);
      taxBenefitLost24b += ((dedBase - dedPrepay) * input.taxSlabRate) / 100;
    }
  }

  // Simulate investing the exact same monthly surplus over the ORIGINAL loan horizon.
  // Once the prepaid loan closes early, Option A invests (baseEmi + monthlySurplus) for remaining months
  // so both strategies deploy the EXACT same total cash outflow!
  const monthlySipRate = input.sipExpectedReturn / 12 / 100;
  const totalMonths = input.tenureYears * 12;

  let optionBSipBalance = 0; // Keeps paying base EMI, invests surplus into SIP
  let optionBSipInvested = 0;

  let optionASipBalance = 0; // Prepays loan; after payoff invests (baseEMI + surplus) into SIP
  let optionASipInvested = 0;

  const yearlyComparison: PrepayVsSipYearlyRow[] = [];

  for (let month = 1; month <= totalMonths; month++) {
    // Option B: invest monthlySurplus into SIP every month
    optionBSipBalance = (optionBSipBalance + input.monthlySurplus) * (1 + monthlySipRate);
    optionBSipInvested += input.monthlySurplus;

    // Option A: once loan is paid off (month > prepayLoan.actualMonths), redirect EMI + surplus into SIP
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

      // Net wealth = SIP corpus (post-tax) − Remaining loan balance
      const prepayNet = optionASipBalance - optATax - prepayBal;
      const sipNet = optionBSipBalance - optBTax - baseBal;

      yearlyComparison.push({
        year: yr,
        prepayLoanBalance: roundTo(prepayBal, 2),
        baselineLoanBalance: roundTo(baseBal, 2),
        sipValuePreTax: roundTo(optionBSipBalance, 2),
        sipValuePostTax: roundTo(optionBSipBalance - optBTax, 2),
        prepayNetBenefit: roundTo(prepayNet, 2),
        sipNetBenefit: roundTo(sipNet, 2),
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
  const winner: "sip" | "prepay" | "tie" =
    Math.abs(netWealthAdvantage) < 1_000
      ? "tie"
      : netWealthAdvantage > 0
        ? "sip"
        : "prepay";

  const effectiveLoanRate = input.applyTaxDeduction24b
    ? input.loanInterestRate * (1 - input.taxSlabRate / 100)
    : input.loanInterestRate;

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
    yearlyComparison,
  };
}
