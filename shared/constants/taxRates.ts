/**
 * Centralized India FY 2026-27 tax, TDS, and small savings rate constants.
 * Effective April 1, 2026 (Income Tax Act, 2025).
 * Update this single file on annual Union Budget / quarterly MoF notifications.
 */

export const TAX_YEAR_LABEL = "FY 2026-27";

export const EQUITY_MF_TAX = {
  /** Short-term capital gains tax rate (<= 12 months holding) - Sec 196 */
  stcgRate: 20,
  /** Long-term capital gains tax rate (> 12 months holding) - Sec 198 */
  ltcgRate: 12.5,
  /** Annual LTCG exemption threshold in INR */
  ltcgExemption: 125_000,
} as const;

export const DEPOSIT_TDS = {
  /** Standard TDS rate with PAN under Sec 393 (formerly 194A) */
  rateWithPan: 10,
  /** Higher TDS rate without PAN */
  rateWithoutPan: 20,
  /** Annual bank/post-office interest TDS threshold (general citizens) */
  thresholdGeneral: 50_000,
  /** Annual bank/post-office interest TDS threshold (senior citizens 60+) */
  thresholdSenior: 100_000,
  /** Unified self-declaration replacing Forms 15G/15H from April 1, 2026 */
  nilDeclarationForm: "Form 121",
  /** Typical senior citizen FD/RD rate uplift percentage points */
  seniorCitizenRateBonus: 0.5,
} as const;

export const NEW_TAX_REGIME_FY2627 = {
  standardDeduction: 75_000,
  rebateIncomeLimit: 1_200_000,
  maxRebate: 60_000,
  cessRate: 4,
  slabs: [
    { min: 0, max: 400_000, rate: 0 },
    { min: 400_000, max: 800_000, rate: 5 },
    { min: 800_000, max: 1_200_000, rate: 10 },
    { min: 1_200_000, max: 1_600_000, rate: 15 },
    { min: 1_600_000, max: 2_000_000, rate: 20 },
    { min: 2_000_000, max: 2_400_000, rate: 25 },
    { min: 2_400_000, max: null, rate: 30 },
  ],
} as const;

export const TAX_SLAB_OPTIONS = [
  { label: "0% (Income ≤ ₹12L New Regime)", value: 0 },
  { label: "5% (+ 4% cess ≈ 5.2%)", value: 5.2 },
  { label: "10% (+ 4% cess ≈ 10.4%)", value: 10.4 },
  { label: "15% (+ 4% cess ≈ 15.6%)", value: 15.6 },
  { label: "20% (+ 4% cess ≈ 20.8%)", value: 20.8 },
  { label: "25% (+ 4% cess ≈ 26.0%)", value: 26 },
  { label: "30% (+ 4% cess ≈ 31.2%)", value: 31.2 },
] as const;

export const SMALL_SAVINGS_RATES_Q3_FY2627 = {
  quarter: "Oct–Dec 2026 (Q3 FY 2026-27)",
  ppf: 7.1,
  ssy: 8.2,
  nsc: 7.7,
  scss: 8.2,
  postOfficeSavings: 4.0,
  /** Latest officially declared EPF rate (FY 2025-26, circular dated 1 July 2026; FY 2026-27 pending) */
  epf: 8.25,
  epfNote: "Latest approved (FY 2025-26); FY 2026-27 pending EPFO notification",
} as const;

export const OLD_TAX_REGIME_FY2627 = {
  standardDeduction: 50_000,
  rebateIncomeLimit: 500_000,
  maxRebate: 12_500,
  cessRate: 4,
  limits: {
    sec80C: 150_000,
    sec80CCD1B: 50_000,
    sec80D: 100_000,
    sec24b: 200_000,
    sec80TTA: 10_000,
    sec80TTB: 50_000,
  },
  slabsByAge: {
    below60: [
      { min: 0, max: 250_000, rate: 0 },
      { min: 250_000, max: 500_000, rate: 5 },
      { min: 500_000, max: 1_000_000, rate: 20 },
      { min: 1_000_000, max: null, rate: 30 },
    ],
    senior60to79: [
      { min: 0, max: 300_000, rate: 0 },
      { min: 300_000, max: 500_000, rate: 5 },
      { min: 500_000, max: 1_000_000, rate: 20 },
      { min: 1_000_000, max: null, rate: 30 },
    ],
    superSenior80Plus: [
      { min: 0, max: 500_000, rate: 0 },
      { min: 500_000, max: 1_000_000, rate: 20 },
      { min: 1_000_000, max: null, rate: 30 },
    ],
  },
} as const;

export const SURCHARGE_TIERS = {
  newRegime: [
    { threshold: 5_000_000, rate: 10 },
    { threshold: 10_000_000, rate: 15 },
    { threshold: 20_000_000, rate: 25 },
  ],
  oldRegime: [
    { threshold: 5_000_000, rate: 10 },
    { threshold: 10_000_000, rate: 15 },
    { threshold: 20_000_000, rate: 25 },
    { threshold: 50_000_000, rate: 37 },
  ],
} as const;
