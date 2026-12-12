import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ListTree, Network, Orbit, Users } from "lucide-react";
import { useAuth } from "../lib/auth";
import { count } from "../lib/format";
import { layoutOrg, reportingLine, type OrgLayout, type Placed } from "../lib/orgLayout";
import { useOrgChart } from "../lib/queries";
import type { OrgNode } from "../lib/types";
import OrgList, { personAnchor, type BranchProps } from "../components/org/OrgList";
import OrgMap from "../components/org/OrgMap";
import OrgTreeNode from "../components/org/OrgTreeNode";
import PersonFinder from "../components/org/PersonFinder";
import PersonPanel from "../components/org/PersonPanel";
import {
  Button,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  Segmented,
  Skeleton,
} from "../components/ui";

const VIEWS = [
  { value: "map" as const, label: "Map", icon: Orbit },
  { value: "list" as const, label: "List", icon: ListTree },
  { value: "chart" as const, label: "Chart", icon: Network },
];
type View = (typeof VIEWS)[number]["value"];

// Fits the map in the window without scrolling, on screens big enough for that.
const MAP_WIDTH = "mx-auto w-full lg:max-w-[max(30rem,calc(100dvh-14rem))]";

export default function OrgChartPage() {
  const { data: roots, error, refetch } = useOrgChart();
  const layout = useMemo(() => roots && layoutOrg(roots), [roots]);

  if (roots && layout && roots.length > 0) return <Explorer roots={roots} layout={layout} />;
  return (
    <>
      <PageHeader title="Org chart" />
      {error ? (
        <ErrorState title="The org chart didn't load" error={error} onRetry={() => void refetch()} />
      ) : roots ? (
        <EmptyState icon={Users} title="Nobody is in the org chart yet">
          People appear here once HR adds them to the directory.
        </EmptyState>
      ) : (
        <Loading label="Loading the org chart" className={MAP_WIDTH}>
          <Skeleton className="aspect-square w-full rounded-full opacity-40" />
        </Loading>
      )}
    </>
  );
}

function Explorer({ roots, layout }: { roots: OrgNode[]; layout: OrgLayout }) {
  const { me } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const youId = me?.employee?.id ?? null;
  const view: View = VIEWS.find((v) => v.value === params.get("view"))?.value ?? "map";
  // Someone the URL asks for, else you, else whoever runs the company.
  const asked = layout.byId.get(Number(params.get("person")));
  const picked = asked ?? layout.byId.get(youId ?? NaN) ?? layout.people[0];
  const people = useMemo(() => layout.people.map((p) => p.node), [layout]);
  const departments = new Set(people.map((p) => p.department_name).filter(Boolean)).size;

  // Kept in the URL so a view can be shared, but without filling up the Back button.
  function set(key: string, value: string) {
    setParams(
      (current) => {
        current.set(key, value);
        return current;
      },
      { replace: true }
    );
  }
  const pick = (person: OrgNode) => set("person", String(person.id));

  return (
    <>
      <PageHeader
        title="Org chart"
        meta={`${count(people.length, "person", "people")} in ${count(departments, "department")}`}
      >
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <PersonFinder people={people} onPick={pick} className="sm:w-60" />
          <Segmented label="View" value={view} onChange={(v) => set("view", v)} options={VIEWS} />
        </div>
      </PageHeader>

      {view === "map" ? (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
          <div className={MAP_WIDTH}>
            <OrgMap
              layout={layout}
              picked={picked}
              youId={youId}
              onPick={(p) => pick(p.node)}
              onOpen={(p) => navigate(`/directory/${p.node.id}`)}
            />
          </div>
          <PersonPanel person={picked} youId={youId} onPick={pick} />
        </div>
      ) : (
        <Tree key={view} view={view} roots={roots} picked={picked} asked={asked} youId={youId} />
      )}
    </>
  );
}

const managersOf = (person: Placed) =>
  reportingLine(person)
    .slice(1)
    .map((p) => p.node.id);

/** The list and the chart: same tree, same open branches, drawn two ways. */
function Tree({
  view,
  roots,
  picked,
  asked,
  youId,
}: {
  view: "list" | "chart";
  roots: OrgNode[];
  picked: Placed;
  asked: Placed | undefined;
  youId: number | null;
}) {
  // The list opens down to you. In the chart that would spread the top of the
  // company far apart, so it waits until someone is asked for.
  const [open, setOpen] = useState(
    () => new Set([...roots.map((r) => r.id), ...(view === "list" || asked ? managersOf(picked) : [])])
  );

  // Someone new was asked for: open everything above them so they're on the page.
  const [revealed, setRevealed] = useState(asked);
  if (asked !== revealed) {
    setRevealed(asked);
    if (asked) setOpen(new Set([...open, ...managersOf(asked)]));
  }

  const rootId = roots[0].id;
  const targetId = asked?.node.id ?? (view === "chart" ? rootId : undefined);
  useEffect(() => {
    if (targetId === undefined) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(personAnchor(targetId))?.scrollIntoView({
      behavior: targetId === rootId || calm ? "auto" : "smooth",
      block: targetId === rootId ? "nearest" : "center",
      inline: "center",
    });
  }, [targetId, rootId]);

  function toggle(id: number) {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  }

  function openAll() {
    const ids = new Set<number>();
    const visit = (node: OrgNode) => {
      if (node.reports.length > 0) ids.add(node.id);
      node.reports.forEach(visit);
    };
    roots.forEach(visit);
    setOpen(ids);
  }

  const branch: BranchProps = { open, onToggle: toggle, pickedId: picked.node.id, youId };

  return (
    <>
      <div className="-ml-4 mb-3 flex">
        {view === "list" && (
          <Button variant="quiet" onClick={openAll}>
            Open all teams
          </Button>
        )}
        <Button variant="quiet" onClick={() => setOpen(new Set(roots.map((r) => r.id)))}>
          Close all teams
        </Button>
      </div>
      {view === "list" ? (
        <OrgList nodes={roots} {...branch} />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Chart, scrolls sideways"
          className="-mx-4 flex-1 overflow-x-auto px-4 pb-6 pt-1 sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10"
        >
          <div className="mx-auto flex w-max gap-10 px-2">
            {roots.map((root) => (
              <OrgTreeNode key={root.id} node={root} depth={0} {...branch} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
