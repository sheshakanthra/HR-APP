import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpenText,
  CalendarDays,
  ClipboardCheck,
  Ellipsis,
  LogOut,
  MessageSquareText,
  Network,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { ChatProvider } from "../lib/chat";
import { ROLE_LABELS } from "../lib/format";
import type { RBACRole } from "../lib/types";
import ErrorBoundary from "./ErrorBoundary";
import SageMark from "./SageMark";
import { Avatar, IconButton, Loading, Skeleton, cx } from "./ui";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  minRole: RBACRole;
}

const DIRECTORY: NavItem = { to: "/directory", label: "Directory", icon: Users, minRole: "employee" };
const ORG: NavItem = { to: "/org-chart", label: "Org chart", icon: Network, minRole: "employee" };
const LEAVE: NavItem = { to: "/leave", label: "My leave", icon: CalendarDays, minRole: "employee" };
const APPROVALS: NavItem = { to: "/approvals", label: "Approvals", icon: ClipboardCheck, minRole: "manager" };
const POLICIES: NavItem = { to: "/policies", label: "Policies", icon: BookOpenText, minRole: "employee" };
const AGENT: NavItem = { to: "/agent", label: "Ask Sage", icon: MessageSquareText, minRole: "employee" };

// People, time off, knowledge.
const GROUPS = [
  [DIRECTORY, ORG],
  [LEAVE, APPROVALS],
  [POLICIES, AGENT],
];

export default function Layout() {
  const stage = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useStageScroll(stage);
  useFocusOnNavigate(stage);

  return (
    <ChatProvider>
      {/* The insets keep everything clear of a notch, whichever way the phone is held. */}
      <div className="flex h-dvh flex-col bg-bg pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] lg:flex-row lg:py-2.5 lg:pr-2.5">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Sidebar />
        <TopBar />
        <main
          id="main"
          ref={stage}
          tabIndex={-1}
          className="relative min-h-0 flex-1 overflow-y-auto bg-surface lg:rounded-stage lg:shadow-stage"
        >
          <div className="mx-auto flex min-h-full w-full max-w-[82rem] flex-col px-4 pb-8 pt-5 sm:px-7 lg:px-10 lg:pb-12 lg:pt-9">
            <ErrorBoundary key={pathname}>
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
        <TabBar />
      </div>
    </ChatProvider>
  );
}

function useSignOut() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return () => {
    logout();
    // Otherwise the next person to sign in on this tab briefly sees this one's data.
    queryClient.clear();
    navigate("/login");
  };
}

// ---- Desktop ----

function Sidebar() {
  const { hasRole } = useAuth();
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  const [marker, setMarker] = useState<number | null>(null);

  // One marker slides between items, so you see where you came from.
  useLayoutEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    setMarker(active ? active.offsetTop : null);
  }, [pathname]);

  return (
    <aside className="hidden w-60 shrink-0 flex-col px-4 pb-2 pt-6 lg:flex">
      <Wordmark />
      <nav
        ref={nav}
        aria-label="Main"
        // The side padding keeps focus rings from being cut off by the scroll area.
        className="relative -mx-1.5 mt-8 flex flex-1 flex-col gap-5 overflow-y-auto px-1.5 py-1"
      >
        {marker !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-x-1.5 top-0 flex h-11 items-center rounded-control bg-surface-2 shadow-stage transition-transform duration-300 ease-glide fine:h-10"
            style={{ transform: `translateY(${marker}px)` }}
          >
            <span className="h-5 w-[3px] rounded-full bg-accent shadow-[0_0_12px_1px] shadow-accent/60" />
          </span>
        )}
        {GROUPS.map((group) => (
          <ul key={group[0].to} className="space-y-1">
            {group
              .filter((item) => hasRole(item.minRole))
              .map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      cx(
                        "relative flex h-11 items-center gap-3 rounded-control px-3.5 font-medium transition-colors duration-150 fine:h-10",
                        isActive ? "text-fg" : "text-muted hover:text-fg"
                      )
                    }
                  >
                    <Icon size={18} aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
          </ul>
        ))}
      </nav>
      <Account />
    </aside>
  );
}

function Wordmark() {
  return (
    <Link
      to="/directory"
      className="flex min-h-11 w-fit items-center gap-2.5 rounded-control px-2 font-display text-xl font-semibold lg:min-h-0"
    >
      <SageMark size={25} />
      Sage
    </Link>
  );
}

function Account() {
  const { me } = useAuth();
  const signOut = useSignOut();
  if (!me) return null;
  const { user, employee } = me;

  return (
    <div className="mt-4 flex items-center gap-1 border-t border-border pt-4">
      {employee ? (
        <Link
          to={`/directory/${employee.id}`}
          title="Your profile"
          className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-control py-1 pl-1"
        >
          <Avatar first={employee.first_name} last={employee.last_name} you size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-snug group-hover:text-accent">
              {employee.first_name} {employee.last_name}
            </span>
            <span className="block truncate text-[0.8125rem] leading-snug text-muted">
              {ROLE_LABELS[user.rbac_role]}
            </span>
          </span>
        </Link>
      ) : (
        <span className="min-w-0 flex-1 truncate pl-1 text-sm">{user.email}</span>
      )}
      <IconButton label="Sign out" icon={LogOut} onClick={signOut} />
    </div>
  );
}

