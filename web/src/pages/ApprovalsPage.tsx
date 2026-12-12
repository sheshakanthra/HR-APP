import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ClipboardCheck, X } from "lucide-react";
import { count, daysReturned, formatDays, formatRange, formatRelative } from "../lib/format";
import { useApprovalQueue, useDecideLeave } from "../lib/queries";
import type { LeaveRequest } from "../lib/types";
import DayStrip from "../components/leave/DayStrip";
import { useFeedback } from "../components/Feedback";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Loading,
  PageHeader,
  Skeleton,
  Tag,
} from "../components/ui";

export default function ApprovalsPage() {
  const { data, error, refetch } = useApprovalQueue();

  return (
    <>
      <PageHeader
        title="Approvals"
        meta={
          <span role="status">
            {!data
              ? "Leave your team has asked for"
              : data.length === 0
                ? "Nothing is waiting for you"
                : `${count(data.length, "leave request")} waiting for your decision`}
          </span>
        }
      />

      {error && !data ? (
        <ErrorState title="The requests didn't load" error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <Loading label="Loading requests" className="space-y-4">
          <Skeleton className="h-60 rounded-panel" />
          <Skeleton className="h-60 rounded-panel" />
        </Loading>
      ) : data.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="You're all caught up">
          When someone on your team asks for leave, it appears here for you to approve or reject.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {data.map((request) => (
            <li key={request.id}>
              <Decision request={request} onOutdated={() => void refetch()} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Decision({ request: r, onOutdated }: { request: LeaveRequest; onOutdated: () => void }) {
  const decide = useDecideLeave();
  const { confirm, done, failed } = useFeedback();
  const [note, setNote] = useState("");
  const [choice, setChoice] = useState<"approve" | "reject" | null>(null);

  const first = r.employee?.first_name ?? "Someone";
  const last = r.employee?.last_name ?? "";
  const range = formatRange(r.start_date, r.end_date);

  async function settle(approve: boolean) {
    setChoice(approve ? "approve" : "reject");
    try {
      await decide.mutateAsync({ id: r.id, approve, note: note.trim() });
      done(approve ? `Approved ${first}'s leave` : `Rejected ${first}'s leave`, range);
      // This card is about to go, so focus moves on instead of being lost with it.
      document.getElementById("main")?.focus({ preventScroll: true });
    } catch (err) {
      setChoice(null);
      failed(approve ? "The leave wasn't approved" : "The leave wasn't rejected", err);
      onOutdated(); // perhaps someone in HR got there first
    }
  }

  async function reject() {
    const yes = await confirm({
      title: `Reject ${first}'s leave?`,
      body: `${
        note.trim()
          ? `${first} will see your note with the decision.`
          : `${first} won't know why, because you haven't left a note.`
      } ${daysReturned(r.days, "their")}`,
      confirmLabel: "Reject leave",
      cancelLabel: "Go back",
    });
    if (yes) await settle(false);
  }

  return (
    <Card className="xl:grid xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="grid content-start gap-x-8 gap-y-5 p-5 sm:p-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="relative flex items-start gap-3.5 self-start">
          <Avatar first={first} last={last} />
          <div className="min-w-0 leading-snug">
            <Link
              to={`/directory/${r.employee_id}`}
              className="font-semibold underline-offset-4 after:absolute after:-inset-1.5 after:rounded-control hover:underline focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent"
            >
              {first} {last}
            </Link>
            <p className="mt-0.5 text-sm text-muted">Asked {formatRelative(r.created_at)}</p>
            {r.created_via_agent && (
              <p className="mt-2">
                <Tag>Booked through Sage</Tag>
              </p>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <p className="font-display text-xl font-semibold leading-snug">{range}</p>
          <p className="mt-0.5 text-fg-soft">
            {formatDays(r.days)} of {(r.leave_type_name ?? "leave").toLowerCase()}, starting{" "}
            {formatRelative(`${r.start_date}T00:00:00`)}
          </p>
          <div className="mt-4">
            <DayStrip start={r.start_date} end={r.end_date} />
          </div>
          {r.reason && (
            <blockquote className="mt-4 max-w-prose break-words text-fg">“{r.reason}”</blockquote>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 border-t border-border p-5 sm:flex-row sm:items-end sm:p-6 xl:flex-col xl:items-stretch xl:border-l xl:border-t-0">
        <Field label={`Note to ${first}`} optional className="min-w-0 flex-1 xl:flex-none">
          {(control) => (
            <Input
              {...control}
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>
        <div className="grid shrink-0 grid-cols-2 gap-2.5">
          <Button
            variant="danger"
            icon={X}
            loading={choice === "reject"}
            disabled={choice === "approve"}
            onClick={reject}
            className="sm:min-h-11"
          >
            Reject
          </Button>
          <Button
            icon={Check}
            loading={choice === "approve"}
            disabled={choice === "reject"}
            onClick={() => void settle(true)}
            className="sm:min-h-11"
          >
            Approve
          </Button>
        </div>
      </div>
    </Card>
  );
}
