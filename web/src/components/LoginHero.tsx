import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { MAP_RADIUS, layoutOrg, nearestPerson, polar, reportingLine } from "../lib/orgLayout";
import type { OrgNode } from "../lib/types";
import OrgBackdrop from "./org/OrgBackdrop";
import TraceLine from "./org/TraceLine";
import SageMark from "./SageMark";
import { cx } from "./ui";

// A made-up company: nothing about the real one may show before someone signs in.
// Each number is one person, and how many people report to them.
const DEPARTMENTS: Array<[name: string, teams: number[]]> = [
  ["Customer Success", [5, 4, 0, 6]],
  ["Design", [3, 0, 4]],
  ["Engineering", [6, 5, 7, 4, 6]],
  ["Finance", [3, 0, 4]],
  ["Legal", [2, 0, 3]],
  ["Marketing", [4, 5, 0, 3]],
  ["People & HR", [3, 4, 0]],
  ["Product", [4, 5, 3]],
  ["Sales", [6, 5, 0, 7]],
];

let nextId = 0;
const person = (department_name: string | null, reports: OrgNode[]): OrgNode => ({
  id: nextId++,
  first_name: "",
  last_name: "",
  title: "",
  department_name,
  reports,
});

const COMPANY = layoutOrg([
  person(
    null,
    DEPARTMENTS.map(([name, teams]) =>
      person(
        name,
        teams.map((size) => person(name, Array.from({ length: size }, () => person(name, []))))
      )
    )
  ),
]);
const EDGE = COMPANY.people.filter((p) => p.depth === 3);
// Just below three o'clock: in view on phones, where only that quarter shows.
const start = polar(0.2, MAP_RADIUS);
const FIRST = nearestPerson(EDGE, start.x, start.y, MAP_RADIUS) ?? EDGE[0];
const VIEW = 440;

/** A company lit by one line at a time. Follows the pointer, and keeps moving while `busy`. */
export default function LoginHero({ busy, className }: { busy: boolean; className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const [lit, setLit] = useState(FIRST);

  useEffect(() => {
    if (!busy) return;
    // Steps around the edge, never landing near the last one.
    const timer = setInterval(
      () => setLit((p) => EDGE[(EDGE.indexOf(p) + 31) % EDGE.length]),
      620
    );
    return () => clearInterval(timer);
  }, [busy]);

  function onPointerMove(e: PointerEvent) {
    const rect = svg.current?.getBoundingClientRect();
    if (busy || !rect) return;
    const scale = (2 * VIEW) / rect.width;
    const x = (e.clientX - rect.left) * scale - VIEW;
    const y = (e.clientY - rect.top) * scale - VIEW;
    const near = nearestPerson(EDGE, x, y, 70);
    if (near) setLit(near);
  }

  return (
    <div aria-hidden="true" onPointerMove={onPointerMove} className={cx("grid place-items-center", className)}>
      <svg
        ref={svg}
        viewBox={`${-VIEW} ${-VIEW} ${2 * VIEW} ${2 * VIEW}`}
        className="col-start-1 row-start-1 aspect-square w-full"
      >
        <defs>
          <radialGradient id="hero-glow">
            <stop offset="0" className="[stop-color:theme(colors.accent)]" stopOpacity="0.2" />
            <stop offset="1" className="[stop-color:theme(colors.accent)]" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r={230} fill="url(#hero-glow)" />
        <OrgBackdrop layout={COMPANY} dimmed={false} />
        <TraceLine key={lit.node.id} line={reportingLine(lit)} draw />
        {reportingLine(lit)
          .slice(0, -1)
          .map((p) => (
            <circle key={p.node.id} cx={p.x} cy={p.y} r={p.dot + 2} className="fill-accent" />
          ))}
        <circle r={40} className="fill-bg stroke-accent" strokeWidth={2} />
      </svg>
      <SageMark size={34} className="col-start-1 row-start-1" />
    </div>
  );
}
