import { useId, useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Copy, Search, UserSearch, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { departmentStyle, unsaidDepartment } from "../lib/departments";
import { count } from "../lib/format";
import { useDepartments, useEmployees } from "../lib/queries";
import type { Department, EmployeeCard } from "../lib/types";
import { useCopyEmail } from "../lib/useCopyEmail";
import { useHeld } from "../lib/useHeld";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Loading,
  PageHeader,
  ROW,
  ROW_LINK,
  Skeleton,
  cx,
} from "../components/ui";

const ROSTER = "grid grid-cols-1 border-t border-border sm:grid-cols-2 sm:gap-x-10 xl:grid-cols-3";

export default function DirectoryPage() {
  // Kept in the URL, so Back from a profile returns to the same results.
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const departmentId = Number(params.get("department")) || null;
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const { data: departments = [] } = useDepartments();
  const { data, error, refetch } = useEmployees(search, departmentId, page);
  const shown = useHeld(data);
  const field = useRef<HTMLInputElement>(null);

  function filter(key: "search" | "department", value: string) {
    setParams(
      (current) => {
        if (value) current.set(key, value);
        else current.delete(key);
        current.delete("page");
        return current;
      },
      { replace: true }
    );
  }

  const department = departments.find((d) => d.id === departmentId);
  // Held along with the list, so an old count is never shown next to a new filter.
  const summary = useHeld(
    data &&
      [
        count(data.total, "person", "people"),
        department && `in ${department.name}`,
        search.trim() && `matching “${search.trim()}”`,
      ]
        .filter(Boolean)
        .join(" ")
  );

  return (
    <>
      <PageHeader
        title="Directory"
        meta={
          <span role="status">
            {summary ?? (error ? "Not available right now" : "Loading people")}
          </span>
        }
      >
        <div className="relative w-full sm:w-80">
          <Search
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <Input
            ref={field}
            type="search"
            aria-label="Search people"
            placeholder="Name, job title or email"
            value={search}
            onChange={(e) => filter("search", e.target.value)}
            className="pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <IconButton
              label="Clear search"
              icon={X}
              onClick={() => {
                filter("search", "");
                field.current?.focus();
              }}
              className="absolute right-0.5 top-1/2 -translate-y-1/2"
            />
          )}
        </div>
      </PageHeader>

      <DepartmentFilter
        departments={departments}
        value={departmentId}
        onChange={(id) => filter("department", id ? String(id) : "")}
      />

      {error && !data ? (
        <ErrorState title="The directory didn't load" error={error} onRetry={() => void refetch()} />
      ) : !shown ? (
        <RosterSkeleton />
      ) : shown.items.length === 0 ? (
        <NobodyFound
          search={search.trim()}
          onSearch={(text) => filter("search", text)}
          onClear={() => setParams({}, { replace: true })}
        />
      ) : (
        <div aria-busy={!data} className={cx("transition-opacity duration-150", !data && "opacity-50")}>
          <ul className={ROSTER}>
            {shown.items.map((person) => (
              <Person key={person.id} person={person} />
            ))}
          </ul>
          <Pages current={shown.page} total={Math.ceil(shown.total / shown.page_size)} params={params} />
        </div>
      )}
    </>
  );
}

