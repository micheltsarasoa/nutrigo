/** "82,5" → 82.5. NaN when it is not a number. */
export const numberOf = (text: string) =>
  text.trim() ? Number(text.replace(",", ".").replace(/\s/g, "")) : NaN;

/** 82.5 → "82,5", for a field. */
export const numberText = (value: number | null | undefined) =>
  value == null ? "" : String(value).replace(".", ",");
