import { Link } from "react-router-dom";
import { count } from "../../lib/format";
import { reportingLine, type Placed } from "../../lib/orgLayout";
import type { OrgNode } from "../../lib/types";
import { Avatar, Card, SectionTitle, buttonClass, cx } from "../ui";

/** Everything the map knows about whoever is picked. Names here move the map. */
export default function PersonPanel({
  person,
  youId,
  onPick,
}: {
  person: Placed;
  youId: number | null;
  onPick: (person: OrgNode) => void;
}) {
  const { node, teamSize } = person;
  const line = reportingLine(person).reverse();
  const team = node.reports.length;

  return (
    <Card className="p-5 lg:p-6">
      <div className="flex items-center gap-3.5">
        <Avatar
          first={node.first_name}
          last={node.last_name}
          department={node.department_name}
          you={node.id === youId}
        />
        <div className="min-w-0">
          <SectionTitle>
            {node.first_name} {node.last_name}
          </SectionTitle>
          <p className="text-fg-soft">{node.title}</p>
        </div>
      </div>
      <Link to={`/directory/${node.id}`} className={buttonClass("primary", "mt-5 w-full")}>
        View profile
      </Link>

      {line.length > 1 && (
        <section className="mt-7">
          <h3 className="font-semibold">Line to the top</h3>
          <ol className="relative mt-2">
            {/* The same lit line as on the map, stood upright. */}
            <span
              aria-hidden="true"
              className="absolute bottom-6 left-[0.6875rem] top-6 w-0.5 rounded-full bg-accent shadow-[0_0_12px_1px] shadow-accent/40"
            />
            {line.map((p) => {
              const current = p === person;
              return (
                <li key={p.node.id}>
                  <button
                    type="button"
                    aria-current={current || undefined}
                    onClick={() => onPick(p.node)}
                    className="relative flex min-h-12 w-full cursor-pointer items-center gap-3.5 rounded-control pr-2 text-left transition-colors hover:bg-surface-3"
                  >
                    <span
                      aria-hidden="true"
                      className={cx(
                        "ml-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-surface-2",
                        current ? "bg-fg" : "bg-accent"
                      )}
                    />
                    <span className="min-w-0 leading-snug">
                      <span className="block truncate font-medium">
                        {p.node.first_name} {p.node.last_name}
                      </span>
                      <span className="block truncate text-sm text-muted">{p.node.title}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {team > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold">
            {count(team, "direct report")}
            {teamSize > team && (
              <span className="font-normal text-muted"> and {teamSize - team} below them</span>
            )}
          </h3>
          <ul className="-mx-2 mt-2 max-h-72 overflow-y-auto">
            {node.reports.map((report) => (
              <li key={report.id}>
                <button
                  type="button"
                  onClick={() => onPick(report)}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-control px-2 text-left transition-colors hover:bg-surface-3"
                >
                  <Avatar
                    first={report.first_name}
                    last={report.last_name}
                    department={report.department_name}
                    you={report.id === youId}
                    size="sm"
                  />
                  <span className="min-w-0 leading-snug">
                    <span className="block truncate font-medium">
                      {report.first_name} {report.last_name}
                    </span>
                    <span className="block truncate text-sm text-muted">{report.title}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}
