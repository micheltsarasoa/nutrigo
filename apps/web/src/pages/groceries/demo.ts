// What the API doesn't give yet, taken from design/proposals/groceries.html. Step 3 deletes this file.
import type { MealType } from "@nutrigo/shared";
import type { Detail } from "./list.ts";
import type { SpendWeek } from "./spending.ts";

/** Plan meals changed since the list was built. */
export const CHANGED_MEALS = "Sat lunch, Sat dinner, Sun breakfast";

export const ADVICE = {
  text: "**Pack trim saves 3,49 €.** Myrtilles needs 280 g, only 30 g over one pack. Buy 250 g and use a little less.",
  action: "Trim to 250 g",
};

const dish = (drawing: string, meal: MealType) => ({ drawing, meal });
const DISHES = {
  "Overnight oats banane": dish("jar cream grain yolk", "breakfast"),
  "Bol skyr, avoine & myrtilles": dish("bowl white berry grain", "breakfast"),
  "Velouté de potimarron": dish("soup pumpkin cream herb", "lunch"),
  "Quiche poireaux & chèvre": dish("pie cream leaf crust", "lunch"),
  "Yaourt grec & banane": dish("bowl white yolk bread", "snack"),
  "Bol yaourt grec, amandes & miel": dish("bowl white bread yolk", "breakfast"),
  "Dahl de lentilles corail": dish("bowl lentil herb cream", "lunch"),
  "Poulet rôti & lentilles corail": dish("plate meat lentil leaf", "lunch"),
  "Salade niçoise": dish("salad tomato yolk leaf", "lunch"),
  "Pâtes complètes, ratatouille & chèvre": dish(
    "pasta grain tomato cream",
    "dinner",
  ),
  "Buddha bowl quinoa & tofu": dish("buddha grain cream avocado", "lunch"),
  Ratatouille: dish("stew tomato leaf yolk", "lunch"),
  Shakshuka: dish("pan tomato yolk herb", "breakfast"),
  "Poulet rôti & patates douces": dish("plate meat pumpkin leaf", "dinner"),
  "Bœuf bourguignon": dish("stew meat pumpkin herb", "dinner"),
  "Saumon, riz & haricots verts": dish("plate salmon white leaf", "dinner"),
  "Cabillaud & purée de patate douce": dish(
    "plate fish pumpkin herb",
    "dinner",
  ),
  "Tartine avocat & œuf": dish("toast avocado yolk herb", "breakfast"),
  "Galette complète": dish("galette bread yolk salmon", "lunch"),
  "Omelette aux champignons": dish("omelette yolk crust herb", "breakfast"),
  "Pomme & amandes": dish("snack tomato bread leaf", "snack"),
  "Energy balls dattes-amandes": dish("balls choc cream bread", "snack"),
};
type DishName = keyof typeof DISHES;

/** Its second name, kcal, packs ("1 × 500 g", with the share left over), pieces, planned meals and recipes. "alone": also planned on its own. */
const food = (
  secondName: string | null,
  kcal: number,
  packs: string,
  unused: number,
  pieces: number | null,
  meals: number,
  recipes: DishName[],
  alone = false,
): Detail => {
  const [count, quantity, unit] = packs.split(/ x | /);
  return {
    secondName,
    kcal,
    packs: {
      count: Number(count),
      quantity: Number(quantity),
      unit: unit as "g",
      unused,
    },
    pieces,
    meals,
    alone,
    recipes: recipes.map((name) => DISHES[name]),
    note: null,
  };
};
const own = (note: string | null): Detail => ({
  secondName: null,
  kcal: null,
  packs: null,
  pieces: null,
  meals: 0,
  alone: false,
  recipes: [],
  note,
});

