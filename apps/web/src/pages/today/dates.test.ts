import { expect, it } from "vitest";
import { addDays, dayName, fullDate, whose } from "./dates.ts";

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
