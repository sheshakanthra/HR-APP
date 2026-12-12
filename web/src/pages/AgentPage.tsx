import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUp, SquarePen, TriangleAlert } from "lucide-react";
import { useChat, type ChatMessage } from "../lib/chat";
import { describeError } from "../lib/errors";
import type { AgentSource } from "../lib/types";
import Markdown from "../components/Markdown";
import SageMark from "../components/SageMark";
import { Button, PageHeader, Recover, Textarea, cx } from "../components/ui";

const hasKeyboard = () => window.matchMedia("(pointer: fine)").matches;

export default function AgentPage() {
  const { messages, busy, error, send, retry, reset } = useChat();
  // Other pages can hand over the start of a question.
  const handed = (useLocation().state as { draft?: string } | null)?.draft ?? "";
  const [draft, setDraft] = useState(handed);
  const field = useRef<HTMLTextAreaElement>(null);
  const lastQuestion = useRef<HTMLLIElement>(null);

  const questionIndex = messages.map((m) => m.role).lastIndexOf("user");

  // Puts the newest question at the top, so its answer reads downwards from there.
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastQuestion.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [messages.length, busy, error]);

  useEffect(() => {
    if (handed) field.current?.focus();
  }, [handed]);

  function ask(text: string) {
    send(text);
    setDraft("");
    if (hasKeyboard()) field.current?.focus();
  }

  function prefill(text: string) {
    setDraft(text);
    field.current?.focus();
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
      <PageHeader title="Ask Sage" meta="Policies, your leave, and time off, in plain words">
        {messages.length > 0 && (
          <Button
            variant="secondary"
            icon={SquarePen}
            onClick={() => {
              reset();
              field.current?.focus();
            }}
          >
            New conversation
          </Button>
        )}
      </PageHeader>

      {messages.length === 0 ? (
        <Openers onAsk={ask} onPrefill={prefill} />
      ) : (
        <ol role="log" aria-label="Conversation" className="flex-1 space-y-8 pb-8">
          {messages.map((m, i) => (
            <li key={i} ref={i === questionIndex ? lastQuestion : undefined} className="scroll-mt-6">
              {m.role === "user" ? <Question>{m.content}</Question> : <Answer message={m} />}
            </li>
          ))}
          {busy && (
            <li>
              <Working />
            </li>
          )}
          {error !== null && (
            <li role="alert" className="flex gap-3.5">
              <TriangleAlert size={20} aria-hidden="true" className="ml-1 mt-0.5 shrink-0 text-danger" />
              <div>
                <p className="font-semibold">Sage didn't answer</p>
                <p className="text-fg-soft">{describeError(error)}</p>
                <Recover error={error} onRetry={retry} className="mt-3" />
              </div>
            </li>
          )}
        </ol>
      )}

      <Composer
        field={field}
        value={draft}
        busy={busy}
        onChange={setDraft}
        onSend={() => ask(draft)}
      />
    </div>
  );
}

// ---- Before the first question ----

/** Monday to Wednesday of next week, as dates, so there's only one way to read it. */
function nextWeek(): string {
  const now = new Date();
  const toMonday = ((8 - now.getDay()) % 7) || 7;
  const day = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + toMonday + offset).toLocaleDateString(
      undefined,
      { day: "numeric", month: "short", year: "numeric" }
    );
  return `${day(0)} to ${day(2)}`;
}

