import { afterEach, describe, expect, it, vi } from "vitest";
import type { IngredientCandidate } from "@nutrigo/shared";
import { createApp } from "../app.ts";
import { freshDb } from "../test-db.ts";

afterEach(() => vi.unstubAllGlobals());

describe("nutrition catalogue", () => {
  it("finds real Ciqual foods locally when Open Food Facts is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const app = createApp({ db: freshDb(), version: "test" });
    const res = await app.request("/api/ingredients/search?q=courgette");
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      items: IngredientCandidate[];
      offUnavailable: boolean;
    };
    expect(data.offUnavailable).toBe(true);
    expect(data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: "ciqual",
          name: expect.stringMatching(/courgette/i),
        }),
      ]),
    );
  });

  it("lets a reviewed Open Food Facts product retain its barcode and provenance", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          product: {
            code: "3017620422003",
            product_name: "Example spread",
            brands: "Example, Other",
            product_quantity: "400",
            product_quantity_unit: "g",
            nutriments: { "energy-kcal_100g": 500 },
          },
        }),
      ),
    );
    const app = createApp({ db: freshDb(), version: "test" });
    const res = await app.request("/api/ingredients/search?q=3017620422003");
    const data = (await res.json()) as { items: IngredientCandidate[] };
    expect(data.items[0]).toMatchObject({
      name: "Example spread",
      kcal100g: 500,
      source: "off",
      brand: "Example",
      packQty: 400,
      packUnit: "g",
    });
    expect(data.items[0]?.protein100g).toBeUndefined();
    const saved = await app.request("/api/ingredients/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "off",
        externalId: "3017620422003",
        ingredient: {
          name: "Reviewed spread",
          category: "others",
          defaultUnit: "g",
          kcal100g: 500,
          carbs100g: 49,
          fat100g: 30,
          protein100g: 3,
        },
      }),
    });
    expect(saved.status).toBe(201);
    expect(await saved.json()).toMatchObject({
      source: "off",
      externalId: "3017620422003",
      name: "Reviewed spread",
    });
  });

  it("honours disabled sources and searches Open Food Facts by text when active", async () => {
    const upstream = vi.fn().mockResolvedValue(
      Response.json({
        hits: [
          {
            code: "3017620422003",
            product_name: "Example spread",
            brands: ["xx:Example"],
            product_quantity: 1,
            product_quantity_unit: "kg",
            nutriments: { sodium_100g: 0.1 },
          },
          { code: "invalid" },
        ],
      }),
    );
    vi.stubGlobal("fetch", upstream);
    const app = createApp({ db: freshDb(), version: "test" });
    const set = (off: boolean) =>
      app.request("/api/settings/nutrition-sources", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ciqual: false, off }),
      });
    const search = () => app.request("/api/ingredients/search?q=spread");
    await set(false);
    expect(await (await search()).json()).toEqual({
      items: [],
      manualOnly: true,
      offUnavailable: false,
    });
    expect(upstream).not.toHaveBeenCalled();
    await set(true);
    expect(await (await search()).json()).toMatchObject({
      manualOnly: false,
      items: [{ name: "Example spread", brand: "Example", sodiumMg100g: 100 }],
    });
    expect(String(upstream.mock.calls[0]?.[0])).toContain(
      "search.openfoodfacts.org/search?q=spread",
    );
  });
});

it("searches one source alone, CIQUAL by every word, accents optional", async () => {
  const upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
  const app = createApp({ db: freshDb(), version: "test" });
  const search = async (query: string) =>
    (await (await app.request(`/api/ingredients/search?${query}`)).json()) as {
      items: IngredientCandidate[];
      manualOnly: boolean;
    };
  const { items } = await search("source=ciqual&q=crue%20courgette");
  expect(items.length).toBeGreaterThan(0);
  for (const { name } of items) expect(name).toMatch(/courgette.*crue/i);
  expect(upstream).not.toHaveBeenCalled();

  await app.request("/api/settings/nutrition-sources", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ciqual: false, off: true }),
  });
  expect(await search("source=ciqual&q=courgette")).toMatchObject({
    items: [],
    manualOnly: true,
  });
});
