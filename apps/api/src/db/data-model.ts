import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import * as schema from "./schema.ts";

/** One diagram per topic. A new table must be added here, or data-model.test.ts fails. */
const DIAGRAMS = {
  recipes: [
    "ingredient",
    "recipe",
    "recipe_ingredient",
    "recipe_step",
    "recipe_tool",
  ],
  diary: ["plan_week", "meal_entry"],
  groceries: ["shopping_list", "shopping_item"],
  fridge: ["stock", "stock_use"],
  standalone: ["targets", "target_version", "settings", "ciqual_food", "meta"],
};

const tables = Object.values(schema as Record<string, SQLiteTable>).map(
  getTableConfig,
);

function entity(name: string) {
  const table = tables.find((t) => t.name === name)!;
  const parents = table.foreignKeys.map((key) => {
    const { columns, foreignTable } = key.reference();
    return { column: columns[0]!, parent: getTableConfig(foreignTable).name };
  });
  const primary = table.primaryKeys.flatMap((key) => key.columns);
  const columns = table.columns.map((column) => {
    const keys = [
      (column.primary || primary.includes(column)) && "PK",
      parents.some((p) => p.column === column) && "FK",
      column.isUnique && "UK",
    ].filter(Boolean);
    const optional = !column.notNull && !column.primary && '"optional"';
    const words = [column.getSQLType(), column.name, keys.join(", "), optional];
    return `        ${words.filter(Boolean).join(" ")}`;
  });
  return [
    ...parents.map(
      ({ parent, column }) =>
        `    ${parent} ${column.notNull ? "||" : "|o"}--${column.isUnique ? "o|" : "o{"} ${name} : "${column.name}"`,
    ),
    `    ${name} {`,
    ...columns,
    "    }",
  ];
}

/** Rewrites the diagrams between the `er:` markers of docs/architecture/data-model.md. */
export function withDiagrams(doc: string) {
  const drawn = Object.values(DIAGRAMS).flat();
  const missing = tables.map((t) => t.name).filter((n) => !drawn.includes(n));
  if (missing.length) throw new Error(`Not in DIAGRAMS: ${missing.join(", ")}`);

  return doc.replace(
    /(<!-- er:(\w+) -->\n)[\s\S]*?(<!-- \/er -->)/g,
    (_, open: string, topic: keyof typeof DIAGRAMS, close: string) =>
      [
        `${open}\`\`\`mermaid`,
        "erDiagram",
        ...DIAGRAMS[topic].flatMap(entity),
        "```",
        close,
      ].join("\n"),
  );
}
