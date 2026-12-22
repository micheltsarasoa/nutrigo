import { expect, it } from "vitest";
import {
  addDays,
  dayName,
  fullDate,
  relativeWeek,
  weekRange,
  whose,
} from "./dates.ts";

it("moves across months and clock changes", () => {
  expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
  expect(addDays("2026-10-25", -1)).toBe("2026-10-24");
});

it("names a day", () => {
  expect(fullDate("2026-10-23")).toBe("Fri 23 Oct 2026");
  expect(fullDate("2026-09-01")).toBe("Tue 1 Sep 2026");
  expect(dayName("2026-10-23", "2026-10-23")).toBe("Today");
  expect(dayName("2026-10-22", "2026-10-23")).toBe("Yesterday");
  expect(dayName("2026-10-24", "2026-10-23")).toBe("Tomorrow");
  expect(dayName("2026-10-20", "2026-10-23")).toBe("Tuesday");
});

it("says whose day it is", () => {
  expect(whose("2026-10-22", "2026-10-23")).toBe("yesterday’s");
  expect(whose("2026-10-23", "2026-10-23")).toBe("today’s");
  expect(whose("2026-10-19", "2026-10-23")).toBe("Monday’s");
});

it.each([
  ["2026-10-19", "2026-10-25", "19–25 Oct 2026"],
  ["2026-09-28", "2026-10-04", "28 Sep – 4 Oct 2026"],
  ["2026-12-28", "2027-01-03", "28 Dec 2026 – 3 Jan 2027"],
])("week range from %s to %s", (first, last, text) => {
  expect(weekRange([first, last])).toBe(text);
});

it.each([
  ["2026-10-19", "This week"],
  ["2026-10-12", "Last week"],
  ["2026-10-26", "Next week"],
  ["2026-10-05", "2 weeks ago"],
  ["2026-11-09", "In 3 weeks"],
])("the week of %s is: %s", (monday, text) => {
  expect(relativeWeek(monday, "2026-10-19")).toBe(text);
});