function Openers({
  onAsk,
  onPrefill,
}: {
  onAsk: (text: string) => void;
  onPrefill: (text: string) => void;
}) {
  const booking = `Book annual leave from ${nextWeek()}`;
  const openers = [
    { text: "How many days of leave do I have left?", run: onAsk },
    { text: "What does our parental leave policy cover?", run: onAsk },
    // Books something real, so it waits in the box until the person sends it.
    { text: booking, note: "You can change the dates before sending.", run: onPrefill },
  ];

  return (
    <div className="flex flex-1 flex-col justify-center py-6">
      <SageMark size={46} className="-ml-1" />
      <ul className="ml-[1.0625rem]">
        {openers.map(({ text, note, run }) => (
          <li key={text} className="group/branch relative pl-9 pt-4">
            {/* The trunk stops at the last branch. */}
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 top-0 w-0.5 bg-accent group-last/branch:hidden"
            />
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 h-[2.625rem] w-7 rounded-bl-xl border-b-2 border-l-2 border-accent"
            />
            <button
              type="button"
              onClick={() => run(text)}
              className="min-h-[3.25rem] w-full cursor-pointer rounded-panel bg-surface-2 px-5 py-3.5 text-left text-[1.0625rem] font-medium shadow-stage transition-colors duration-150 hover:bg-surface-3"
            >
              {text}
              {note && <span className="mt-0.5 block text-[0.9375rem] font-normal text-muted">{note}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---- The conversation ----

function Question({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-panel rounded-br-md bg-surface-3 px-4 py-3">
        <span className="sr-only">You: </span>
        {children}
      </p>
    </div>
  );
}

function Answer({ message }: { message: ChatMessage }) {
  const sources = uniqueSources(message.sources);
  const quoted = sources.filter((s) => message.content.includes(s.doc_title));
  const checked = sources.filter((s) => !quoted.includes(s));

  return (
    <div className="grid animate-fade-in grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3.5">
      <div className="relative">
        <SageMark size={28} />
        {sources.length > 0 && (
          <span aria-hidden="true" className="absolute bottom-0 left-[0.8125rem] top-9 w-0.5 bg-accent" />
        )}
      </div>
      <div className="min-w-0 break-words pt-0.5 text-[1.0625rem] leading-[1.7] text-fg-soft">
        <span className="sr-only">Sage: </span>
        <Markdown>{message.content}</Markdown>
      </div>
      {sources.length > 0 && (
        <div className="col-span-2 pl-[0.8125rem]">
          <p className="sr-only">Sources</p>
          <ul>
            {[...quoted, ...checked].map((s) => (
              <Source key={s.doc_title} source={s} quoted={quoted.includes(s)} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The line from an answer to the document behind it. */
function Source({ source, quoted }: { source: AgentSource; quoted: boolean }) {
  const line = quoted ? "border-accent" : "border-border-strong";
  return (
    <li className="group/branch relative pl-[1.8125rem] pt-2">
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 top-0 w-0.5 bg-accent group-last/branch:hidden"
      />
      <span
        aria-hidden="true"
        className={cx("absolute left-0 top-0 h-[1.9375rem] w-5 rounded-bl-lg border-b-2 border-l-2 fine:h-[1.8125rem]", line)}
      />
      <Link
        to={`/policies?title=${encodeURIComponent(source.doc_title)}`}
        className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-2 rounded-control bg-surface-2 px-3.5 py-2 leading-snug transition-colors duration-150 hover:bg-surface-3 fine:min-h-10"
      >
        <span className="font-medium">{source.doc_title}</span>
        <span className="text-sm text-muted">
          {quoted ? `version ${source.doc_version}` : "also checked"}
        </span>
      </Link>
    </li>
  );
}

function uniqueSources(sources: AgentSource[] | null | undefined): AgentSource[] {
  const byTitle = new Map((sources ?? []).map((s) => [s.doc_title, s]));
  return [...byTitle.values()];
}

function Working() {
  return (
    <div role="status" className="flex items-center gap-3.5">
      <SageMark size={28} />
      <span className="text-muted">Checking your records and policies</span>
      <svg aria-hidden="true" viewBox="0 0 96 4" className="h-1 w-24 overflow-visible">
        <path d="M2 2H94" className="stroke-border" strokeWidth={2} strokeLinecap="round" />
        <path
          d="M2 2H94"
          pathLength={1}
          strokeDasharray="0.35 1"
          strokeWidth={2.5}
          strokeLinecap="round"
          className="animate-trace-run stroke-accent"
        />
      </svg>
    </div>
  );
}

// ---- Asking ----

function Composer({
  field,
  value,
  busy,
  onChange,
  onSend,
}: {
  field: React.RefObject<HTMLTextAreaElement>;
  value: string;
  busy: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
}) {
  // Grows with the text, up to a point.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 200)}px`;
  }, [value, field]);

  function onKeyDown(e: KeyboardEvent) {
    // On a touch keyboard Enter stays a line break; the button sends.
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !hasKeyboard()) return;
    e.preventDefault();
    if (value.trim() && !busy) onSend();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
      className="sticky bottom-0 z-10 -mb-8 bg-surface pb-4 lg:-mb-12 lg:pb-6"
    >
      {/* Text scrolling past fades out instead of being cut off. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-full h-8 bg-gradient-to-t from-surface"
      />
      <div className="relative">
        <Textarea
          ref={field}
          rows={1}
          aria-label="Ask Sage a question"
          placeholder="Ask about policies or leave"
          maxLength={4000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          className="block min-h-[3.5rem] resize-none !rounded-panel !bg-bg !py-4 !pl-5 !pr-16 !text-base"
        />
        <button
          type="submit"
          aria-label="Send"
          title="Send"
          disabled={busy || !value.trim()}
          className="absolute bottom-1.5 right-1.5 grid h-11 w-11 cursor-pointer place-items-center rounded-[0.8125rem] bg-accent text-accent-ink transition duration-150 active:scale-95 disabled:pointer-events-none disabled:bg-surface-3 disabled:text-muted"
        >
          <ArrowUp size={20} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-2.5 text-center text-[0.8125rem] leading-snug text-muted">
        Sage sees only your own records and can't approve leave. Sensitive matters go to HR.
      </p>
    </form>
  );
}
