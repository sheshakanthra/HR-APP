import { linkPath, type Placed } from "../../lib/orgLayout";

/**
 * Sage's signature: the lit line from a person up to the top of the company.
 * `line` starts at the person. With `draw`, it runs upwards one step at a time.
 */
export default function TraceLine({ line, draw }: { line: Placed[]; draw: boolean }) {
  return (
    <g fill="none" strokeLinecap="round">
      {line.map((p, i) => {
        if (!p.parent) return null;
        const step = {
          d: linkPath(p),
          pathLength: 1,
          strokeDasharray: 1,
          className: draw ? "animate-trace stroke-accent" : "stroke-accent",
          style: draw ? { animationDelay: `${i * 150}ms` } : undefined,
        };
        return (
          <g key={p.node.id}>
            <path {...step} strokeWidth={9} opacity={0.16} />
            <path {...step} strokeWidth={2.5} />
          </g>
        );
      })}
    </g>
  );
}
