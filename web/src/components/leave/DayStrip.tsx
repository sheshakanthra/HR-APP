import { daysBetween } from "../../lib/format";
import { cx } from "../ui";

/** The calendar days a request covers. Weekends are there but dimmed: they don't count. */
export default function DayStrip({ start, end }: { start: string; end: string }) {
  const days = daysBetween(start, end);
  if (days.length === 0 || days.length > 31) return null;

  return (
    <ol aria-hidden="true" className="flex flex-wrap gap-1">
      {days.map((d) => (
        <li
          key={d.iso}
          className={cx(
            "flex h-12 w-9 flex-col items-center justify-center rounded-lg leading-tight tabular-nums",
            d.working ? "bg-accent-2/15 font-semibold text-accent-2" : "text-muted"
          )}
        >
          <span className="text-xs font-medium">{d.weekday}</span>
          {d.date}
        </li>
      ))}
    </ol>
  );
}
