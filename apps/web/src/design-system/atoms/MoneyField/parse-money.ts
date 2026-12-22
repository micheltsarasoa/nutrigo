/**
 * The cents of "3,5" or "3.50": at most two decimals, read as text so 1,15 is exactly 115.
 * Null for an empty text, NaN when it isn't an amount.
 */
export function parseMoney(text: string) {
  const t = text.trim();
  if (!t) return null;
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(t);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : NaN;
}
