import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { CalendarOff } from "lucide-react";
import { count, daysBetween, daysReturned, formatDays, formatRange, isoDay } from "../lib/format";
import {
  useCancelLeave,
  useLeaveTypes,
  useMyBalance,
  useMyRequests,
  useSubmitLeave,
} from "../lib/queries";
import type { LeaveBalance, LeaveRequest } from "../lib/types";
import DayCells, { DayCellsKey } from "../components/leave/DayCells";
import DayStrip from "../components/leave/DayStrip";
import { useFeedback } from "../components/Feedback";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LeaveStatusLabel,
  Loading,
  PageHeader,
  SectionTitle,
  Skeleton,
  Tag,
  cx,
} from "../components/ui";

export default function LeavePage() {
  const balance = useMyBalance();
  const requests = useMyRequests();

  return (
    <>
      <PageHeader title="My leave">{balance.data && <DayCellsKey />}</PageHeader>

      {balance.error && !balance.data ? (
        <ErrorState
          title="Your balance didn't load"
          error={balance.error}
          onRetry={() => void balance.refetch()}
        />
      ) : !balance.data ? (
        <Loading label="Loading your balance">
          <Skeleton className="h-[26rem] rounded-panel sm:h-[24rem]" />
        </Loading>
      ) : balance.data.length === 0 ? (
        <EmptyState icon={CalendarOff} title="No leave has been set up for you yet">
          Ask HR to add your yearly allowance, then you can request time off here.
        </EmptyState>
      ) : (
        <RequestForm balances={balance.data} requests={requests.data ?? []} />
      )}

      <div className="mt-11">
        {requests.error && !requests.data ? (
          <ErrorState
            title="Your requests didn't load"
            error={requests.error}
            onRetry={() => void requests.refetch()}
          />
        ) : !requests.data ? (
          <Loading label="Loading your requests" className="space-y-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </Loading>
        ) : (
          <Requests requests={requests.data} />
        )}
      </div>
    </>
  );
}

// ---- Asking for time off ----

