// The prototype's own text, for the look only (docs/pages/today.md, step 2).
// Step 3 computes both from the owner's foods and deletes this file.
import type { Category } from "@nutrigo/shared";

export const DEMO_INSIGHT = {
  lead: "22 g protein",
  text: "still open after dinner. Skyr nature 210 g would close it for 132 kcal.",
  action: "Add to Snacks",
};

export const DEMO_FREQUENT: {
  name: string;
  quantity: string;
  category: Category | null;
}[] = [
  { name: "Skyr", quantity: "150 g", category: "dairy" },
  { name: "Pomme", quantity: "150 g", category: "fruits" },
  { name: "Amandes", quantity: "30 g", category: "others" },
  { name: "Banane", quantity: "120 g", category: "fruits" },
  { name: "Comté", quantity: "30 g", category: "dairy" },
  { name: "Bol", quantity: "1 serv.", category: null },
];
