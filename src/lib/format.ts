const kcFmt0 = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
const kcFmt2 = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const num = (n: number): string => kcFmt0.format(Math.round(n));
export const czk = (n: number, decimals = false): string => `${(decimals ? kcFmt2 : kcFmt0).format(n)} Kč`;
export const pct = (n: number): string => `${Math.round(n)} %`;

export function discountPct(price: number, original?: number): number | undefined {
  if (!original || original <= price) return undefined;
  return Math.round((1 - price / original) * 100);
}

export const cx = (...classes: (string | false | null | undefined)[]): string => classes.filter(Boolean).join(' ');

export const uid = (prefix = 'id'): string => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
