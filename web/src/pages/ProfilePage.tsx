import type { ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, LockKeyhole, Mail, Network, UserX } from "lucide-react";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { unsaidDepartment } from "../lib/departments";
import { count, formatDay, formatTenure } from "../lib/format";
import { useProfile } from "../lib/queries";
import type { EmployeeProfile, EmployeeSearchPage, OrgNode } from "../lib/types";
import { useCopyEmail } from "../lib/useCopyEmail";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Loading,
  ROW,
  ROW_LINK,
  SectionTitle,
  Skeleton,
  Tag,
  buttonClass,
  cx,
  usePageTitle,
} from "../components/ui";

const STATUS_LABELS: Record<string, string> = {
  active: "Working",
  on_leave: "On leave",
  terminated: "No longer works here",
};

export default function ProfilePage() {
  const id = Number(useParams().id);
  // The directory hands over its filters, so this link returns to the same results.
  const { state } = useLocation();
  return (
    <>
      <Link
        to={`/directory${state?.directory ?? ""}`}
        className="mb-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-control pr-3 font-medium text-muted transition-colors duration-150 hover:text-fg fine:min-h-10"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Directory
      </Link>
      {Number.isInteger(id) && id > 0 ? <Profile key={id} id={id} /> : <NoSuchPerson />}
    </>
  );
}

function Profile({ id }: { id: number }) {
  const { data, error, refetch } = useProfile(id);
  const known = findLoaded(useQueryClient(), id);

  if (data) return <FullRecord person={data} />;
  if (!error) return <ProfileSkeleton known={known} />;
  if (error instanceof ApiError && error.status === 404) return <NoSuchPerson />;
  if (error instanceof ApiError && error.status === 403) return <ContactCard id={id} known={known} />;
  return (
    <ErrorState
      isPage
      title="This profile didn't load"
      error={error}
      onRetry={() => void refetch()}
    />
  );
}

// ---- The whole record: you, your reports, or anyone if you're HR ----

