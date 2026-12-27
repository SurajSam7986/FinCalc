/**
 * Safe numeric guards and Indian currency/number formatting helpers.
 */

export function safeNumber(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals = 2): number {
  const safe = safeNumber(value, 0);
  const factor = Math.pow(10, decimals);
  return Math.round((safe + Number.EPSILON) * factor) / factor;
}

export function formatINR(value: number, maximumFractionDigits = 0): string {
  const safe = safeNumber(value, 0);
  return `₹${safe.toLocaleString("en-IN", {
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits > 0 ? maximumFractionDigits : 0,
  })}`;
}

export function formatINRCompact(value: number): string {
  const safe = safeNumber(value, 0);
  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : "";

  if (abs >= 1e7) {
    const cr = abs / 1e7;
    return `${sign}₹${cr >= 100 ? cr.toFixed(0) : cr >= 10 ? cr.toFixed(1) : cr.toFixed(2)}Cr`;
  }
  if (abs >= 1e5) {
    const l = abs / 1e5;
    return `${sign}₹${l >= 100 ? l.toFixed(0) : l >= 10 ? l.toFixed(1) : l.toFixed(2)}L`;
  }
  if (abs >= 1e3) {
    const k = abs / 1e3;
    return `${sign}₹${k >= 10 ? k.toFixed(0) : k.toFixed(1)}K`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
}

export function formatPercent(value: number, decimals = 2): string {
  const safe = safeNumber(value, 0);
  return `${safe.toFixed(decimals)}%`;
}

export function formatDurationMonths(totalMonths: number): string {
  const safe = Math.max(0, Math.round(safeNumber(totalMonths, 0)));
  const years = Math.floor(safe / 12);
  const months = safe % 12;
  if (years === 0) return `${months} mo`;
  if (months === 0) return `${years} ${years === 1 ? "yr" : "yrs"}`;
  return `${years}y ${months}m`;
}