function RequestForm({ balances, requests }: { balances: LeaveBalance[]; requests: LeaveRequest[] }) {
  const submit = useSubmitLeave();
  const { done, failed } = useFeedback();
  const form = useRef<HTMLFormElement>(null);

  const [typeId, setTypeId] = useState(balances[0].leave_type_id);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);

  const type = balances.find((b) => b.leave_type_id === typeId) ?? balances[0];
  const typeName = type.leave_type_name.toLowerCase();
  const days = daysBetween(start, end);
  const working = days.filter((d) => d.working).length;
  const complete = start !== "" && end !== "";
  const clash = requests.find(
    (r) =>
      complete &&
      (r.status === "pending" || r.status === "approved") &&
      r.start_date <= end &&
      r.end_date >= start
  );

  let problem: string | null = null;
  if (complete && days.length === 0) problem = "That's more than a year. Check both dates.";
  else if (complete && working === 0) problem = "Those are weekend days, so you don't need leave.";
  else if (working > type.available)
    problem = `You have ${formatDays(type.available)} of ${typeName} left. Pick fewer days or another type.`;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!complete || problem) {
      form.current?.querySelector<HTMLInputElement>(`input[type="date"]${complete ? "" : ":invalid"}`)?.focus();
      return;
    }
    try {
      await submit.mutateAsync({
        leave_type_id: typeId,
        start_date: start,
        end_date: end,
        reason: reason.trim(),
      });
      done(
        `Requested ${formatDays(working)} of ${typeName}`,
        "It's waiting for approval. The answer will show up on this page."
      );
      setStart("");
      setEnd("");
      setReason("");
      setTried(false);
    } catch (err) {
      failed("Your request wasn't sent", err);
    }
  }

  return (
    <Card className="overflow-hidden">
      <form ref={form} onSubmit={onSubmit} noValidate aria-label="Request time off">
        <BalancePicker
          balances={balances}
          requests={requests}
          value={typeId}
          onChange={setTypeId}
          planned={problem ? 0 : working}
        />

        <div className="grid gap-x-12 gap-y-6 border-t border-border p-5 sm:p-6 xl:grid-cols-2 xl:p-8">
          <div className="space-y-5">
            <div className="grid gap-4 min-[420px]:grid-cols-2">
              <Field label="First day off" error={tried && !start ? "Choose a date" : null}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    required
                    value={start}
                    onChange={(e) => {
                      const day = e.target.value;
                      setStart(day);
                      // Most leave starts as one day; also keeps the end from landing before the start.
                      if (day && (!end || end < day)) setEnd(day);
                    }}
                  />
                )}
              </Field>
              <Field label="Last day off" error={tried && !end ? "Choose a date" : null}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    required
                    min={start || undefined}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Field label="Reason" optional hint="Whoever approves your leave can read this.">
              {(control) => (
                <Input
                  {...control}
                  value={reason}
                  maxLength={1000}
                  onChange={(e) => setReason(e.target.value)}
                />
              )}
            </Field>
          </div>

          <div className="flex flex-col">
            <div aria-live="polite" className="flex-1">
              {!complete ? (
                <p className="text-muted xl:pt-8">
                  Pick your days to see what they cost. Weekends don't count.
                </p>
              ) : (
                <>
                  <p className="font-display text-2xl font-semibold leading-snug">
                    {count(working, "working day")}
                  </p>
                  {problem ? (
                    <p className="mt-1 text-danger">{problem}</p>
                  ) : (
                    <p className="mt-1 text-fg-soft">
                      Leaves you {formatDays(type.available - working)} of {typeName}.
                    </p>
                  )}
                  {clash && (
                    <p className="mt-1 text-accent-2">
                      You already have leave on {formatRange(clash.start_date, clash.end_date)}.
                    </p>
                  )}
                  <div className="mt-4">
                    <DayStrip start={start} end={end} />
                  </div>
                </>
              )}
            </div>
            <Button type="submit" loading={submit.isPending} className="mt-6 sm:min-h-11 sm:self-start sm:px-6">
              {working > 0 && !problem ? `Request ${formatDays(working)}` : "Request time off"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

/** Each kind of leave with its balance drawn out. Picking one fills in the request. */
function BalancePicker({
  balances,
  requests,
  value,
  onChange,
  planned,
}: {
  balances: LeaveBalance[];
  requests: LeaveRequest[];
  value: number;
  onChange: (typeId: number) => void;
  planned: number;
}) {
  const name = useId();
  const { data: types } = useLeaveTypes();

  return (
    <fieldset>
      <legend className="sr-only">Kind of leave</legend>
      <div className="grid gap-2 p-2 sm:p-3 md:grid-cols-3">
        {balances.map((b) => {
          const checked = b.leave_type_id === value;
          // The API counts days that are still waiting as used. Here they're told apart.
          const waiting = requests
            .filter((r) => r.status === "pending" && r.leave_type_id === b.leave_type_id)
            .reduce((sum, r) => sum + r.days, 0);
          const used = Math.max(0, b.used - waiting);
          return (
            <label key={b.leave_type_id} className="relative cursor-pointer">
              <input
                type="radio"
                name={name}
                checked={checked}
                onChange={() => onChange(b.leave_type_id)}
                className="peer sr-only"
              />
              <span className="grid h-full grid-cols-[1fr_auto] content-start items-center gap-x-4 gap-y-3 rounded-panel p-4 transition-colors duration-150 hover:bg-surface-3/50 peer-checked:bg-surface-3 peer-checked:shadow-stage peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent sm:p-5 md:grid-cols-1 md:grid-rows-[auto_auto_1fr_auto] md:items-start">
                <span className="flex items-center gap-2.5 font-semibold">
                  <span
                    aria-hidden="true"
                    className={cx(
                      "h-4 w-4 shrink-0 rounded-full border-2 transition-colors",
                      checked ? "border-accent bg-accent shadow-[inset_0_0_0_3px_theme(colors.surface-3)]" : "border-border-strong"
                    )}
                  />
                  {b.leave_type_name}
                </span>
                <span className="font-display text-[1.75rem] font-semibold leading-none tabular-nums md:text-[2.5rem]">
                  {Math.round(b.available * 10) / 10}
                  <span className="ml-2 font-sans text-base font-normal text-fg-soft">
                    {b.available === 1 ? "day left" : "days left"}
                  </span>
                </span>
                <span className="col-span-full mt-1 block">
                  <DayCells
                    total={b.accrued}
                    left={b.available}
                    waiting={waiting}
                    planned={checked ? planned : 0}
                  />
                </span>
                <span className="col-span-full text-sm text-fg-soft">
                  {Math.round(used * 10) / 10} of {formatDays(b.accrued)} used
                  {waiting > 0 && <span className="text-accent-2">, {formatDays(waiting)} waiting</span>}
                  <span className="block text-muted">
                    {types?.find((t) => t.id === b.leave_type_id)?.description}
                  </span>
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// ---- What you've asked for ----

function Requests({ requests }: { requests: LeaveRequest[] }) {
  const today = isoDay();
  const isComing = (r: LeaveRequest) =>
    r.end_date >= today && (r.status === "pending" || r.status === "approved");
  const coming = requests.filter(isComing).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const earlier = requests.filter((r) => !isComing(r));

  if (requests.length === 0) {
    return (
      <>
        <SectionTitle className="mb-4">Your requests</SectionTitle>
        <EmptyState icon={CalendarOff} title="You haven't asked for leave yet">
          Pick your days above, or ask Sage to book them for you.
        </EmptyState>
      </>
    );
  }
  return (
    <div className="space-y-10">
      <RequestList title="Coming up" requests={coming} />
      <RequestList title="Earlier" requests={earlier} />
    </div>
  );
}

function RequestList({ title, requests }: { title: string; requests: LeaveRequest[] }) {
  if (requests.length === 0) return null;
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <ul className="mt-3 border-t border-border">
        {requests.map((r) => (
          <Request key={r.id} request={r} />
        ))}
      </ul>
    </section>
  );
}

function Request({ request: r }: { request: LeaveRequest }) {
  const cancel = useCancelLeave();
  const { confirm, done, failed } = useFeedback();
  const type = r.leave_type_name ?? "Leave";
  const range = formatRange(r.start_date, r.end_date);
  // Leave that was approved and has started is history; it can't be handed back.
  const canCancel = r.status === "pending" || (r.status === "approved" && r.start_date >= isoDay());

  async function onCancel() {
    const yes = await confirm({
      title: "Cancel this leave?",
      body: `${type}, ${range}. ${daysReturned(r.days, "your")}`,
      confirmLabel: "Cancel leave",
      cancelLabel: "Keep it",
    });
    if (!yes) return;
    try {
      await cancel.mutateAsync(r.id);
      done("Leave cancelled", `${formatDays(r.days)} back in your balance.`);
    } catch (err) {
      failed("This leave wasn't cancelled", err);
    }
  }

  return (
    <li className="grid gap-x-8 gap-y-2 border-b border-border py-4 sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[14rem_minmax(0,1fr)_12rem_8rem] xl:items-center">
      <p className="text-[1.0625rem] font-semibold tabular-nums">{range}</p>
      <div className="order-3 min-w-0 sm:order-none sm:row-start-2 xl:row-start-auto">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            {type}, {formatDays(r.days)}
          </span>
          {r.created_via_agent && <Tag>Booked through Sage</Tag>}
        </p>
        {r.reason && <p className="break-words text-muted">{r.reason}</p>}
        {r.decision_note && (
          <p className="mt-1.5 break-words border-l-2 border-border-strong pl-3 text-fg-soft">
            <span className="text-muted">Approver's note: </span>
            {r.decision_note}
          </p>
        )}
      </div>
      <LeaveStatusLabel status={r.status} />
      <div className="order-4 sm:order-none sm:justify-self-end">
        {canCancel && (
          <Button variant="quiet" loading={cancel.isPending} onClick={onCancel} className="-ml-4 sm:ml-0">
            Cancel leave
          </Button>
        )}
      </div>
    </li>
  );
}
