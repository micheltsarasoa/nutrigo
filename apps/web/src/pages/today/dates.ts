const at = (date: string) => new Date(`${date}T00:00:00Z`);

export function addDays(date: string, days: number) {
  const day = at(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** "Fri 23 Oct 2026" */
export const fullDate = (date: string) =>
  at(date).toUTCString().slice(0, 16).replace(",", "").replace(" 0", " ");

/** "Today", "Yesterday", "Tomorrow", else the weekday. */
export function dayName(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date === addDays(today, 1)) return "Tomorrow";
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    weekday: "long",
  }).format(at(date));
}

/** "yesterday’s", "today’s", "Monday’s" */
export function whose(date: string, today: string) {
  const name = dayName(date, today);
  const isWeekday = !["Today", "Yesterday", "Tomorrow"].includes(name);
  return `${isWeekday ? name : name.toLowerCase()}’s`;
}
