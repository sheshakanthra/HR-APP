import { forwardRef, useEffect, useId } from "react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import {
  Ban,
  CircleCheck,
  CircleX,
  Clock,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { departmentStyle } from "../lib/departments";
import { describeError, needsSignIn } from "../lib/errors";
import type { LeaveStatus } from "../lib/types";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

// ---- Page structure ----

/** Names the browser tab, so open tabs and history can be told apart. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Sage`;
  }, [title]);
}

/** Page title, its one-line summary, and the page's actions. Also names the browser tab. */
export function PageHeader({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  usePageTitle(title);

  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 lg:mb-8">
      <div className="min-w-0">
        <h1 className="font-display text-[1.75rem] font-semibold leading-tight lg:text-[2.125rem]">
          {title}
        </h1>
        {meta && <p className="mt-1 text-muted">{meta}</p>}
      </div>
      {children}
    </header>
  );
}

export function SectionTitle({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <h2 id={id} className={cx("font-display text-lg font-semibold leading-snug", className)}>
      {children}
    </h2>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx("rounded-panel bg-surface-2 shadow-stage", className)}>{children}</div>
  );
}

// ---- Actions ----

/**
 * A row that is clickable all over. ROW goes on the row and draws its hover tint;
 * ROW_LINK goes on its main link and stretches it over the row, focus ring included.
 * Other controls in the row need `relative` to stay on top.
 */
export const ROW =
  "relative isolate before:absolute before:-inset-x-3 before:inset-y-1 before:-z-10 before:rounded-control before:transition-colors before:duration-150 hover:before:bg-surface-2";
export const ROW_LINK =
  "after:absolute after:-inset-x-3 after:inset-y-1 after:rounded-control focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent";

type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-ink hover:bg-accent-hover",
  secondary: "border border-border-strong text-fg hover:border-muted hover:bg-surface-3",
  quiet: "text-fg-soft hover:bg-surface-3 hover:text-fg",
  danger: "border border-danger/60 text-danger hover:border-danger hover:bg-danger/10",
};

/** For links that should look like buttons. */
export function buttonClass(variant: ButtonVariant = "primary", className?: string): string {
  return cx(
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control px-4 text-center font-semibold leading-tight transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 aria-disabled:cursor-progress aria-disabled:opacity-60 fine:min-h-10",
    BUTTON_VARIANTS[variant],
    className
  );
}

export function Button({
  children,
  variant = "primary",
  icon: Icon,
  loading = false,
  className,
  onClick,
  type = "button",
  ...props
}: {
  variant?: ButtonVariant;
  icon?: LucideIcon;
  loading?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      type={type}
      // While it works it ignores clicks instead of being disabled, which would drop keyboard focus.
      onClick={loading ? (e) => e.preventDefault() : onClick}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      className={buttonClass(variant, className)}
    >
      {loading ? (
        <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon size={17} aria-hidden="true" />
      )}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  className,
  ...props
}: { label: string; icon: LucideIcon } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      title={label}
      className={cx(
        "grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-surface-3 hover:text-fg fine:h-10 fine:w-10",
        className
      )}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

/** One choice out of a few. Native radios underneath, so arrow keys just work. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string; icon: LucideIcon }>;
}) {
  const name = useId();
  const index = options.findIndex((o) => o.value === value);

  return (
    <fieldset className="relative grid auto-cols-fr grid-flow-col rounded-control bg-bg p-1">
      <legend className="sr-only">{label}</legend>
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-lg bg-surface-3 transition-transform duration-200 ease-glide"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map(({ value: v, label: text, icon: Icon }) => (
        <label key={v} className="relative cursor-pointer">
          <input
            type="radio"
            name={name}
            checked={v === value}
            onChange={() => onChange(v)}
            className="peer sr-only"
          />
          <span className="flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 font-medium text-muted outline-offset-2 transition-colors duration-150 hover:text-fg peer-checked:text-fg peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent fine:min-h-8">
            <Icon size={16} aria-hidden="true" />
            {text}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

// ---- Form controls ----

interface ControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/** A label, its control, and the help or error text, wired together for screen readers. */
export function Field({
  label,
  optional,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}) {
  const id = useId();
  const note = error || hint;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium text-fg-soft">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children({
        id,
        "aria-describedby": note ? `${id}-note` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p
          id={`${id}-note`}
          role={error ? "alert" : undefined}
          className={cx("mt-1.5 text-sm", error ? "text-danger" : "text-muted")}
        >
          {note}
        </p>
      )}
    </div>
  );
}

