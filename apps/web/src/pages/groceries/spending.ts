import type { Category } from "@nutrigo/shared";

/** One week of groceries. Money is in cents. */
export type SpendWeek = {
  isoWeek: string;
  estimate: number;
  paid: number;
  /** The estimate of what has no price paid. */
  unpaid: number;
  estimateOfPaid: number;
  kcal: number;
  protein: number;
  /** Paid, or else estimated. */
  byCategory: Record<Category, number>;
  /** Its shopping isn't over. */
  inProgress: boolean;
};

export const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / (values.length || 1);

export const spent = (week: SpendWeek) => week.paid + week.unpaid;

/** 0.02 when 2% more than the estimate was paid, for the items with both prices. */
export const gapOf = ({ paid, estimateOfPaid }: SpendWeek) =>
  (paid - estimateOfPaid) / estimateOfPaid;

export const costPer1000Kcal = (week: SpendWeek) =>
  (spent(week) / week.kcal) * 1000;
export const costPer100gProtein = (week: SpendWeek) =>
  (spent(week) / week.protein) * 100;

/** The top of a money axis: four round steps above the highest value. */
export function axisTop(highest: number) {
  const steps = [500, 1000, 2000, 2500, 5000, 10_000, 20_000];
  const step = steps.find((size) => highest / size <= 5) ?? 50_000;
  return Math.ceil(highest / step) * step;
}