function DepartmentFilter({
  departments,
  value,
  onChange,
}: {
  departments: Department[];
  value: number | null;
  onChange: (id: number | null) => void;
}) {
  const name = useId();
  const options = [{ id: null, name: "All departments" }, ...departments];

  return (
    // One swipeable row on phones, wrapped rows everywhere else.
    <fieldset className="relative -mx-4 mb-6 min-w-0 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <legend className="sr-only">Department</legend>
      <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {options.map((d) => (
          <label key={d.id ?? "all"} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              checked={d.id === value}
              onChange={() => onChange(d.id)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-fg-soft transition-colors duration-150 hover:border-border-strong hover:text-fg peer-checked:border-transparent peer-checked:bg-fg peer-checked:text-bg peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent fine:min-h-9">
              {d.id !== null && (
                <span
                  aria-hidden="true"
                  className="dept-fill h-2 w-2 rounded-full ring-1 ring-bg/40"
                  style={departmentStyle(d.name)}
                />
              )}
              {d.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Person({ person }: { person: EmployeeCard }) {
  const { me } = useAuth();
  const { search } = useLocation();
  const copyEmail = useCopyEmail();
  const you = me?.employee?.id === person.id;
  const department = unsaidDepartment(person.title, person.department_name);

  return (
    <li className={cx(ROW, "flex items-center gap-3.5 border-b border-border py-3.5")}>
      <Avatar
        first={person.first_name}
        last={person.last_name}
        department={person.department_name}
        you={you}
      />
      <div className="min-w-0 flex-1 leading-snug">
        <Link
          to={`/directory/${person.id}`}
          state={{ directory: search }}
          className={cx("block truncate font-semibold", ROW_LINK)}
        >
          {person.first_name} {person.last_name}
          {you && <span className="font-normal text-accent"> (you)</span>}
        </Link>
        <p className="truncate text-fg-soft">
          {person.title}
          {department && <span className="text-muted">, {department}</span>}
        </p>
        <p className="truncate text-sm text-muted">{person.work_email}</p>
      </div>
      <IconButton
        label={`Copy ${person.first_name}'s email`}
        icon={Copy}
        onClick={() => void copyEmail(person.work_email)}
        className="relative"
      />
    </li>
  );
}

function NobodyFound({
  search,
  onSearch,
  onClear,
}: {
  search: string;
  onSearch: (text: string) => void;
  onClear: () => void;
}) {
  // The API compares the text with one field at a time, so a full name matches nobody.
  const words = search.split(/\s+/);
  const lastWord = words.length > 1 ? words[words.length - 1] : null;

  return (
    <EmptyState
      icon={UserSearch}
      title={search ? `Nobody matches “${search}”` : "Nobody here yet"}
      action={
        <div className="flex flex-wrap justify-center gap-2.5">
          {lastWord && <Button onClick={() => onSearch(lastWord)}>Search “{lastWord}” instead</Button>}
          <Button variant="secondary" onClick={onClear}>
            Show everyone
          </Button>
        </div>
      }
    >
      {lastWord
        ? "Search looks at first names, last names, job titles and emails separately, so try one word."
        : "Check the spelling, or look in all departments."}
    </EmptyState>
  );
}

function Pages({ current, total, params }: { current: number; total: number; params: URLSearchParams }) {
  if (total <= 1) return null;

  const to = (page: number) => {
    const next = new URLSearchParams(params);
    next.set("page", String(page));
    return `?${next}`;
  };
  // First, last, and the ones around here. Gaps become an ellipsis.
  const numbers = Array.from({ length: total }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === total || Math.abs(n - current) <= 1
  );
  const step = "grid h-11 min-w-11 place-items-center rounded-control font-medium tabular-nums fine:h-10 fine:min-w-10";
  const link = cx(step, "text-fg-soft transition-colors duration-150 hover:bg-surface-2 hover:text-fg");

  return (
    <nav aria-label="Pages" className="mt-7 flex items-center justify-center gap-1">
      {current > 1 && (
        <Link to={to(current - 1)} aria-label="Previous page" className={link}>
          <ChevronLeft size={18} aria-hidden="true" />
        </Link>
      )}
      {numbers.map((n, i) => (
        <span key={n} className="contents">
          {n - (numbers[i - 1] ?? 0) > 1 && (
            <span aria-hidden="true" className="px-1 text-muted">
              …
            </span>
          )}
          {n === current ? (
            <span aria-current="page" className={cx(step, "bg-surface-3 text-fg")}>
              {n}
            </span>
          ) : (
            <Link to={to(n)} aria-label={`Page ${n}`} className={link}>
              {n}
            </Link>
          )}
        </span>
      ))}
      {current < total && (
        <Link to={to(current + 1)} aria-label="Next page" className={link}>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}

function RosterSkeleton() {
  return (
    <Loading label="Loading people" className={ROSTER}>
      {Array.from({ length: 15 }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 border-b border-border py-3.5">
          <Skeleton className="h-11 w-11 rounded-[0.9375rem]" />
          <div className="flex-1 space-y-2 py-1">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
        </div>
      ))}
    </Loading>
  );
}
