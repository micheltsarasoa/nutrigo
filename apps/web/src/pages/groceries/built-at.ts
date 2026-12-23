/** When a list was made, in local time: { date: "2026-10-18", time: "17:20" }. */
export function builtAt(generatedAt: string) {
  const at = new Date(generatedAt);
  return {
    date: at.toLocaleDateString("en-CA"),
    time: at.toLocaleTimeString("en-GB", { timeStyle: "short" }),
  };
}
