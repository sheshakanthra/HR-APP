/// <reference lib="es2021.intl" />
import type { RBACRole } from "./types";

// The API sends calendar days ("2027-01-11"). Reading them as local midnight
// keeps the day the same in every time zone.
function toDay(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00`);
}

/** Today plus `offset` days, as the API's "YYYY-MM-DD". */
export function isoDay(offset = 0, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatDay(iso: string): string {
  return dayFormat.format(toDay(iso));
}

/** "11 – 13 Jan 2027", in the order the reader's locale expects. */
export function formatRange(start: string, end: string): string {
  return dayFormat.formatRange(toDay(start), toDay(end));
}

export interface CalendarDay {
  iso: string;
  weekday: string;
  date: number;
  working: boolean;
}

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });

/**
 * Every day from start to end. Empty if the range is incomplete, backwards or over
 * a year. (Typing a year passes through "0002", which would be 700,000 days.)
 */
export function daysBetween(start: string, end: string): CalendarDay[] {
  if (!start || !end || end < start) return [];
  const last = toDay(end);
  const days: CalendarDay[] = [];
  if (last.getTime() - toDay(start).getTime() > 366 * 86_400_000) return days;
  for (const d = toDay(start); d <= last; d.setDate(d.getDate() + 1)) {
    const weekday = d.getDay();
    days.push({
      iso: isoDay(0, d),
      weekday: weekdayFormat.format(d),
      date: d.getDate(),
      working: weekday !== 0 && weekday !== 6, // same Mon–Fri rule as the API
    });
  }
  return days;
}

/** 3 → "3 days", 1 → "1 day", 13.9 → "13.9 days". */
export function formatDays(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return `${rounded} ${rounded === 1 ? "day" : "days"}`;
}

/** What happens to the days of a request that doesn't go ahead. */
export function daysReturned(n: number, whose: "your" | "their"): string {
  return `${n === 1 ? "The day goes" : `The ${formatDays(n)} go`} back to ${whose} balance.`;
}

/** 1 → "1 person". Pass the plural when it isn't just an added "s". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** How long someone has been here: "7 years, 6 months". */
export function formatTenure(hireDate: string): string {
  const from = toDay(hireDate);
  const now = new Date();
  let months = (now.getFullYear() - from.getFullYear()) * 12 + now.getMonth() - from.getMonth();
  if (now.getDate() < from.getDate()) months -= 1;
  if (months < 1) return "less than a month";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && count(years, "year"), rest && count(rest, "month")].filter(Boolean).join(", ");
}

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "today", "yesterday", "5 days ago", "in 3 weeks". */
export function formatRelative(timestamp: string): string {
  const then = new Date(timestamp);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(then) - midnight(new Date())) / 86_400_000);
  if (Math.abs(days) < 14) return relativeFormat.format(days, "day");
  if (Math.abs(days) < 60) return relativeFormat.format(Math.round(days / 7), "week");
  return relativeFormat.format(Math.round(days / 30.4), "month");
}

export const ROLE_LABELS: Record<RBACRole, string> = {
  employee: "Employee",
  manager: "Manager",
  hr_admin: "HR admin",
  super_admin: "Super admin",
};
