const at = (date: string) => new Date(`${date}T00:00:00Z`);

export function addDays(date: string, days: number) {
  const day = at(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** "Fri 23 Oct 2026" */
export const fullDate = (date: string) =>
  at(date).toUTCString().slice(0, 16).replace(",", "").replace(" 0", " ");

/** "Friday" */
export const longWeekday = (date: string) =>
  new Intl.DateTimeFormat("en", { timeZone: "UTC", weekday: "long" }).format(
    at(date),
  );

/** "Fri" */
export const weekday = (date: string) => fullDate(date).slice(0, 3);

/** "Today", "Yesterday", "Tomorrow", else the weekday. */
export function dayName(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date === addDays(today, 1)) return "Tomorrow";
  return longWeekday(date);
}

/** "yesterday’s", "today’s", "Monday’s" */
export function whose(date: string, today: string) {
  const name = dayName(date, today);
  const isWeekday = !["Today", "Yesterday", "Tomorrow"].includes(name);
  return `${isWeekday ? name : name.toLowerCase()}’s`;
}

/** "Fri 23 Oct" */
export const shortDate = (date: string) => fullDate(date).slice(0, -5);

/** The first and last day of a week: "19–25 Oct 2026", "28 Sep – 4 Oct 2026". */
export function weekRange(days: string[]) {
  const [first = "", last = ""] = [days[0]!, days.at(-1)!].map((date) =>
    fullDate(date).slice(4),
  );
  const [day, month, year] = first.split(" ");
  if (!last.endsWith(year!)) return `${first} – ${last}`;
  if (!last.includes(month!)) return `${day} ${month} – ${last}`;
  return `${day}–${last}`;
}

/** "This week", "Last week", "In 3 weeks", from the days of two weeks. */
export function relativeWeek(monday: string, thisMonday: string) {
  const n = Math.round((+at(monday) - +at(thisMonday)) / (7 * 86_400_000));
  if (n === 0) return "This week";
  if (n === -1) return "Last week";
  if (n === 1) return "Next week";
  return n < 0 ? `${-n} weeks ago` : `In ${n} weeks`;
}

/** 43 for "2026-W43" */
export const weekNumberOf = (isoWeek: string) => Number(isoWeek.slice(-2));
