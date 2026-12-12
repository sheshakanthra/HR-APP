import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, RefObject } from "react";
import { departmentStyle } from "../../lib/departments";
import { count } from "../../lib/format";
import {
  MAP_RADIUS,
  arcPath,
  branchAt,
  linkPath,
  nearestPerson,
  reportingLine,
  teamOf,
  type OrgLayout,
  type Placed,
} from "../../lib/orgLayout";
import { cx } from "../ui";
import OrgBackdrop from "./OrgBackdrop";
import TraceLine from "./TraceLine";

const RIM = MAP_RADIUS + 18;
const LABEL_PX = 12.5;

/**
 * Everyone in the company on one screen. Whoever is picked has their line to the
 * top lit; pointing at someone else lights theirs too, so you see where they meet.
 */
export default function OrgMap({
  layout,
  picked,
  youId,
  onPick,
  onOpen,
}: {
  layout: OrgLayout;
  picked: Placed;
  youId: number | null;
  onPick: (person: Placed) => void;
  onOpen: (person: Placed) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const size = useWidth(box);
  const hintId = useId();
  const [hovered, setHovered] = useState<Placed | null>(null);

  const shown = hovered ?? picked;
  const line = useMemo(() => reportingLine(shown), [shown]);
  const pickedLine = useMemo(() => reportingLine(picked), [picked]);
  const team = useMemo(() => (shown.parent ? teamOf(layout, shown) : []), [layout, shown]);
  const you = youId === null ? undefined : layout.byId.get(youId);

  // Leaves room around the rim for one line of department names.
  const half = RIM / (1 - (2 * (LABEL_PX + 5)) / size);
  const unit = size / (2 * half); // screen pixels per map unit

  function personAt(e: MouseEvent, reachPx: number): Placed | null {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / unit - half;
    const y = (e.clientY - rect.top) / unit - half;
    if (Math.hypot(x, y) > RIM - 8) return branchAt(layout, x, y)?.lead ?? null;
    return nearestPerson(layout.people, x, y, reachPx / unit);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter") return onOpen(picked);
    const next = step(layout, picked, e.key);
    if (!next) return;
    e.preventDefault();
    setHovered(null);
    onPick(next);
  }

  return (
    <div className="group/map">
      <div
        ref={box}
        role="application"
        aria-label="Org map"
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerMove={(e) => e.pointerType === "mouse" && setHovered(personAt(e, 16))}
        onPointerLeave={() => setHovered(null)}
        onClick={(e) => {
          const person = personAt(e, 26);
          if (person) onPick(person);
        }}
        className={cx(
          "relative aspect-square w-full touch-manipulation select-none rounded-full outline-offset-4",
          hovered && "cursor-pointer"
        )}
      >
        <svg
          viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`}
          className="block h-full w-full"
          aria-hidden="true"
        >
          <OrgBackdrop layout={layout} dimmed={shown.parent !== null} />
          <Rim layout={layout} unit={unit} active={shown.lead ?? shown} />

          <g fill="none" strokeWidth={1.4} opacity={0.8}>
            {team.map((p) => (
              <path
                key={p.node.id}
                d={linkPath(p)}
                className="dept-stroke"
                style={departmentStyle(p.node.department_name)}
              />
            ))}
          </g>
          {team.map((p) => (
            <circle
              key={p.node.id}
              cx={p.x}
              cy={p.y}
              r={p.dot + 0.8}
              className="dept-fill"
              style={departmentStyle(p.node.department_name)}
            />
          ))}

          {/* Stays mounted while hovering, so it doesn't redraw itself afterwards. */}
          <g className={cx("transition-opacity duration-150", hovered && "opacity-40")}>
            <TraceLine key={picked.node.id} line={pickedLine} draw />
          </g>
          {hovered && <TraceLine line={line} draw={false} />}

          {line.slice(1).map((p) => (
            <circle key={p.node.id} cx={p.x} cy={p.y} r={p.dot + 1.5} className="fill-accent" />
          ))}
          {you && you !== shown && (
            <circle
              cx={you.x}
              cy={you.y}
              r={you.dot + 4}
              fill="none"
              strokeWidth={1.8}
              className="stroke-accent"
            />
          )}
          <circle cx={shown.x} cy={shown.y} r={shown.dot + 7} className="fill-accent" opacity={0.25} />
          <circle
            cx={shown.x}
            cy={shown.y}
            r={shown.dot + 2.5}
            strokeWidth={2.5}
            className="fill-fg stroke-bg"
          />
        </svg>

        {you && you !== shown && (
          <MapLabel person={you} half={half} unit={unit} size={size}>
            <span className="text-sm font-semibold text-accent">You</span>
          </MapLabel>
        )}
        <MapLabel person={shown} half={half} unit={unit} size={size} raised>
          <span className="block font-semibold leading-snug">
            {shown.node.first_name} {shown.node.last_name}
            {shown === you && <span className="text-accent"> (you)</span>}
          </span>
          <span className="block text-sm leading-snug text-fg-soft">{shown.node.title}</span>
        </MapLabel>
      </div>

      <p id={hintId} className="mt-3 text-center text-sm text-muted">
        Pick anyone to light their line to the top.
        {/* Takes up room only once the keyboard is in use. */}
        <span className="hidden group-has-[:focus-visible]/map:block">
          Up for their manager, down for their team, left and right around the ring, Enter for their
          profile.
        </span>
      </p>
      <p aria-live="polite" className="sr-only">
        {describe(picked)}
      </p>
    </div>
  );
}

function describe({ node, parent, teamSize }: Placed): string {
  const manager = parent ? ` Reports to ${parent.node.first_name} ${parent.node.last_name}.` : "";
  const team = teamSize > 0 ? ` ${count(teamSize, "person", "people")} in their team.` : "";
  return `${node.first_name} ${node.last_name}, ${node.title}.${manager}${team}`;
}

/** Where an arrow key leads: up and down the line, or around the ring. */
function step(layout: OrgLayout, from: Placed, key: string): Placed | null | undefined {
  switch (key) {
    case "ArrowUp":
      return from.parent;
    case "ArrowDown":
      return layout.byId.get(from.node.reports[0]?.id);
    case "ArrowLeft":
    case "ArrowRight": {
      const ring = layout.people.filter((p) => p.depth === from.depth);
      const offset = key === "ArrowRight" ? 1 : ring.length - 1;
      return ring[(ring.indexOf(from) + offset) % ring.length];
    }
    case "Home":
      return layout.people[0];
    default:
      return null;
  }
}

/** The department slices around the edge, named where there's room. */
function Rim({ layout, unit, active }: { layout: OrgLayout; unit: number; active: Placed }) {
  const id = useId();
  const fontSize = LABEL_PX / unit;

  return (
    <g>
      {layout.branches.map(({ department, from, to }, i) => {
        const name = department ?? "No department";
        const isActive = active.node.department_name === department;
        // Names along the bottom run the other way, so they are never upside down.
        const flipped = Math.sin((from + to) / 2) > 0;
        const radius = RIM + (flipped ? fontSize * 1.06 : fontSize * 0.42);
        const fits = (to - from) * radius * unit > name.length * 6.9 + 4;
        return (
          <g key={name} style={departmentStyle(department)}>
            <path
              d={arcPath(MAP_RADIUS + 13, from, to)}
              fill="none"
              strokeWidth={isActive ? 5 : 3}
              strokeLinecap="round"
              opacity={isActive ? 1 : 0.6}
              className="dept-stroke transition-opacity duration-150"
            />
            {fits && (
              <>
                <path id={`${id}${i}`} d={arcPath(radius, from, to, flipped)} fill="none" />
                <text fontSize={fontSize} className="dept-text font-medium" textAnchor="middle">
                  <textPath href={`#${id}${i}`} startOffset="50%">
                    {name}
                  </textPath>
                </text>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** Text beside a person on the map. Slides sideways near the edges so it stays in view. */
function MapLabel({
  person,
  half,
  unit,
  size,
  raised = false,
  children,
}: {
  person: Placed;
  half: number;
  unit: number;
  size: number;
  raised?: boolean;
  children: React.ReactNode;
}) {
  const left = (person.x + half) * unit;
  const top = (person.y + half) * unit;
  const gap = (person.dot + 9) * unit + 2;
  const above = person.y <= 0; // away from the centre, so it never covers their own line

  return (
    <div
      className={cx(
        "pointer-events-none absolute whitespace-nowrap",
        raised && "z-10 rounded-control bg-surface-3/95 px-3 py-1.5 shadow-pop"
      )}
      style={{
        left,
        top: above ? top - gap : top + gap,
        transform: `translate(${(-left / size) * 100}%, ${above ? "-100%" : "0"})`,
      }}
    >
      {children}
    </div>
  );
}

function useWidth(ref: RefObject<HTMLElement>): number {
  const [width, setWidth] = useState(640);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