// ---- Phones and tablets ----

function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center px-3 short:hidden sm:px-5 lg:hidden">
      <Wordmark />
    </header>
  );
}

function TabBar() {
  const { hasRole } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const isManager = hasRole("manager");

  // Five fit. Managers approve on the go, so that takes the slot policies would have.
  const tabs = isManager ? [DIRECTORY, LEAVE, APPROVALS, AGENT] : [DIRECTORY, LEAVE, POLICIES, AGENT];
  const more = isManager ? [ORG, POLICIES] : [ORG];
  const inMore = more.some((item) => pathname.startsWith(item.to));

  return (
    <>
      <nav
        aria-label="Main"
        className="grid shrink-0 auto-cols-fr grid-flow-col px-1.5 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map(({ to, label, icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => tabClass(isActive)}>
            {({ isActive }) => <TabContent label={label} icon={icon} active={isActive} />}
          </NavLink>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={tabClass(inMore)}
        >
          <TabContent label="More" icon={Ellipsis} active={inMore} />
        </button>
      </nav>
      {open && <MoreSheet items={more} onClose={() => setOpen(false)} />}
    </>
  );
}

function tabClass(active: boolean) {
  return cx(
    "flex h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-control text-xs font-medium transition-colors duration-150 short:h-12 short:flex-row",
    active ? "text-fg" : "text-muted"
  );
}

function TabContent({ label, icon: Icon, active }: { label: string; icon: LucideIcon; active: boolean }) {
  return (
    <>
      <span
        className={cx(
          "grid h-7 w-12 place-items-center rounded-full transition-colors duration-150",
          active && "bg-accent text-accent-ink"
        )}
      >
        <Icon size={19} aria-hidden="true" />
      </span>
      {label}
    </>
  );
}

function MoreSheet({ items, onClose }: { items: NavItem[]; onClose: () => void }) {
  const { me } = useAuth();
  const signOut = useSignOut();
  const dialog = useRef<HTMLDialogElement>(null);
  const row =
    "flex min-h-12 w-full cursor-pointer items-center gap-3.5 rounded-control px-3 font-medium transition-colors hover:bg-surface-2";

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="More"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      className="mb-0 w-full max-w-none animate-sheet-in rounded-t-stage bg-surface-3 p-0 text-fg shadow-pop sm:mx-auto sm:mb-6 sm:max-w-md sm:rounded-stage"
    >
      <div className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between pb-1 pl-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {me?.employee ? `${me.employee.first_name} ${me.employee.last_name}` : me?.user.email}
            </p>
            {me && <p className="text-sm text-muted">{ROLE_LABELS[me.user.rbac_role]}</p>}
          </div>
          <IconButton label="Close" icon={X} onClick={() => dialog.current?.close()} />
        </div>
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} onClick={onClose} className={row}>
            <Icon size={19} aria-hidden="true" className="text-muted" />
            {label}
          </NavLink>
        ))}
        {me?.employee && (
          <Link to={`/directory/${me.employee.id}`} onClick={onClose} className={row}>
            <UserRound size={19} aria-hidden="true" className="text-muted" />
            Your profile
          </Link>
        )}
        <div className="mt-2 border-t border-border-strong/40 pt-2">
          <button type="button" onClick={signOut} className={row}>
            <LogOut size={19} aria-hidden="true" className="text-muted" />
            Sign out
          </button>
        </div>
      </div>
    </dialog>
  );
}

// ---- Navigation behaviour ----

/**
 * The stage scrolls, not the window, so the browser can't restore its position.
 * Back returns you to where you were; a new page starts at the top; a replaced
 * URL (typing in a search box) stays put.
 */
function useStageScroll(stage: RefObject<HTMLElement>) {
  const { key } = useLocation();
  const type = useNavigationType();
  const positions = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    if (type === "POP") el.scrollTop = positions.current.get(key) ?? 0;
    if (type === "PUSH") el.scrollTop = 0;

    const remember = () => positions.current.set(key, el.scrollTop);
    remember();
    el.addEventListener("scroll", remember, { passive: true });
    return () => el.removeEventListener("scroll", remember);
  }, [key, type, stage]);
}

/** Moves screen-reader and keyboard focus to the new page instead of leaving it on the old link. */
function useFocusOnNavigate(stage: RefObject<HTMLElement>) {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    stage.current?.focus({ preventScroll: true });
  }, [pathname, stage]);
}

function PageSkeleton() {
  return (
    <Loading label="Loading page">
      <Skeleton className="h-9 w-52" />
      <Skeleton className="mt-3 h-4 w-32" />
      <Skeleton className="mt-8 h-64 w-full rounded-panel" />
    </Loading>
  );
}
