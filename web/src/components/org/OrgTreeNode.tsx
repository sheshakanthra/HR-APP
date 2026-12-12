import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import type { OrgNode } from "../../lib/types";
import { count } from "../../lib/format";
import { inferTier, TIER_STYLES } from "../../lib/orgTiers";
import { Avatar, cx } from "../ui";
import { personAnchor, type BranchProps } from "./OrgList";

const LINE = "absolute border-border-strong/70";

/** One person's card, with their team laid out beneath it when open. */
export default function OrgTreeNode({
  node,
  depth,
  ...branch
}: { node: OrgNode; depth: number } & BranchProps) {
  const { open, onToggle, pickedId, youId } = branch;
  const style = TIER_STYLES[inferTier(node.title, depth)];
  const name = `${node.first_name} ${node.last_name}`;
  const team = node.reports.length;
  const isOpen = team > 0 && open.has(node.id);
  const last = team - 1;

  return (
    <div className="flex flex-col items-center">
      <div
        id={personAnchor(node.id)}
        className={cx(
          "overflow-hidden rounded-panel bg-surface-2 shadow-stage",
          style.width,
          node.id === pickedId && "outline outline-2 outline-offset-2 outline-accent"
        )}
      >
        <Link
          to={`/directory/${node.id}`}
          className={cx(
            "flex items-center gap-2.5 outline-offset-[-3px] transition-colors duration-150 hover:bg-surface-3",
            style.padding
          )}
        >
          <Avatar
            first={node.first_name}
            last={node.last_name}
            department={node.department_name}
            you={node.id === youId}
            size={style.avatar}
          />
          <span className="min-w-0">
            <span className={cx("block truncate leading-snug", style.name)}>{name}</span>
            <span className="block truncate text-[0.8125rem] leading-snug text-muted" title={node.title}>
              {node.title}
            </span>
          </span>
        </Link>
        {team > 0 && (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`${name}'s team, ${count(team, "report")}`}
            onClick={() => onToggle(node.id)}
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 border-t border-border text-sm font-medium text-fg-soft outline-offset-[-3px] transition-colors duration-150 hover:bg-surface-3 hover:text-fg fine:min-h-9"
          >
            {count(team, "report")}
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={cx("transition-transform duration-200 ease-glide", isOpen && "rotate-180")}
            />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="relative animate-fade-in pt-6">
          <span aria-hidden="true" className={cx(LINE, "left-1/2 top-0 h-6 border-l")} />
          <ul className="flex items-start">
            {node.reports.map((report, i) => (
              // Each half of the crossbar belongs to a report, so it always ends
              // exactly above the first and last card, whatever their widths.
              <li key={report.id} className="relative flex justify-center px-2 pt-6">
                {i > 0 && <span aria-hidden="true" className={cx(LINE, "left-0 right-1/2 top-0 border-t")} />}
                {i < last && <span aria-hidden="true" className={cx(LINE, "left-1/2 right-0 top-0 border-t")} />}
                <span aria-hidden="true" className={cx(LINE, "left-1/2 top-0 h-6 border-l")} />
                <OrgTreeNode node={report} depth={depth + 1} {...branch} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
