import { expect, it } from "vitest";
import { barcodeProblem } from "./barcode.ts";

it("checks the length and the last digit of a barcode", () => {
  expect(barcodeProblem("3017620422003")).toBeUndefined();
  expect(barcodeProblem("96385074")).toBeUndefined();
  expect(barcodeProblem("30176")).toContain("This one has 5");
  expect(barcodeProblem("3017620422008")).toContain("should be **3**");
});
