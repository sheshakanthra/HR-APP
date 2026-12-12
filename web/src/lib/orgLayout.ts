import type { OrgNode } from "./types";

/** A person placed on the radial org map. The centre is (0, 0). */
export interface Placed {
  node: OrgNode;
  parent: Placed | null;
  /** Whoever leads this person's branch of the company. Null at the centre. */
  lead: Placed | null;
  depth: number;
  angle: number;
  /** Distance from the centre. */
  ring: number;
  x: number;
  y: number;
  /** Radius to draw the person at. */
  dot: number;
  /** Everyone below them, at any depth. */
  teamSize: number;
}

/** One department's slice of the map, and who leads it. */
export interface Branch {
  department: string | null;
  lead: Placed;
  from: number;
  to: number;
}

export interface OrgLayout {
  /** Everyone, each person followed by their team. */
  people: Placed[];
  byId: Map<number, Placed>;
  rings: number[];
  branches: Branch[];
}

/** Radius of the outermost ring, in map units. */
export const MAP_RADIUS = 420;

const TOP = -Math.PI / 2;
const BRANCH_GAP = 0.035; // radians between neighbouring branches

export function polar(angle: number, distance: number) {
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
}

function levelsBelow(node: OrgNode): number {
  return node.reports.length === 0 ? 0 : 1 + Math.max(...node.reports.map(levelsBelow));
}

function countBelow(node: OrgNode): number {
  return node.reports.reduce((sum, r) => sum + 1 + countBelow(r), 0);
}

function byBranchName(a: OrgNode, b: OrgNode): number {
  return (
    (a.department_name ?? "").localeCompare(b.department_name ?? "") ||
    b.reports.length - a.reports.length
  );
}

/**
 * Lays the reporting tree out in rings: one ring per level, one slice per branch,
 * branches in alphabetical order clockwise from the top. Slices are sized by how
 * much room their people need, so everyone ends up the same distance apart.
 */
export function layoutOrg(roots: OrgNode[]): OrgLayout {
  const people: Placed[] = [];
  const branches: Branch[] = [];
  // Normally one person sits at the centre. With several top-level people the
  // centre stays empty and they form the first ring.
  const single = roots.length === 1;
  const leads = [...(single ? roots[0].reports : roots)].sort(byBranchName);
  const levels = Math.max(1, 1 + Math.max(0, ...leads.map(levelsBelow)));
  // Rings bunch up towards the edge, where a level holds fewer people per slice.
  const ringAt = (depth: number) => MAP_RADIUS * (1 - (1 - depth / levels) ** 1.35);

  const weights = new Map<OrgNode, number>();
  function weigh(node: OrgNode, depth: number): number {
    const own = (node.reports.length > 0 ? 1.6 : 1) / ringAt(depth);
    const team = node.reports.reduce((sum, r) => sum + weigh(r, depth + 1), 0);
    const weight = Math.max(own, team);
    weights.set(node, weight);
    return weight;
  }
  const total = leads.reduce((sum, lead) => sum + weigh(lead, 1), 0);
  const gaps = leads.length > 1 ? BRANCH_GAP * leads.length : 0;
  const spread = total > 0 ? (2 * Math.PI - gaps) / total : 0;
  // `spread` is also the arc, in map units, between two neighbours on any ring.
  const dot = Math.min(4.6, Math.max(1.4, spread * 0.4));

  function place(
    node: OrgNode,
    parent: Placed | null,
    lead: Placed | null,
    depth: number,
    start: number
  ): Placed {
    const ring = ringAt(depth);
    const angle = start + ((weights.get(node) ?? 0) * spread) / 2;
    const teamSize = countBelow(node);
    const placed: Placed = {
      node,
      parent,
      lead,
      depth,
      angle,
      ring,
      ...polar(angle, ring),
      dot: teamSize > 0 ? Math.min(10, dot * (1.35 + Math.log2(1 + teamSize) * 0.14)) : dot,
      teamSize,
    };
    people.push(placed);
    let cursor = start;
    for (const report of node.reports) {
      place(report, placed, lead ?? placed, depth + 1, cursor);
      cursor += (weights.get(report) ?? 0) * spread;
    }
    return placed;
  }

  let centre: Placed | null = null;
  if (single) {
    centre = {
      node: roots[0],
      parent: null,
      lead: null,
      depth: 0,
      angle: TOP,
      ring: 0,
      x: 0,
      y: 0,
      dot: 15,
      teamSize: countBelow(roots[0]),
    };
    people.push(centre);
  }

  let cursor = TOP;
  for (const lead of leads) {
    const width = (weights.get(lead) ?? 0) * spread;
    const placed = place(lead, centre, null, 1, cursor);
    const last = branches[branches.length - 1];
    // Neighbours from the same department share one slice, under the larger team's lead.
    if (last && last.department === lead.department_name) last.to = cursor + width;
    else branches.push({ department: lead.department_name, lead: placed, from: cursor, to: cursor + width });
    cursor += width + BRANCH_GAP;
  }

  return {
    people,
    byId: new Map(people.map((p) => [p.node.id, p])),
    rings: Array.from({ length: levels }, (_, i) => ringAt(i + 1)),
    branches,
  };
}

/** The curve from a manager out to one of their reports. */
export function linkPath(report: Placed): string {
  const manager = report.parent;
  if (!manager) return "";
  const middle = (manager.ring + report.ring) / 2;
  const a = polar(manager.ring === 0 ? report.angle : manager.angle, middle);
  const b = polar(report.angle, middle);
  const n = (v: number) => v.toFixed(1);
  return `M${n(manager.x)} ${n(manager.y)}C${n(a.x)} ${n(a.y)} ${n(b.x)} ${n(b.y)} ${n(report.x)} ${n(report.y)}`;
}

/** This person, their manager, and so on up to the top. */
export function reportingLine(person: Placed): Placed[] {
  const line = [person];
  while (line[line.length - 1].parent) line.push(line[line.length - 1].parent as Placed);
  return line;
}

/** An arc around the centre. `reverse` runs it anticlockwise, so text on it reads left to right. */
export function arcPath(radius: number, from: number, to: number, reverse = false): string {
  const [a, b] = reverse ? [polar(to, radius), polar(from, radius)] : [polar(from, radius), polar(to, radius)];
  const large = to - from > Math.PI ? 1 : 0;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}A${radius} ${radius} 0 ${large} ${reverse ? 0 : 1} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** Everyone below a person, at any depth. */
export function teamOf(layout: OrgLayout, person: Placed): Placed[] {
  const start = layout.people.indexOf(person) + 1;
  return layout.people.slice(start, start + person.teamSize);
}

/** The branch that a direction from the centre points at. */
export function branchAt(layout: OrgLayout, x: number, y: number): Branch | undefined {
  const raw = Math.atan2(y, x);
  const angle = raw < TOP ? raw + 2 * Math.PI : raw;
  return layout.branches.find((b) => angle >= b.from && angle <= b.to);
}

/** The person closest to a point, if any is within `reach`. */
export function nearestPerson(people: Placed[], x: number, y: number, reach: number): Placed | null {
  let best: Placed | null = null;
  let bestDistance = reach * reach;
  for (const p of people) {
    const distance = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (distance < bestDistance) {
      best = p;
      bestDistance = distance;
    }
  }
  return best;
}
