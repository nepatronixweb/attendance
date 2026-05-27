/**
 * Display amounts in Nepalese Rupees (NPR). Numeric values from the API are unchanged.
 */
export function fmtNpr(n, { zeroAsDash = false } = {}) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const v = Number(n);
  if (zeroAsDash && v <= 0) return '—';
  const num = v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `NPR ${num}`;
}
