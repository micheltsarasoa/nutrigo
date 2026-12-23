import { MealType } from "@nutrigo/shared";

/** Until step 3: what the API doesn't say yet. Name, meal types, last cooked, veggie. */
const DEMO: [string, string, string | null, boolean][] = [
  ["Bol skyr, avoine & myrtilles", "breakfast snack", null, true],
  ["Overnight oats banane", "breakfast", null, true],
  ["Bol yaourt grec, amandes & miel", "breakfast snack", "2026-10-16", true],
  ["Tartine avocat & œuf", "breakfast lunch", null, true],
  ["Omelette aux champignons", "breakfast dinner", "2026-10-17", true],
  ["Shakshuka", "breakfast lunch dinner", "2026-10-11", true],
  ["Salade niçoise", "lunch", null, false],
  ["Buddha bowl quinoa & tofu", "lunch dinner", null, true],
  ["Poulet rôti & lentilles corail", "lunch dinner", null, false],
  ["Dahl de lentilles corail", "lunch dinner", null, true],
  ["Quiche poireaux & chèvre", "lunch dinner snack", null, true],
  ["Galette complète", "lunch dinner", null, false],
  ["Poulet rôti & patates douces", "dinner lunch", null, false],
  ["Pâtes complètes, ratatouille & chèvre", "dinner lunch", null, true],
  ["Curry de pois chiches", "dinner lunch", "2026-10-14", true],
  ["Cabillaud & purée de patate douce", "dinner", null, false],
  ["Bœuf bourguignon", "dinner", null, false],
  ["Gratin dauphinois", "dinner", "2026-10-04", true],
  ["Ratatouille", "lunch dinner", "2026-10-18", true],
  ["Velouté de potimarron", "lunch dinner", null, true],
  ["Pomme & amandes", "snack", null, true],
  ["Yaourt grec & banane", "snack breakfast", null, true],
  ["Energy balls dattes-amandes", "snack", null, true],
  ["Saumon, riz & haricots verts", "dinner lunch", null, false],
  ["Pancakes sarrasin & myrtilles", "breakfast", "2026-10-18", true],
];

export function demoOf(name: string) {
  const found = DEMO.find(([known]) => known === name);
  return (
    found && {
      mealTypes: found[1].split(" ").map((meal) => MealType.parse(meal)),
      lastCooked: found[2],
      isVeggie: found[3],
    }
  );
}