// 16px text on phones stops iOS from zooming the page when a field is focused.
const CONTROL =
  "w-full rounded-control border border-border-strong bg-bg/70 px-3.5 text-base text-fg transition-colors duration-150 placeholder:text-muted hover:border-muted focus-visible:border-accent focus-visible:outline-offset-0 aria-[invalid]:border-danger sm:text-[0.9375rem]";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} {...props} className={cx(CONTROL, "h-11", className)} />;
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} {...props} className={cx(CONTROL, "py-2.5 leading-relaxed", className)} />;
  }
);

// ---- People ----

const AVATAR_SIZES = {
  sm: "h-8 w-8 rounded-[0.6875rem] text-[0.6875rem]",
  md: "h-11 w-11 rounded-[0.9375rem] text-sm",
  lg: "h-20 w-20 rounded-[1.625rem] text-2xl lg:h-24 lg:w-24 lg:rounded-[2rem] lg:text-3xl",
};

/** Initials tinted by department (grey if unknown), or sage leaf for the signed-in person. */
export function Avatar({
  first,
  last,
  department,
  you = false,
  size = "md",
}: {
  first: string;
  last: string;
  department?: string | null;
  you?: boolean;
  size?: keyof typeof AVATAR_SIZES;
}) {
  return (
    <span
      aria-hidden="true"
      style={departmentStyle(department)}
      className={cx(
        "grid shrink-0 select-none place-items-center font-display font-semibold",
        you ? "bg-accent text-accent-ink" : department ? "dept-tint" : "bg-border text-fg",
        AVATAR_SIZES[size]
      )}
    >
      {first.charAt(0)}
      {last.charAt(0)}
    </span>
  );
}

// ---- Status ----

const LEAVE_STATUS: Record<LeaveStatus, { label: string; icon: LucideIcon; color: string }> = {
  pending: { label: "Waiting for approval", icon: Clock, color: "text-accent-2" },
  approved: { label: "Approved", icon: CircleCheck, color: "text-accent" },
  rejected: { label: "Rejected", icon: CircleX, color: "text-danger" },
  cancelled: { label: "Cancelled", icon: Ban, color: "text-muted" },
};

export function LeaveStatusLabel({ status }: { status: LeaveStatus }) {
  const { label, icon: Icon, color } = LEAVE_STATUS[status];
  return (
    <span className={cx("inline-flex items-center gap-1.5 font-medium", color)}>
      <Icon size={16} aria-hidden="true" />
      {label}
    </span>
  );
}

const TAG_TONES = {
  neutral: "bg-surface-3 text-fg-soft",
  leaf: "bg-accent/15 text-accent",
  ember: "bg-accent-2/15 text-accent-2",
};

export function Tag({
  tone = "neutral",
  children,
}: {
  tone?: keyof typeof TAG_TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[0.8125rem] font-medium",
        TAG_TONES[tone]
      )}
    >
      {children}
    </span>
  );
}

// ---- Loading, empty and error ----

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-md bg-surface-3/70", className)} />;
}

/** Announces loading once; wrap the skeletons that stand in for the content. */
export function Loading({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  isPage = false,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** When nothing else is on the page, its title is the page's heading. */
  isPage?: boolean;
}) {
  const Title = isPage ? "h1" : "p";
  return (
    <div className="flex flex-col items-center rounded-panel border border-dashed border-border px-6 py-12 text-center">
      <Icon size={26} strokeWidth={1.6} aria-hidden="true" className="mb-3 text-muted" />
      <Title className="font-semibold">{title}</Title>
      {children && <div className="mt-1 max-w-md text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** The way out of a failure: try again, or sign in if it's the session that ended. */
export function Recover({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry: () => void;
  className?: string;
}) {
  if (needsSignIn(error)) {
    // A full page load on purpose: it drops everything the old session had loaded.
    return (
      <a href="/login" className={buttonClass("secondary", className)}>
        Sign in
      </a>
    );
  }
  return (
    <Button variant="secondary" icon={RotateCcw} onClick={onRetry} className={className}>
      Try again
    </Button>
  );
}

export function ErrorState({
  title,
  error,
  onRetry,
  isPage = false,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
  isPage?: boolean;
}) {
  const Title = isPage ? "h1" : "p";
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-panel border border-danger/40 px-6 py-12 text-center"
    >
      <TriangleAlert size={26} strokeWidth={1.6} aria-hidden="true" className="mb-3 text-danger" />
      <Title className="font-semibold">{title}</Title>
      <p className="mt-1 max-w-md text-muted">{describeError(error)}</p>
      <Recover error={error} onRetry={onRetry} className="mt-5" />
    </div>
  );
}
