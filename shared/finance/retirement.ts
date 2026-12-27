import { z } from "zod";
import { roundTo } from "./format";

export const retirementInputSchema = z.object({
  currentAge: z.number().int().min(18).max(85),
  retirementAge: z.number().int().min(20).max(90),
  lifeExpectancy: z.number().int().min(40).max(110),
  monthlyExpensesToday: z.number().min(0).max(50_000_000),
  existingCorpus: z.number().min(0).max(1_000_000_000).default(0),
  inflationRate: z.number().min(0).max(20),
  preRetirementReturn: z.number().min(0).max(30),
  postRetirementReturn: z.number().min(0).max(25),
});

export type RetirementInput = z.infer<typeof retirementInputSchema>;

export interface RetirementProjectionRow {
  age: number;
  phase: "accumulation" | "retirement";
  annualExpense: number;
  annualContribution: number;
  corpusNominal: number;
  corpusReal: number;
}

export interface RetirementResult {
  yearsToRetirement: number;
  yearsInRetirement: number;
  futureMonthlyExpenses: number;
  corpusNeeded: number;
  existingCorpusAtRetirement: number;
  corpusShortfall: number;
  isGoalAlreadyFunded: boolean;
  monthlySavingsRequired: number;
  realPostRetirementReturn: number;
  projection: RetirementProjectionRow[];
}

export const RETIREMENT_DEFAULTS: RetirementInput = {
  currentAge: 30,
  retirementAge: 60,
  lifeExpectancy: 85,
  monthlyExpensesToday: 50_000,
  existingCorpus: 500_000,
  inflationRate: 6,
  preRetirementReturn: 12,
  postRetirementReturn: 8,
};

export function calculateRetirement(rawInput: Partial<RetirementInput>): RetirementResult {
  const merged = { ...RETIREMENT_DEFAULTS, ...rawInput };
  const input = retirementInputSchema.parse(merged);

  // Enforce safe age ordering without throwing on intermediate typing
  const currentAge = input.currentAge;
  const retirementAge = Math.max(currentAge, input.retirementAge);
  const lifeExpectancy = Math.max(retirementAge + 1, input.lifeExpectancy);

  const yearsToRetirement = Math.max(0, retirementAge - currentAge);
  const yearsInRetirement = Math.max(1, lifeExpectancy - retirementAge);

  const inflation = input.inflationRate / 100;
  const rPre = input.preRetirementReturn / 100;
  const rPost = input.postRetirementReturn / 100;

  // Expenses at the start of retirement (age = retirementAge)
  const futureMonthlyExpenses =
    input.monthlyExpensesToday * Math.pow(1 + inflation, yearsToRetirement);
  const futureAnnualExpenses = futureMonthlyExpenses * 12;

  // Real post-retirement rate of return (Fisher equation)
  const realPostReturn = (1 + rPost) / (1 + inflation) - 1;

  // PV of growing annuity-due: withdrawals happen at the start of each retirement year
  // for `yearsInRetirement` years, growing at `inflation` per year, earning `rPost` per year.
  let corpusNeeded = 0;
  if (futureAnnualExpenses > 0) {
    if (Math.abs(realPostReturn) < 1e-9) {
      corpusNeeded = futureAnnualExpenses * yearsInRetirement;
    } else {
      corpusNeeded =
        futureAnnualExpenses *
        ((1 - Math.pow(1 + realPostReturn, -yearsInRetirement)) / realPostReturn) *
        (1 + realPostReturn);
    }
  }

  const rPreMonthly = rPre / 12;
  const accumulationMonths = yearsToRetirement * 12;
  const existingCorpusAtRetirement =
    input.existingCorpus * Math.pow(1 + rPreMonthly, accumulationMonths);
  const corpusShortfall = Math.max(0, corpusNeeded - existingCorpusAtRetirement);
  const isGoalAlreadyFunded = existingCorpusAtRetirement >= corpusNeeded;

  // Monthly savings required (annuity-due SIP) during accumulation phase
  let monthlySavingsRequired = 0;
  if (yearsToRetirement > 0 && corpusShortfall > 0) {
    if (rPreMonthly === 0) {
      monthlySavingsRequired = corpusShortfall / accumulationMonths;
    } else {
      const fvFactor =
        ((Math.pow(1 + rPreMonthly, accumulationMonths) - 1) / rPreMonthly) *
        (1 + rPreMonthly);
      monthlySavingsRequired = corpusShortfall / fvFactor;
    }
  }

  // Exact year-by-year projection from currentAge through lifeExpectancy
  const projection: RetirementProjectionRow[] = [];
  let runningCorpus = input.existingCorpus;

  // Starting snapshot
  projection.push({
    age: currentAge,
    phase: "accumulation",
    annualExpense: roundTo(input.monthlyExpensesToday * 12, 2),
    annualContribution: 0,
    corpusNominal: roundTo(runningCorpus, 2),
    corpusReal: roundTo(runningCorpus, 2),
  });

  // Accumulation phase: age = currentAge + 1 .. retirementAge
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
      corpusReal: roundTo(real, 2),
    });
  }

  // Align starting drawdown corpus with exact target (or funded existing corpus)
  let drawdownCorpus = isGoalAlreadyFunded ? runningCorpus : corpusNeeded;

  // Distribution phase: exact withdrawal at start of each year -> compounds -> reaches ₹0 at lifeExpectancy
  for (let yr = 1; yr <= yearsInRetirement; yr++) {
    const age = retirementAge + yr;
    const yearsElapsed = age - currentAge;
    const withdrawalThisYear = futureAnnualExpenses * Math.pow(1 + inflation, yr - 1);

    // Withdraw beginning-of-year expense, then grow remainder at post-retirement return
    drawdownCorpus = (drawdownCorpus - withdrawalThisYear) * (1 + rPost);

    // Guard floating-point dust at final year when goal isn't over-funded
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
      corpusReal: roundTo(real, 2),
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
    projection,
  };
}
