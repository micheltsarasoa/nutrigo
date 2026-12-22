import type { MealType } from "@nutrigo/shared";
import type { Drawing } from "./DishDrawing.tsx";

// Step 2 of docs/pages/plan.md. Step 3 replaces this file with data from the API.

export const GROCERIES = { cents: 15555, items: 46 };
export const GAPS = 3;
export const ADVICE =
  "**3 empty slots** from today on (Fri, Sat, Sun). Fill them to bring those days into the target zone.";

const DRAWINGS: Record<string, Drawing> = {
  "Bol skyr, avoine & myrtilles": "bowl white berry grain",
  "Overnight oats banane": "jar cream grain yolk",
  "Bol yaourt grec, amandes & miel": "bowl white bread yolk",
  "Tartine avocat & œuf": "toast avocado yolk herb",
  "Omelette aux champignons": "omelette yolk crust herb",
  Shakshuka: "pan tomato yolk herb",
  "Salade niçoise": "salad tomato yolk leaf",
  "Buddha bowl quinoa & tofu": "buddha grain cream avocado",
  "Poulet rôti & lentilles corail": "plate meat lentil leaf",
  "Dahl de lentilles corail": "bowl lentil herb cream",
  "Quiche poireaux & chèvre": "pie cream leaf crust",
  "Galette complète": "galette bread yolk salmon",
  "Poulet rôti & patates douces": "plate meat pumpkin leaf",
  "Pâtes complètes, ratatouille & chèvre": "pasta grain tomato cream",
  "Curry de pois chiches": "bowl yolk chick herb",
  "Cabillaud & purée de patate douce": "plate fish pumpkin herb",
  "Bœuf bourguignon": "stew meat pumpkin herb",
  "Gratin dauphinois": "gratin cream crust herb",
  Ratatouille: "stew tomato leaf yolk",
  "Velouté de potimarron": "soup pumpkin cream herb",
  "Pomme & amandes": "snack tomato bread leaf",
  "Yaourt grec & banane": "bowl white yolk bread",
  "Energy balls dattes-amandes": "balls choc cream bread",
};
const OF_MEAL: Record<MealType, Drawing> = {
  breakfast: "bowl white berry grain",
  lunch: "salad tomato yolk leaf",
  snack: "snack tomato bread leaf",
  dinner: "plate meat pumpkin leaf",
};
export const drawingOf = (name: string, meal: MealType) =>
  DRAWINGS[name] ?? OF_MEAL[meal];