export const DETAILS: Record<string, Detail | undefined> = {
  "Flocons d’avoine": food(
    "oats oatmeal porridge",
    777,
    "1 x 500 g",
    0.58,
    null,
    4,
    ["Overnight oats banane", "Bol skyr, avoine & myrtilles"],
  ),
  "Lait demi-écrémé": food(
    "milk",
    429,
    "1 x 1000 ml",
    0.09,
    null,
    9,
    [
      "Overnight oats banane",
      "Velouté de potimarron",
      "Quiche poireaux & chèvre",
    ],
    true,
  ),
  Banane: food("banana", 169, "1 x 1000 g", 0.81, 2, 2, [
    "Overnight oats banane",
    "Yaourt grec & banane",
  ]),
  "Yaourt grec 2 %": food("greek yogurt", 285, "1 x 500 g", 0.22, null, 3, [
    "Overnight oats banane",
    "Yaourt grec & banane",
    "Bol yaourt grec, amandes & miel",
  ]),
  "Lentilles corail cuites": food(
    "red lentils",
    667,
    "2 x 500 g",
    0.43,
    null,
    2,
    ["Dahl de lentilles corail", "Poulet rôti & lentilles corail"],
  ),
  "Lait de coco": food("coconut milk", 177, "1 x 400 ml", 0.77, null, 1, [
    "Dahl de lentilles corail",
  ]),
  Tomates: food("tomatoes cherry", 166, "2 x 500 g", 0.17, 8, 8, [
    "Dahl de lentilles corail",
    "Salade niçoise",
    "Pâtes complètes, ratatouille & chèvre",
    "Buddha bowl quinoa & tofu",
    "Ratatouille",
    "Shakshuka",
  ]),
  Oignon: food("onion", 166, "1 x 1000 g", 0.58, 5, 11, [
    "Dahl de lentilles corail",
    "Poulet rôti & patates douces",
    "Velouté de potimarron",
    "Bœuf bourguignon",
    "Poulet rôti & lentilles corail",
    "Ratatouille",
    "Shakshuka",
  ]),
  Ail: food("garlic", 24, "1 x 100 g", 0.82, 4, 6, [
    "Dahl de lentilles corail",
    "Poulet rôti & patates douces",
    "Ratatouille",
    "Shakshuka",
  ]),
  "Gingembre frais": food("ginger", 3, "1 x 100 g", 0.96, null, 1, [
    "Dahl de lentilles corail",
  ]),
  Épinards: food("spinach", 36, "1 x 500 g", 0.69, null, 3, [
    "Dahl de lentilles corail",
    "Buddha bowl quinoa & tofu",
    "Poulet rôti & lentilles corail",
  ]),
  "Riz basmati cuit": food(
    "rice",
    572,
    "1 x 1000 g",
    0.56,
    null,
    3,
    ["Saumon, riz & haricots verts"],
    true,
  ),
  "Poulet rôti": food("roast chicken", 1026, "1 x 1000 g", 0.46, null, 3, [
    "Poulet rôti & patates douces",
    "Poulet rôti & lentilles corail",
  ]),
  "Patate douce": food("sweet potato", 833, "1 x 1000 g", 0.07, null, 3, [
    "Poulet rôti & patates douces",
    "Cabillaud & purée de patate douce",
  ]),
  "Huile d’olive": food(
    "olive oil",
    623,
    "1 x 750 ml",
    0.9,
    null,
    11,
    [
      "Poulet rôti & patates douces",
      "Salade niçoise",
      "Pâtes complètes, ratatouille & chèvre",
      "Bœuf bourguignon",
      "Poulet rôti & lentilles corail",
      "Ratatouille",
      "Shakshuka",
    ],
    true,
  ),
  Potimarron: food("red kuri squash pumpkin", 255, "1 x 1500 g", 0.5, null, 3, [
    "Velouté de potimarron",
  ]),
  "Crème fraîche 15 %": food("cream", 206, "1 x 200 g", 0.37, null, 5, [
    "Velouté de potimarron",
    "Quiche poireaux & chèvre",
  ]),
  "Skyr nature": food("yogurt yaourt", 284, "1 x 450 g", 0, null, 3, [
    "Bol skyr, avoine & myrtilles",
  ]),
  Myrtilles: food("blueberries", 160, "2 x 250 g", 0.44, null, 4, [
    "Bol skyr, avoine & myrtilles",
    "Bol yaourt grec, amandes & miel",
  ]),
  Miel: food("honey", 91, "1 x 500 g", 0.94, null, 4, [
    "Bol skyr, avoine & myrtilles",
    "Bol yaourt grec, amandes & miel",
  ]),
  "Pain complet": food(
    "wholemeal bread",
    692,
    "1 x 500 g",
    0.44,
    null,
    5,
    ["Tartine avocat & œuf", "Shakshuka"],
    true,
  ),
  "Thon au naturel": food("tuna fish", 186, "1 x 280 g", 0.43, null, 2, [
    "Salade niçoise",
  ]),
  Œuf: food("egg eggs", 812, "2 x 6 piece", 0.22, 9, 8, [
    "Salade niçoise",
    "Tartine avocat & œuf",
    "Galette complète",
    "Quiche poireaux & chèvre",
    "Omelette aux champignons",
    "Shakshuka",
  ]),
  "Haricots verts": food(
    "green beans",
    189,
    "1 x 1000 g",
    0.39,
    null,
    5,
    [
      "Salade niçoise",
      "Cabillaud & purée de patate douce",
      "Saumon, riz & haricots verts",
    ],
    true,
  ),
  "Pomme de terre": food("potato", 160, "1 x 2500 g", 0.92, 1, 2, [
    "Salade niçoise",
  ]),
  "Baguette tradition": food(
    "bread",
    378,
    "1 x 250 g",
    0.44,
    null,
    2,
    [],
    true,
  ),
  Pomme: food("apple", 234, "1 x 1500 g", 0.7, 3, 3, ["Pomme & amandes"], true),
  Amandes: food("almonds nuts", 347, "1 x 200 g", 0.7, null, 3, [
    "Pomme & amandes",
    "Energy balls dattes-amandes",
    "Bol yaourt grec, amandes & miel",
  ]),
  "Pâtes complètes cuites": food(
    "pasta wholewheat",
    270,
    "1 x 500 g",
    0.64,
    null,
    1,
    ["Pâtes complètes, ratatouille & chèvre"],
  ),
  Courgette: food("zucchini courgette", 58, "1 x 1000 g", 0.66, 2, 3, [
    "Pâtes complètes, ratatouille & chèvre",
    "Ratatouille",
  ]),
  "Poivron rouge": food("red pepper", 78, "1 x 500 g", 0.5, 2, 4, [
    "Pâtes complètes, ratatouille & chèvre",
    "Ratatouille",
    "Shakshuka",
  ]),
  "Chèvre frais": food("goat cheese", 180, "1 x 150 g", 0.4, null, 3, [
    "Pâtes complètes, ratatouille & chèvre",
    "Quiche poireaux & chèvre",
  ]),
  Avocat: food("avocado", 192, "1 x 200 g", 0.4, 1, 2, [
    "Tartine avocat & œuf",
    "Buddha bowl quinoa & tofu",
  ]),
  Citron: food("lemon", 9, "1 x 500 g", 0.94, 1, 3, [
    "Tartine avocat & œuf",
    "Cabillaud & purée de patate douce",
    "Saumon, riz & haricots verts",
  ]),
  "Farine de sarrasin": food(
    "buckwheat flour",
    206,
    "1 x 1000 g",
    0.94,
    null,
    1,
    ["Galette complète"],
  ),
  "Jambon blanc": food("ham", 46, "1 x 160 g", 0.75, null, 1, [
    "Galette complète",
  ]),
  Comté: food(
    "cheese fromage",
    308,
    "1 x 250 g",
    0.7,
    null,
    3,
    ["Galette complète", "Omelette aux champignons"],
    true,
  ),
  "Beurre doux": food("butter", 125, "1 x 250 g", 0.93, null, 3, [
    "Galette complète",
    "Cabillaud & purée de patate douce",
    "Omelette aux champignons",
  ]),
  Carottes: food(
    "carrots",
    94,
    "1 x 1000 g",
    0.74,
    2,
    3,
    ["Bœuf bourguignon", "Buddha bowl quinoa & tofu"],
    true,
  ),
  "Pâte brisée": food("shortcrust pastry", 322, "1 x 230 g", 0.67, null, 2, [
    "Quiche poireaux & chèvre",
  ]),
  Poireau: food("leek", 50, "1 x 1000 g", 0.84, null, 2, [
    "Quiche poireaux & chèvre",
  ]),
  "Chocolat noir 70 %": food(
    "dark chocolate",
    189,
    "1 x 100 g",
    0.68,
    null,
    2,
    ["Energy balls dattes-amandes"],
    true,
  ),
  "Bœuf à braiser": food("beef", 288, "1 x 1000 g", 0.82, null, 1, [
    "Bœuf bourguignon",
  ]),
  "Vin rouge": food("red wine", 71, "1 x 750 ml", 0.89, null, 1, [
    "Bœuf bourguignon",
  ]),
  "Champignons de Paris": food("mushrooms", 31, "1 x 250 g", 0.44, null, 2, [
    "Bœuf bourguignon",
    "Omelette aux champignons",
  ]),
  "Lardons fumés": food("bacon", 54, "1 x 200 g", 0.9, null, 1, [
    "Bœuf bourguignon",
  ]),
  "Farine de blé T55": food("wheat flour", 12, "1 x 1000 g", 1, null, 1, [
    "Bœuf bourguignon",
  ]),
  "Quinoa cuit": food("quinoa", 180, "1 x 500 g", 0.7, null, 1, [
    "Buddha bowl quinoa & tofu",
  ]),
  "Tofu ferme": food("tofu", 174, "1 x 400 g", 0.7, null, 1, [
    "Buddha bowl quinoa & tofu",
  ]),
  "Sauce soja": food("soy sauce", 8, "1 x 250 ml", 0.96, null, 2, [
    "Buddha bowl quinoa & tofu",
    "Saumon, riz & haricots verts",
  ]),
  Dattes: food("dates", 85, "1 x 500 g", 0.94, null, 1, [
    "Energy balls dattes-amandes",
  ]),
  Cabillaud: food("cod fish", 197, "1 x 600 g", 0.6, null, 1, [
    "Cabillaud & purée de patate douce",
  ]),
  Saumon: food(
    "salmon fish",
    577,
    "1 x 400 g",
    0.3,
    null,
    2,
    ["Saumon, riz & haricots verts"],
    true,
  ),
  "Feta AOP": food("feta cheese", 40, "1 x 200 g", 0.93, null, 1, [
    "Shakshuka",
  ]),
  "Coffee beans": own(null),
  "Kitchen paper": own("The big pack"),
  "Dish soap": own(null),
  "Basil plant": own("For the soup on Sunday"),
};

