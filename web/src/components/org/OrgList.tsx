import { ChevronRight, Users } from "lucide-react";
import { Link } from "react-router-dom";
import type { OrgNode } from "../../lib/types";
import { Avatar, cx } from "../ui";

export interface BranchProps {
  /** People whose teams are open. */
  open: Set<number>;
  onToggle: (id: number) => void;
  pickedId: number | null;
  youId: number | null;
}

/** Gives the page something to scroll to after someone is found by name. */
export const personAnchor = (id: number) => `person-${id}`;

/** The reporting tree as nested lists. The plainest view, and the one that reads best aloud. */
export default function OrgList({ nodes, ...branch }: { nodes: OrgNode[] } & BranchProps) {
  return (
    <ul>
      {nodes.map((node) => (
        <Person key={node.id} node={node} {...branch} />
      ))}
    </ul>
  );
}

function Person({ node, ...branch }: { node: OrgNode } & BranchProps) {
  const { open, onToggle, pickedId, youId } = branch;
  const name = `${node.first_name} ${node.last_name}`;
  const hasTeam = node.reports.length > 0;
  const isOpen = hasTeam && open.has(node.id);

  return (
    <li className="relative">
      <div id={personAnchor(node.id)} className="flex scroll-my-24 items-center">
        {hasTeam ? (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`${name}'s team`}
            onClick={() => onToggle(node.id)}
            // The ::before widens the 36px column to a 44px target without deepening the indent.
            className="relative grid h-11 w-9 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors before:absolute before:inset-y-0 before:-left-2 before:right-0 hover:text-fg"
          >
            <ChevronRight
              size={17}
              aria-hidden="true"
              className={cx("transition-transform duration-200 ease-glide", isOpen && "rotate-90")}
            />
          </button>
        ) : (
          <span className="w-9 shrink-0" />
        )}
        <Link
          to={`/directory/${node.id}`}
          className={cx(
            "flex min-w-0 flex-1 items-center gap-3 rounded-control py-1.5 pl-1.5 pr-3 transition-colors duration-150 hover:bg-surface-2",
            node.id === pickedId && "bg-surface-2 shadow-stage"
          )}
        >
          <Avatar
            first={node.first_name}
            last={node.last_name}
            department={node.department_name}
            you={node.id === youId}
            size="sm"
          />
          <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
            <span className="block truncate font-medium sm:shrink-0">
              {name}
              {node.id === youId && <span className="text-accent"> (you)</span>}
            </span>
            <span className="block truncate text-sm text-muted">{node.title}</span>
          </span>
          {hasTeam && (
            // Names need the width on phones, so there the word gives way to an icon.
            <span className="flex shrink-0 items-center gap-1 text-sm tabular-nums text-muted">
              <Users size={14} aria-hidden="true" className="sm:hidden" />
              {node.reports.length}
              <span className="max-sm:sr-only">{node.reports.length === 1 ? "report" : "reports"}</span>
            </span>
          )}
        </Link>
      </div>
      {isOpen && (
        // The guide runs down from the middle of the chevron above it.
        <ul className="ml-[1.0625rem] animate-fade-in border-l border-border pl-2 sm:pl-4">
          {node.reports.map((report) => (
            <Person key={report.id} node={report} {...branch} />
          ))}
        </ul>
      )}
    </li>
  );
}
