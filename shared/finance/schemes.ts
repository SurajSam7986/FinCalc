import { z } from "zod";
import { SMALL_SAVINGS_RATES_Q3_FY2627 } from "../constants/taxRates";
import { roundTo } from "./format";

// ---------- PPF (Public Provident Fund) ----------
export const ppfInputSchema = z.object({
  annualInvestment: z.number().min(0).max(150_000),
  tenureYears: z.number().int().min(15).max(50).default(15),
  interestRate: z.number().min(0).max(15).default(SMALL_SAVINGS_RATES_Q3_FY2627.ppf),
  depositFrequency: z.enum(["yearly", "monthly"]).default("yearly"),
});

export type PPFInput = z.infer<typeof ppfInputSchema>;

export interface SchemeYearlyRow {
  year: number;
  contribution: number;
  interestEarned: number;
  closingBalance: number;
  cumulativeInvested: number;
}

export interface PPFResult {
  totalInvested: number;
  totalInterest: number;
  maturityValue: number;
  yearlySchedule: SchemeYearlyRow[];
}

export const PPF_DEFAULTS: PPFInput = {
  annualInvestment: 150_000,
  tenureYears: 15,
  interestRate: SMALL_SAVINGS_RATES_Q3_FY2627.ppf,
  depositFrequency: "yearly",
};

export function calculatePPF(rawInput: Partial<PPFInput>): PPFResult {
  const input = ppfInputSchema.parse({ ...PPF_DEFAULTS, ...rawInput });
  const r = input.interestRate / 100;
  let balance = 0;
  let totalInvested = 0;
  const yearlySchedule: SchemeYearlyRow[] = [];

  for (let yr = 1; yr <= input.tenureYears; yr++) {
    let annualInterest = 0;
    if (input.depositFrequency === "yearly") {
      // Deposited before April 5 -> full year earns interest
      balance += input.annualInvestment;
      totalInvested += input.annualInvestment;
      annualInterest = balance * r;
      balance += annualInterest;
    } else {
      // Monthly deposit before 5th of each month -> interest computed on monthly qualifying balance, credited yearly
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
      cumulativeInvested: roundTo(totalInvested, 2),
    });
  }

  return {
    totalInvested: roundTo(totalInvested, 2),
    totalInterest: roundTo(Math.max(0, balance - totalInvested), 2),
    maturityValue: roundTo(balance, 2),
    yearlySchedule,
  };
}

// ---------- SSY (Sukanya Samriddhi Yojana) ----------
export const ssyInputSchema = z.object({
  annualInvestment: z.number().min(0).max(150_000),
  girlAge: z.number().int().min(0).max(10).default(2),
  interestRate: z.number().min(0).max(15).default(SMALL_SAVINGS_RATES_Q3_FY2627.ssy),
});

export type SSYInput = z.infer<typeof ssyInputSchema>;

export interface SSYResult {
  depositYears: number;
  maturityYears: number;
  maturityAge: number;
  totalInvested: number;
  totalInterest: number;
  maturityValue: number;
  balanceAtAge18: number;
  yearlySchedule: SchemeYearlyRow[];
}

export const SSY_DEFAULTS: SSYInput = {
  annualInvestment: 150_000,
  girlAge: 2,
  interestRate: SMALL_SAVINGS_RATES_Q3_FY2627.ssy,
};

export function calculateSSY(rawInput: Partial<SSYInput>): SSYResult {
  const input = ssyInputSchema.parse({ ...SSY_DEFAULTS, ...rawInput });
  const r = input.interestRate / 100;
  const depositYears = 15;
  const maturityYears = 21;
  let balance = 0;
  let totalInvested = 0;
  let balanceAtAge18 = 0;
  const yearlySchedule: SchemeYearlyRow[] = [];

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
      cumulativeInvested: roundTo(totalInvested, 2),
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
    yearlySchedule,
  };
}

// ---------- EPF (Employee Provident Fund) ----------
export const epfInputSchema = z.object({
  monthlyBasicDa: z.number().min(0).max(1_000_000),
  currentAge: z.number().int().min(18).max(59),
  retirementAge: z.number().int().min(40).max(65).default(58),
  employeeContributionPercent: z.number().min(0).max(100).default(12),
  employerContributionPercent: z.number().min(0).max(20).default(3.67),
  annualSalaryIncrement: z.number().min(0).max(30).default(6),
  existingBalance: z.number().min(0).max(100_000_000).default(0),
  interestRate: z.number().min(0).max(15).default(SMALL_SAVINGS_RATES_Q3_FY2627.epf),
});

export type EPFInput = z.infer<typeof epfInputSchema>;

export interface EPFYearlyRow {
  age: number;
  year: number;
  monthlyBasic: number;
  annualEmployeeContrib: number;
  annualEmployerContrib: number;
  interestEarned: number;
  closingBalance: number;
}

export interface EPFResult {
  yearsRemaining: number;
  totalEmployeeContribution: number;
  totalEmployerContribution: number;
  totalInterestEarned: number;
  finalBalance: number;
  yearlySchedule: EPFYearlyRow[];
}

export const EPF_DEFAULTS: EPFInput = {
  monthlyBasicDa: 50_000,
  currentAge: 28,
  retirementAge: 58,
  employeeContributionPercent: 12,
  employerContributionPercent: 3.67,
  annualSalaryIncrement: 6,
  existingBalance: 200_000,
  interestRate: SMALL_SAVINGS_RATES_Q3_FY2627.epf,
};

/**
 * EPFO monthly running-balance interest calculation credited annually.
 */
export function calculateEPF(rawInput: Partial<EPFInput>): EPFResult {
  const input = epfInputSchema.parse({ ...EPF_DEFAULTS, ...rawInput });
  const retirementAge = Math.max(input.currentAge + 1, input.retirementAge);
  const yearsRemaining = retirementAge - input.currentAge;
  const r = input.interestRate / 100;

  let balance = input.existingBalance;
  let totalEmployeeContribution = 0;
  let totalEmployerContribution = 0;
  let totalInterestEarned = 0;
  const yearlySchedule: EPFYearlyRow[] = [];

  for (let yr = 1; yr <= yearsRemaining; yr++) {
    const monthlyBasic =
      input.monthlyBasicDa * Math.pow(1 + input.annualSalaryIncrement / 100, yr - 1);
    const empMonthly = (monthlyBasic * input.employeeContributionPercent) / 100;
    const emplrMonthly = (monthlyBasic * input.employerContributionPercent) / 100;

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
      closingBalance: roundTo(balance, 2),
    });
  }

  return {
    yearsRemaining,
    totalEmployeeContribution: roundTo(totalEmployeeContribution, 2),
    totalEmployerContribution: roundTo(totalEmployerContribution, 2),
    totalInterestEarned: roundTo(totalInterestEarned, 2),
    finalBalance: roundTo(balance, 2),
    yearlySchedule,
  };
}
