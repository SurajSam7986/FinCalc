import { z } from "zod";
import { roundTo, safeNumber } from "./format";

// ---------- CAGR ----------
export const cagrInputSchema = z.object({
  initialValue: z.number().min(0).max(10_000_000_000),
  finalValue: z.number().min(0).max(10_000_000_000),
  years: z.number().min(0.08).max(100),
});

export type CAGRInput = z.infer<typeof cagrInputSchema>;

export interface CAGRYearlyRow {
  year: number;
  projectedValue: number;
}

export interface CAGRResult {
  cagrPercent: number;
  absoluteReturn: number;
  absoluteReturnPercent: number;
  multiple: number;
  yearlySchedule: CAGRYearlyRow[];
}

export const CAGR_DEFAULTS: CAGRInput = {
  initialValue: 100_000,
  finalValue: 310_585,
  years: 10,
};

export function calculateCAGR(rawInput: Partial<CAGRInput>): CAGRResult {
  const input = cagrInputSchema.parse({ ...CAGR_DEFAULTS, ...rawInput });
  const { initialValue, finalValue, years } = input;

  if (initialValue <= 0 || years <= 0) {
    return {
      cagrPercent: 0,
      absoluteReturn: roundTo(finalValue - initialValue, 2),
      absoluteReturnPercent: 0,
      multiple: 0,
      yearlySchedule: [],
    };
  }

  const ratio = finalValue / initialValue;
  const cagr = ratio <= 0 ? -1 : Math.pow(ratio, 1 / years) - 1;
  const absoluteReturn = finalValue - initialValue;
  const absoluteReturnPercent = (absoluteReturn / initialValue) * 100;

  const fullYears = Math.max(1, Math.ceil(years));
  const yearlySchedule: CAGRYearlyRow[] = [];
  for (let y = 0; y <= fullYears; y++) {
    const t = Math.min(y, years);
    const val = ratio <= 0 ? (t === years ? 0 : initialValue) : initialValue * Math.pow(1 + cagr, t);
    yearlySchedule.push({
      year: roundTo(t, 2),
      projectedValue: roundTo(safeNumber(val, 0), 2),
    });
    if (t >= years) break;
  }

  return {
    cagrPercent: roundTo(safeNumber(cagr * 100, 0), 2),
    absoluteReturn: roundTo(absoluteReturn, 2),
    absoluteReturnPercent: roundTo(absoluteReturnPercent, 2),
    multiple: roundTo(ratio, 2),
    yearlySchedule,
  };
}

// ---------- XIRR (Newton-Raphson + bisection fallback) ----------
export const xirrCashflowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  amount: z.number().finite(),
});

export const xirrInputSchema = z.object({
  cashflows: z.array(xirrCashflowSchema).min(2).max(2_000),
});

export type XIRRCashflow = z.infer<typeof xirrCashflowSchema>;
export type XIRRInput = z.infer<typeof xirrInputSchema>;

export interface XIRRResult {
  xirrPercent: number | null;
  totalInvested: number;
  totalRedeemed: number;
  netGain: number;
  absoluteReturnPercent: number;
  durationDays: number;
  converged: boolean;
  error?: string;
}

export const XIRR_DEFAULTS: XIRRInput = {
  cashflows: [
    { date: "2023-01-10", amount: -50_000 },
    { date: "2023-07-15", amount: -50_000 },
    { date: "2024-02-01", amount: -50_000 },
    { date: "2025-01-10", amount: -50_000 },
    { date: "2026-12-27", amount: 278_000 },
  ],
};

function parseUtcDays(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function calculateXIRR(rawInput: Partial<XIRRInput>): XIRRResult {
  const input = xirrInputSchema.parse({ ...XIRR_DEFAULTS, ...rawInput });
  const flows = [...input.cashflows]
    .filter((cf) => Number.isFinite(cf.amount) && cf.amount !== 0)
    .map((cf) => ({ days: parseUtcDays(cf.date), amount: cf.amount }))
    .sort((a, b) => a.days - b.days);

  const totalInvested = flows
    .filter((f) => f.amount < 0)
    .reduce((sum, f) => sum + Math.abs(f.amount), 0);
  const totalRedeemed = flows
    .filter((f) => f.amount > 0)
    .reduce((sum, f) => sum + f.amount, 0);
  const netGain = totalRedeemed - totalInvested;
  const absoluteReturnPercent = totalInvested > 0 ? (netGain / totalInvested) * 100 : 0;

  if (flows.length < 2 || totalInvested === 0 || totalRedeemed === 0) {
    return {
      xirrPercent: null,
      totalInvested: roundTo(totalInvested, 2),
      totalRedeemed: roundTo(totalRedeemed, 2),
      netGain: roundTo(netGain, 2),
      absoluteReturnPercent: roundTo(absoluteReturnPercent, 2),
      durationDays: 0,
      converged: false,
      error: "Include at least one negative investment (outflow) and one positive value (inflow).",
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
      error: "Cashflows must span at least two distinct dates.",
    };
  }

  const years = flows.map((f) => (f.days - t0) / 365);
  const npv = (rate: number) => {
    let total = 0;
    for (let i = 0; i < flows.length; i++) {
      total += flows[i].amount / Math.pow(1 + rate, years[i]);
    }
    return total;
  };
  const dNpv = (rate: number) => {
    let total = 0;
    for (let i = 0; i < flows.length; i++) {
      if (years[i] === 0) continue;
      total -= (years[i] * flows[i].amount) / Math.pow(1 + rate, years[i] + 1);
    }
    return total;
  };

  // Newton-Raphson first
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

  // Bisection fallback for extreme/non-monotonic cashflows
  if (!converged || Math.abs(npv(rate)) > 1e-3) {
    let low = -0.99;
    let high = 10.0;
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
    ...(converged ? {} : { error: "Could not converge on a unique XIRR for these cashflows." }),
  };
}
