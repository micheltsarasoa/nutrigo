import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type MiddlewareHandler } from "hono";
import { apiError } from "@nutrigo/shared";
import type { Db } from "./db/client.ts";
import { meta } from "./db/schema.ts";
import { fridgeRoutes } from "./routes/fridge.ts";
import { ingredientRoutes } from "./routes/ingredients.ts";
import { nutritionRoutes } from "./routes/nutrition.ts";
import { planRoutes } from "./routes/plans.ts";
import { recipeRoutes } from "./routes/recipes.ts";
import { shoppingListRoutes } from "./routes/shopping-lists.ts";
import { settingsRoutes } from "./routes/settings.ts";
import { spendingRoutes } from "./routes/spending.ts";
import { targetsRoutes } from "./routes/targets.ts";

export function createApp({
  db,
  version,
  webRoot,
  now = () => new Date(),
}: {
  db: Db;
  version: string;
  webRoot?: string;
  now?: () => Date; // the clock, injectable for tests
}) {
  const app = new Hono();

  app.get("/api/health", (c) => {
    try {
      db.select().from(meta).limit(1).all();
      return c.json({ status: "ok", db: "ok", version });
    } catch (err) {
      console.error(err);
      return c.json({ status: "error", db: "error", version }, 503);
    }
  });

  app.route("/api/fridge", fridgeRoutes(db));
  app.route("/api/ingredients", ingredientRoutes(db, now));
  app.route("/api/nutrition", nutritionRoutes(db, now));
  app.route("/api/plans", planRoutes(db, now));
  app.route("/api/recipes", recipeRoutes(db));
  app.route("/api/settings", settingsRoutes(db, version, webRoot));
  app.route("/api/shopping-lists", shoppingListRoutes(db, now));
  app.route("/api/spending", spendingRoutes(db, now));
  app.route("/api/targets", targetsRoutes(db, now));

  if (webRoot) {
    // One image serves web + api (ADR-0005): built files first, then index.html for client-side routes.
    // /api/* never falls through, so an unknown API route stays a JSON 404.
    const notApi =
      (handler: MiddlewareHandler): MiddlewareHandler =>
      (c, next) =>
        c.req.path.startsWith("/api/") ? next() : handler(c, next);
    app.use("*", notApi(serveStatic({ root: webRoot })));
    app.get("*", notApi(serveStatic({ root: webRoot, path: "index.html" })));
  }

  app.notFound((c) =>
    c.json(
      apiError("NOT_FOUND", `No route ${c.req.method} ${c.req.path}`),
      404,
    ),
  );
  app.onError((err, c) => {
    console.error(err); // stderr only (CLAUDE.md rule 8)
    return c.json(apiError("INTERNAL", "Unexpected error"), 500);
  });
  return app;
}
