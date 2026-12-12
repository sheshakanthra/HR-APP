import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { Button, buttonClass, cx } from "./ui";
import { describeError, needsSignIn } from "../lib/errors";

interface Toast {
  id: number;
  tone: "good" | "bad";
  title: string;
  detail?: string;
  signIn?: boolean;
}

interface ConfirmOptions {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
}

interface Feedback {
  /** Say that something worked. */
  done: (title: string, detail?: string) => void;
  /** Say that something failed, and why. */
  failed: (title: string, err: unknown) => void;
  /** Ask before something that can't be undone. Resolves to false if dismissed. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<Feedback | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<ConfirmOptions | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(yes: boolean) => void>();
  const nextId = useRef(0);

  const show = useCallback((toast: Omit<Toast, "id">) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((list) => [...list.slice(-2), { ...toast, id }]);
  }, []);

  const dismiss = useCallback(
    (id: number) => setToasts((list) => list.filter((t) => t.id !== id)),
    []
  );

  const [value] = useState<Feedback>(() => ({
    done: (title, detail) => show({ tone: "good", title, detail }),
    failed: (title, err) => show({ tone: "bad", title, detail: describeError(err), signIn: needsSignIn(err) }),
    confirm: (options) =>
      new Promise<boolean>((resolve) => {
        answer.current = resolve;
        setQuestion(options);
      }),
  }));

  useEffect(() => {
    if (!question || !dialog.current) return;
    dialog.current.returnValue = "";
    dialog.current.showModal();
  }, [question]);

  function onClose() {
    answer.current?.(dialog.current?.returnValue === "yes");
    setQuestion(null);
  }

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {/* A native dialog brings the focus trap, Escape and focus return with it. */}
      <dialog
        ref={dialog}
        onClose={onClose}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] animate-pop-in rounded-panel bg-surface-3 p-0 text-fg shadow-pop"
      >
        {question && (
          <form method="dialog" className="p-6">
            <h2 id="confirm-title" className="font-display text-xl font-semibold leading-snug">
              {question.title}
            </h2>
            <div id="confirm-body" className="mt-2 text-fg-soft">
              {question.body}
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              {/* First in order, so the safe choice gets focus. */}
              <Button type="submit" value="no" variant="secondary">
                {question.cancelLabel}
              </Button>
              <Button type="submit" value="yes" variant="danger">
                {question.confirmLabel}
              </Button>
            </div>
          </form>
        )}
      </dialog>

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex flex-col items-center gap-2.5 sm:left-auto sm:right-[max(1.5rem,env(safe-area-inset-right))] sm:w-96 sm:items-stretch lg:bottom-6"
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const { id, tone, title, detail, signIn } = toast;
  const [held, setHeld] = useState(false);
  const bad = tone === "bad";
  const Icon = bad ? TriangleAlert : CircleCheck;

  // Stays put while the pointer or focus is on it.
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => onDismiss(id), bad ? 9000 : 5000);
    return () => clearTimeout(timer);
  }, [held, bad, id, onDismiss]);

  return (
    <div
      role={bad ? "alert" : undefined}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex w-full animate-pop-in items-start gap-3 rounded-panel bg-surface-3 py-3 pl-4 pr-2 shadow-pop"
    >
      <Icon
        size={19}
        aria-hidden="true"
        className={cx("mt-0.5 shrink-0", bad ? "text-danger" : "text-accent")}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail && <p className="text-sm text-fg-soft">{detail}</p>}
        {signIn && (
          <a href="/login" className={buttonClass("secondary", "mt-2.5")}>
            Sign in
          </a>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => onDismiss(id)}
        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors hover:text-fg fine:h-9 fine:w-9"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function useFeedback(): Feedback {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error("useFeedback must be used within FeedbackProvider");
  return ctx;
}
