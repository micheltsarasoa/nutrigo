import { IngredientCandidate } from "@nutrigo/shared";
import { and, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import { ciqualFood } from "../db/schema.ts";

const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replaceAll("œ", "oe");

const product = z.object({
  code: z.string(),
  product_name: z.string().nullish(),
  product_name_fr: z.string().nullish(),
  // The search gives a list, ["xx:Fage"], and the product page a text, "Fage, Total".
  brands: z
    .union([z.string(), z.array(z.string())])
    .nullish()
    .catch(null),
  // In g or ml. Another unit is left out.
  product_quantity: z.coerce.number().positive().optional().catch(undefined),
  product_quantity_unit: z.enum(["g", "ml"]).optional().catch(undefined),
  nutriments: z.record(z.string(), z.unknown()).optional(),
  categories_tags: z.array(z.string()).optional(),
});

function fromProduct(input: unknown): IngredientCandidate[] {
  const parsed = product.safeParse(input);
  if (!parsed.success) return [];
  const p = parsed.data;
  const name = p.product_name_fr?.trim() || p.product_name?.trim();
  if (!name) return [];
  const value = (key: string) => {
    const n = p.nutriments?.[key];
    return typeof n === "number" && Number.isFinite(n) && n >= 0
      ? n
      : undefined;
  };
  const sodium = value("sodium_100g");
  const item = IngredientCandidate.safeParse({
    source: "off",
    externalId: p.code,
    name: name.slice(0, 100),
    category: "others",
    defaultUnit: "g",
    brand:
      [p.brands ?? ""]
        .flat()
        .join()
        .split(",")[0]!
        .replace(/^\w\w:/, "")
        .trim() || undefined,
    ...(p.product_quantity &&
      p.product_quantity_unit && {
        packQty: p.product_quantity,
        packUnit: p.product_quantity_unit,
      }),
    kcal100g: value("energy-kcal_100g"),
    carbs100g: value("carbohydrates_100g"),
    protein100g: value("proteins_100g"),
    fat100g: value("fat_100g"),
    fibre100g: value("fiber_100g"),
    sugars100g: value("sugars_100g"),
    sodiumMg100g: sodium === undefined ? undefined : sodium * 1000,
  });
  return item.success ? [item.data] : [];
}

async function openFoodFacts(query: string) {
  const barcode = /^\d{8,14}$/.test(query);
  const url = barcode
    ? new URL(`https://world.openfoodfacts.org/api/v2/product/${query}`)
    : new URL("https://search.openfoodfacts.org/search");
  if (barcode)
    url.searchParams.set(
      "fields",
      "code,product_name,product_name_fr,brands,product_quantity,product_quantity_unit,nutriments",
    );
  else {
    url.searchParams.set("q", query);
    url.searchParams.set("page_size", "12");
    url.searchParams.set("langs", "fr");
  }
  const response = await fetch(url, {
    headers: {
      "User-Agent": "NutriGo/1 (https://github.com/micheltsarasoa/nutrigo)",
    },
    signal: AbortSignal.timeout(4500),
  });
  if (barcode && response.status === 404) return [];
  if (!response.ok) throw new Error("Open Food Facts returned an error");
  const data = (await response.json()) as {
    hits?: unknown[];
    product?: unknown;
  };
  return barcode
    ? fromProduct(data.product)
    : (data.hits ?? []).flatMap(fromProduct);
}

export async function searchNutrition(
  db: Db,
  query: string,
  useCiqual: boolean,
  useOff: boolean,
) {
  const key = fold(query);
  const words = key.split(/\s+/);
  const local: IngredientCandidate[] = useCiqual
    ? db
        .select()
        .from(ciqualFood)
        .where(
          and(
            ...words.map(
              (word) => sql`instr(${ciqualFood.searchName}, ${word}) > 0`,
            ),
          ),
        )
        .orderBy(
          sql`instr(${ciqualFood.searchName}, ${words[0]})`,
          ciqualFood.searchName,
        )
        .limit(40)
        .all()
        .map((food) => ({
          externalId: food.externalId,
          name: food.name.slice(0, 100),
          category: food.category,
          source: "ciqual",
          defaultUnit: "g",
          kcal100g: food.kcal100g ?? undefined,
          carbs100g: food.carbs100g ?? undefined,
          protein100g: food.protein100g ?? undefined,
          fat100g: food.fat100g ?? undefined,
          fibre100g: food.fibre100g,
          sugars100g: food.sugars100g,
          sodiumMg100g: food.sodiumMg100g,
        }))
    : [];
  let offUnavailable = false;
  const remote = useOff
    ? await openFoodFacts(query).catch(() => {
        offUnavailable = true;
        return [];
      })
    : [];
  const rank = ({ name }: IngredientCandidate) => {
    const folded = fold(name);
    return folded === key
      ? 0
      : folded.startsWith(key)
        ? 1
        : folded.includes(key)
          ? 2
          : 3;
  };
  return {
    offUnavailable,
    manualOnly: !useCiqual && !useOff,
    items: [...local, ...remote].sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.source === b.source
          ? a.name.localeCompare(b.name)
          : a.source === "ciqual"
            ? -1
            : 1),
    ),
  };
}
