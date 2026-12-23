/** The last digit of an EAN-8 or EAN-13 comes from the others: from the right, one weighs 3, the next 1. */
function checkDigit(digits: string) {
  const sum = [...digits]
    .reverse()
    .reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 1 : 3), 0);
  return String((10 - (sum % 10)) % 10);
}

/** What is wrong with a barcode, with **bold** parts. Undefined when it is fine. */
export function barcodeProblem(code: string) {
  if (code.length !== 13 && code.length !== 8)
    return `A barcode has 13 digits, or 8 on small packs. This one has ${code.length}.`;
  const digit = checkDigit(code.slice(0, -1));
  if (!code.endsWith(digit))
    return `This barcode doesn’t check out: the last digit should be **${digit}**. A digit is probably mistyped.`;
}
