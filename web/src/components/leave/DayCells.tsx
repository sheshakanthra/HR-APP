import { cx } from "../ui";

const FILLS = {
  waiting: "bg-accent-2",
  planned:
    "bg-[repeating-linear-gradient(135deg,var(--ember)_0_3px,transparent_3px_6px)] shadow-[inset_0_0_0_1.5px_var(--ember)]",
  left: "bg-accent",
};

/**
 * One square per day of leave: used days are hollow, then days waiting for approval,
 * then the days a request being written would take, then what's left. The numbers are
 * always written out next to it, so screen readers skip the drawing.
 */
export default function DayCells({
  total,
  left,
  waiting,
  planned = 0,
}: {
  total: number;
  left: number;
  waiting: number;
  planned?: number;
}) {
  const used = total - left - waiting;
  const taken = Math.min(planned, left);
  const segments = [
    { kind: "waiting" as const, from: used, to: used + waiting },
    { kind: "planned" as const, from: used + waiting, to: used + waiting + taken },
    { kind: "left" as const, from: used + waiting + taken, to: total },
  ];

  return (
    <div aria-hidden="true" className="grid max-w-[21rem] grid-cols-10 gap-1.5">
      {Array.from({ length: Math.ceil(total) }, (_, day) => (
        <span
          key={day}
          className="relative aspect-square overflow-hidden rounded-[22%] shadow-[inset_0_0_0_1.5px_theme(colors.border-strong/60%)]"
        >
          {segments.map(({ kind, from, to }) => {
            // Balances can be fractional, so a square can be part one thing, part another.
            const start = Math.max(from - day, 0);
            const end = Math.min(to - day, 1);
            return (
              end - start > 0.01 && (
                <span
                  key={kind}
                  className={cx("absolute inset-y-0", FILLS[kind])}
                  style={{ left: `${start * 100}%`, width: `${(end - start) * 100}%` }}
                />
              )
            );
          })}
        </span>
      ))}
    </div>
  );
}

/** What the squares mean. Shown once per page. */
export function DayCellsKey() {
  return (
    <ul aria-hidden="true" className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-fg-soft">
      {[
        { label: "Left", fill: "bg-accent" },
        { label: "Waiting for approval", fill: "bg-accent-2" },
        { label: "Used", fill: "shadow-[inset_0_0_0_1.5px_theme(colors.border-strong/75%)]" },
      ].map(({ label, fill }) => (
        <li key={label} className="flex items-center gap-2">
          <span className={cx("h-3 w-3 rounded-[4px]", fill)} />
          {label}
        </li>
      ))}
    </ul>
  );
}
