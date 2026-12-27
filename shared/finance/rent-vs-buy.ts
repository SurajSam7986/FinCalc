import { z } from "zod";
import { EQUITY_MF_TAX } from "../constants/taxRates";
import { calculateEMI } from "./emi";
import { roundTo } from "./format";

export const rentVsBuyInputSchema = z.object({
  propertyPrice: z.number().min(100_000).max(500_000_000),
  downPaymentPercent: z.number().min(0).max(100).default(20),
  stampDutyPercent: z.number().min(0).max(15).default(7),
  loanInterestRate: z.number().min(0).max(25).default(8.5),
  loanTenureYears: z.number().int().min(1).max(35).default(20),
  propertyAppreciationRate: z.number().min(-10).max(20).default(6),
  maintenancePercentPerYear: z.number().min(0).max(10).default(1),
  monthlyRent: z.number().min(0).max(5_000_000).default(35_000),
  rentEscalationPercent: z.number().min(0).max(20).default(7),
  investmentReturnRate: z.number().min(0).max(25).default(12),
  horizonYears: z.number().int().min(1).max(40).default(20),
  applyLtcgTax: z.boolean().default(true),
});

export type RentVsBuyInput = z.infer<typeof rentVsBuyInputSchema>;

export interface RentVsBuyYearlyRow {
  year: number;
  propertyValue: number;
  loanBalance: number;
  buyNetWorth: number;
  rentPortfolioValue: number;
  rentNetWorthPostTax: number;
  monthlyRent: number;
  monthlyBuyOutflow: number;
}

export interface RentVsBuyResult {
  downPaymentAmount: number;
  stampDutyAmount: number;
  upfrontBuyCost: number;
  loanAmount: number;
  monthlyEmi: number;
  totalRentPaid: number;
  totalBuyCashOutflow: number;
  finalBuyNetWorth: number;
  finalRentNetWorth: number;
  netAdvantage: number;
  winner: "buy" | "rent" | "tie";
  breakEvenYear: number | null;
  yearlyComparison: RentVsBuyYearlyRow[];
}

export const RENT_VS_BUY_DEFAULTS: RentVsBuyInput = {
  propertyPrice: 10_000_000,
  downPaymentPercent: 20,
  stampDutyPercent: 7,
  loanInterestRate: 8.5,
  loanTenureYears: 20,
  propertyAppreciationRate: 6,
  maintenancePercentPerYear: 1,
  monthlyRent: 35_000,
  rentEscalationPercent: 7,
  investmentReturnRate: 12,
  horizonYears: 20,
  applyLtcgTax: true,
};

export function calculateRentVsBuy(rawInput: Partial<RentVsBuyInput>): RentVsBuyResult {
  const input = rentVsBuyInputSchema.parse({ ...RENT_VS_BUY_DEFAULTS, ...rawInput });

  const downPaymentAmount = (input.propertyPrice * input.downPaymentPercent) / 100;
  const stampDutyAmount = (input.propertyPrice * input.stampDutyPercent) / 100;
  const upfrontBuyCost = downPaymentAmount + stampDutyAmount;
  const loanAmount = Math.max(0, input.propertyPrice - downPaymentAmount);

  const emiResult = calculateEMI({
    loanAmount,
    interestRate: input.loanInterestRate,
    tenure: input.loanTenureYears,
    tenureUnit: "years",
  });

  const monthlyInvRate = input.investmentReturnRate / 12 / 100;
  let rentPortfolio = upfrontBuyCost;
  let rentInvested = upfrontBuyCost;
  let totalRentPaid = 0;
  let totalBuyCashOutflow = upfrontBuyCost;
  let breakEvenYear: number | null = null;
  const yearlyComparison: RentVsBuyYearlyRow[] = [];

  for (let year = 1; year <= input.horizonYears; year++) {
    const propertyValue =
      input.propertyPrice * Math.pow(1 + input.propertyAppreciationRate / 100, year);
    const currentMonthlyRent =
      input.monthlyRent * Math.pow(1 + input.rentEscalationPercent / 100, year - 1);
    const annualMaintenance =
      (propertyValue * input.maintenancePercentPerYear) / 100;
    const monthlyMaintenance = annualMaintenance / 12;

    const isLoanActive = year <= input.loanTenureYears && loanAmount > 0;
    const monthlyBuyOutflow = (isLoanActive ? emiResult.monthlyEmi : 0) + monthlyMaintenance;

    for (let m = 1; m <= 12; m++) {
      totalRentPaid += currentMonthlyRent;
      totalBuyCashOutflow += monthlyBuyOutflow;

      // Equal-cashflow differential invested (or withdrawn if rent exceeds buy cost)
      const monthlyDiff = monthlyBuyOutflow - currentMonthlyRent;
      rentPortfolio = rentPortfolio * (1 + monthlyInvRate) + monthlyDiff;
      rentInvested += monthlyDiff;
      if (rentPortfolio < 0) rentPortfolio = 0;
    }

    const loanBalance =
      year <= input.loanTenureYears
        ? emiResult.yearlySchedule.find((r) => r.year === year)?.closingBalance ?? 0
        : 0;

    const buyNetWorth = propertyValue - loanBalance;
    const rentGain = Math.max(0, rentPortfolio - Math.max(0, rentInvested));
    const ltcgTax = input.applyLtcgTax
      ? (Math.max(0, rentGain - EQUITY_MF_TAX.ltcgExemption) * EQUITY_MF_TAX.ltcgRate) / 100
      : 0;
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
      monthlyBuyOutflow: roundTo(monthlyBuyOutflow, 2),
    });
  }

  const last = yearlyComparison[yearlyComparison.length - 1];
  const finalBuyNetWorth = last?.buyNetWorth ?? 0;
  const finalRentNetWorth = last?.rentNetWorthPostTax ?? 0;
  const diff = finalBuyNetWorth - finalRentNetWorth;
  const winner: "buy" | "rent" | "tie" =
    Math.abs(diff) < 10_000 ? "tie" : diff > 0 ? "buy" : "rent";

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
    yearlyComparison,
  };
}
