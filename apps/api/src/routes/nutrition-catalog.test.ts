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
});
