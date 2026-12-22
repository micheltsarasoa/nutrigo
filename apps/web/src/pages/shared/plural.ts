/** "1 meal", "3 meals" */
export const plural = (n: number, thing: string) =>
  `${n} ${thing}${n === 1 ? "" : "s"}`;