const week = (
  n: number,
  estimate: number,
  paid: number,
  unpaid: number,
  estimateOfPaid: number,
  kcal: number,
  protein: number,
  [veggies, fruits, grains, protein_, dairy, others]: number[],
): SpendWeek => ({
  isoWeek: `2026-W${n}`,
  estimate,
  paid,
  unpaid,
  estimateOfPaid,
  kcal,
  protein,
  byCategory: {
    veggies: veggies!,
    fruits: fruits!,
    grains: grains!,
    protein: protein_!,
    dairy: dairy!,
    others: others!,
  },
  inProgress: n === 43,
});

export const WEEKS: SpendWeek[] = [
  week(
    36,
    15120,
    15655,
    0,
    15120,
    14980,
    842,
    [3131, 1566, 2192, 5010, 2192, 1566],
  ),
  week(
    37,
    16460,
    16210,
    0,
    16460,
    15620,
    908,
    [2918, 1459, 2432, 5674, 2107, 1621],
  ),
  week(
    38,
    14890,
    15540,
    0,
    14890,
    14410,
    801,
    [3263, 1865, 2020, 4351, 2331, 1709],
  ),
  week(
    39,
    17210,
    17980,
    0,
    17210,
    15890,
    936,
    [3057, 1438, 2517, 6832, 2337, 1798],
  ),
  week(
    40,
    16317,
    16080,
    0,
    16317,
    14385,
    861.5,
    [3320, 1795, 1430, 6350, 1715, 1470],
  ),
  week(
    41,
    17506,
    17610,
    0,
    17506,
    14385,
    861.5,
    [3380, 1760, 1405, 6615, 1475, 2975],
  ),
  week(
    42,
    16347,
    15809,
    0,
    15769,
    14385,
    861.5,
    [3370, 1824, 1435, 6475, 1505, 1778],
  ),
  week(
    43,
    17363,
    12030,
    5459,
    11904,
    13785,
    859.1,
    [3273, 1813, 1443, 6455, 1697, 2808],
  ),
];