function FullRecord({ person }: { person: EmployeeProfile }) {
  return (
    <>
      <Heading person={person} />
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
        <section aria-labelledby="details">
          <SectionTitle id="details">Details</SectionTitle>
          <dl className="mt-3 border-t border-border">
            <Fact label="Email">
              {/* If it has to break, it breaks before the @ instead of mid-word. */}
              {person.work_email.split("@")[0]}
              <wbr />@{person.work_email.split("@")[1]}
            </Fact>
            <Fact label="Department">{person.department_name ?? "None"}</Fact>
            <Fact label="Location">{person.location || "Not recorded"}</Fact>
            <Fact label="Joined">
              {formatDay(person.hire_date)}
              <span className="block text-muted">{formatTenure(person.hire_date)} here</span>
            </Fact>
            <Fact label="Status">
              {STATUS_LABELS[person.employment_status] ?? person.employment_status}
            </Fact>
          </dl>
        </section>
        <Reporting person={person} />
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-4 border-b border-border py-3.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

/** Manager, then this person, then their reports, joined by the same line the org map lights. */
function Reporting({ person }: { person: EmployeeProfile }) {
  const { me } = useAuth();
  const { state } = useLocation();
  const { manager, direct_reports: reports } = person;

  return (
    <section aria-labelledby="reporting">
      <SectionTitle id="reporting">Reporting line</SectionTitle>
      <div className="mt-4">
        {manager ? (
          <div className={cx(ROW, "flex items-center gap-3.5 py-2.5")}>
            <Avatar first={manager.first_name} last={manager.last_name} />
            <div className="min-w-0 leading-snug">
              <Link
                to={`/directory/${manager.id}`}
                state={state}
                className={cx("block truncate font-semibold", ROW_LINK)}
              >
                {manager.first_name} {manager.last_name}
              </Link>
              <p className="truncate text-muted">{manager.title}</p>
            </div>
          </div>
        ) : (
          <p className="pb-1 text-muted">Reports to nobody: the top of the company.</p>
        )}

        {/* The lines reach into the rows above and below, so they touch what they join. */}
        {manager && (
          <span
            aria-hidden="true"
            className="-mb-5 -mt-2.5 ml-[1.3125rem] block h-14 w-0.5 bg-accent shadow-[0_0_12px_1px] shadow-accent/40"
          />
        )}

        <div className="relative flex items-center gap-3.5 py-2.5">
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center">
            <span className="h-3.5 w-3.5 rounded-full bg-accent shadow-[0_0_16px_3px] shadow-accent/50" />
          </span>
          <p className="font-semibold">
            {person.first_name} {person.last_name}
          </p>
        </div>

        {reports.length > 0 ? (
          <>
            <div className="relative -mt-5 pb-1 pl-[3.625rem] pt-7 text-muted">
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-[1.3125rem] top-0 w-0.5 bg-border-strong/70"
              />
              {count(reports.length, "direct report")}
            </div>
            <ul>
              {reports.map((r) => (
                <li key={r.id} className={cx(ROW, "flex items-center gap-3.5 py-2.5")}>
                  <Avatar first={r.first_name} last={r.last_name} department={r.department_name} />
                  <div className="min-w-0 leading-snug">
                    <Link
                      to={`/directory/${r.id}`}
                      state={state}
                      className={cx("block truncate font-semibold", ROW_LINK)}
                    >
                      {r.first_name} {r.last_name}
                    </Link>
                    <p className="truncate text-muted">{r.title}</p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="pl-[3.625rem] text-muted">
            Nobody reports to {me?.employee?.id === person.id ? "you" : person.first_name}.
          </p>
        )}
      </div>
    </section>
  );
}

// ---- Everyone else: only what the directory and the org chart already show ----

interface Contact {
  id: number;
  first_name: string;
  last_name: string;
  title: string;
  department_name: string | null;
  work_email?: string;
}

/** Looks through pages already loaded in this session. Nothing extra is requested. */
function findLoaded(queryClient: QueryClient, id: number): Contact | null {
  const lists = queryClient.getQueriesData<EmployeeSearchPage>({ queryKey: ["employees"] });
  for (const [, list] of lists) {
    const card = list?.items.find((p) => p.id === id);
    if (card) return card;
  }
  const inTree = (nodes: OrgNode[]): OrgNode | null => {
    for (const node of nodes) {
      const hit = node.id === id ? node : inTree(node.reports);
      if (hit) return hit;
    }
    return null;
  };
  return inTree(queryClient.getQueryData<OrgNode[]>(["org-chart"]) ?? []);
}

function ContactCard({ id, known }: { id: number; known: Contact | null }) {
  const privacy = `Location, start date and status are only shown to ${
    known ? known.first_name : "this person"
  }, their manager and HR.`;

  if (!known) return <PrivateRecord id={id} privacy={privacy} />;
  return (
    <>
      <Heading person={known} />
      <div className="rounded-panel border border-dashed border-border p-6">
        <SectionTitle>The full record is private</SectionTitle>
        <p className="mt-1 max-w-prose text-muted">{privacy}</p>
      </div>
    </>
  );
}

/** Reached by a direct link, before anything that knows this person's name was loaded. */
function PrivateRecord({ id, privacy }: { id: number; privacy: string }) {
  usePageTitle("Private record");
  return (
    <EmptyState
      isPage
      icon={LockKeyhole}
      title="This record is private"
      action={
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link to={`/org-chart?person=${id}`} className={buttonClass()}>
            See in org chart
          </Link>
          <Link to="/directory" className={buttonClass("secondary")}>
            Search the directory
          </Link>
        </div>
      }
    >
      {privacy}
    </EmptyState>
  );
}

// ---- Shared pieces ----

function Heading({ person }: { person: Contact }) {
  const { me } = useAuth();
  const copyEmail = useCopyEmail();
  const name = `${person.first_name} ${person.last_name}`;
  const email = person.work_email;
  const you = me?.employee?.id === person.id;
  const department = unsaidDepartment(person.title, person.department_name);
  usePageTitle(name);

  return (
    <header className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
      <Avatar
        first={person.first_name}
        last={person.last_name}
        department={person.department_name}
        you={you}
        size="lg"
      />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <h1 className="break-words font-display text-[1.75rem] font-semibold leading-tight lg:text-[2.125rem]">
            {name}
          </h1>
          {you && <Tag tone="leaf">You</Tag>}
        </div>
        <p className="mt-1 text-lg text-fg-soft">
          {person.title}
          {department && <span className="text-muted">, {department}</span>}
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {email && !you && (
            <a href={`mailto:${email}`} className={buttonClass("primary")}>
              <Mail size={17} aria-hidden="true" />
              Email {person.first_name}
            </a>
          )}
          {email && (
            <Button variant="secondary" icon={Copy} onClick={() => void copyEmail(email)}>
              Copy email
            </Button>
          )}
          <Link to={`/org-chart?person=${person.id}`} className={buttonClass("secondary")}>
            <Network size={17} aria-hidden="true" />
            See in org chart
          </Link>
        </div>
      </div>
    </header>
  );
}

function NoSuchPerson() {
  usePageTitle("Person not found");
  return (
    <EmptyState
      isPage
      icon={UserX}
      title="This person isn't in the directory"
      action={
        <Link to="/directory" className={buttonClass()}>
          Search the directory
        </Link>
      }
    >
      The link may be old, or their record was removed.
    </EmptyState>
  );
}

/** The page you came from already loaded their name and title, so those show at once. */
function ProfileSkeleton({ known }: { known: Contact | null }) {
  return (
    <>
      {known && <Heading person={known} />}
      <Loading label="Loading profile">
        {!known && (
          <div className="mb-10 flex items-center gap-7">
            <Skeleton className="h-20 w-20 rounded-[1.625rem] lg:h-24 lg:w-24 lg:rounded-[2rem]" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-8 w-56 max-w-full" />
              <Skeleton className="h-5 w-40" />
            </div>
          </div>
        )}
        <div className="grid gap-14 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-panel" />
          <Skeleton className="h-72 rounded-panel" />
        </div>
      </Loading>
    </>
  );
}
