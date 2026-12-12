import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpenText,
  ChevronRight,
  FileQuestion,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { describeError } from "../lib/errors";
import { count, formatDay } from "../lib/format";
import {
  useCreatePolicy,
  useDeletePolicy,
  usePolicies,
  usePolicy,
  usePolicyLifecycle,
  usePolicySearch,
  useUpdatePolicy,
} from "../lib/queries";
import type { Policy, PolicyBrief, PolicySearchResponse } from "../lib/types";
import { useFeedback } from "../components/Feedback";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Input,
  Loading,
  PageHeader,
  Recover,
  Skeleton,
  Tag,
  Textarea,
  buttonClass,
  cx,
} from "../components/ui";

export default function PolicyPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("hr_admin");
  const { data: policies, error, refetch } = usePolicies();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);

  // Links from Sage's answers only know the title, so either one opens a policy.
  const title = params.get("title");
  const asked = Number(params.get("policy")) || policies?.find((p) => p.title === title)?.id;
  const missing = title !== null && policies !== undefined && asked === undefined;
  // With room for both columns, something is always open. Phones start at the list.
  const openId = asked ?? (missing ? undefined : policies?.[0]?.id);
  const reading = creating || asked !== undefined || missing;

  function close(replace = false) {
    setCreating(false);
    setParams({}, { replace });
  }

  // On phones one column replaces the other, and takes the focused control with it.
  const wasReading = useRef(reading);
  useEffect(() => {
    if (wasReading.current === reading) return;
    wasReading.current = reading;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("main")?.focus({ preventScroll: true });
    }
  }, [reading]);

  if (error && !policies) {
    return (
      <>
        <PageHeader title="Policies" />
        <ErrorState title="The policies didn't load" error={error} onRetry={() => void refetch()} />
      </>
    );
  }

  return (
    <>
      <div className={cx(reading && "hidden lg:block")}>
        <PageHeader title="Policies" meta="What Sage reads before it answers you">
          {isAdmin && (
            <Button variant="secondary" icon={Plus} onClick={() => setCreating(true)}>
              New policy
            </Button>
          )}
        </PageHeader>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[21rem_minmax(0,1fr)] xl:gap-10">
        <div className={cx("lg:sticky lg:top-9", reading && "hidden lg:block")}>
          <Library
            policies={policies}
            openId={creating ? undefined : openId}
            reading={reading}
            onOpen={() => setCreating(false)}
          />
        </div>

        <div className={cx("min-w-0", !reading && "hidden lg:block")}>
          {reading && (
            <div className="mb-4 lg:hidden">
              {/* The visible title is gone on phones while reading. */}
              <h1 className="sr-only">Policies</h1>
              <button
                type="button"
                onClick={() => close()}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control pr-3 font-medium text-muted transition-colors hover:text-fg"
              >
                <ArrowLeft size={17} aria-hidden="true" />
                All policies
              </button>
            </div>
          )}
          {creating ? (
            <Editor
              policies={policies ?? []}
              onSaved={(p) => {
                setCreating(false);
                setParams({ policy: String(p.id) });
              }}
              onCancel={() => setCreating(false)}
            />
          ) : openId !== undefined ? (
            <Reader
              key={openId}
              id={openId}
              policies={policies ?? []}
              isAdmin={isAdmin}
              onDeleted={() => close(true)}
            />
          ) : missing ? (
            <EmptyState icon={FileQuestion} title={`“${title}” isn't available any more`}>
              It may have been renamed or withdrawn since Sage quoted it.
            </EmptyState>
          ) : policies ? (
            <EmptyState icon={BookOpenText} title="No policies yet">
              {isAdmin
                ? "Write the first one, then publish it so people can read it and Sage can quote it."
                : "HR hasn't published any. They'll appear here when they do."}
            </EmptyState>
          ) : (
            <ReaderSkeleton />
          )}
        </div>
      </div>
    </>
  );
}

// ---- Finding one ----

function Library({
  policies,
  openId,
  reading,
  onOpen,
}: {
  policies: PolicyBrief[] | undefined;
  openId: number | undefined;
  /** False when `openId` is only the default, which phones don't show. */
  reading: boolean;
  onOpen: () => void;
}) {
  const search = usePolicySearch();
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [hint, setHint] = useState(false);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const query = text.trim();
    setHint(query.length < 2); // the API needs two characters
    if (query.length >= 2) search.mutate(query);
  }

  function clear() {
    setText("");
    setHint(false);
    search.reset();
    field.current?.focus();
  }

  return (
    <>
      <form role="search" onSubmit={onSubmit}>
        <Field
          label="Search inside policies"
          error={hint ? "Type at least two letters." : null}
          hint="Works by meaning, so you can ask it like a question."
        >
          {(control) => (
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Input
                  {...control}
                  ref={field}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="pr-11"
                />
                {(text || search.data) && (
                  <IconButton
                    label="Clear search"
                    icon={X}
                    onClick={clear}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2"
                  />
                )}
              </div>
              <Button type="submit" variant="secondary" loading={search.isPending} className="sm:min-h-11">
                {!search.isPending && <Search size={17} aria-hidden="true" />}
                <span className="sr-only">Search</span>
              </Button>
            </div>
          )}
        </Field>
      </form>

      <div className="mt-6" aria-live="polite">
        {search.error ? (
          <div role="alert">
            <p className="text-danger">The search didn't run. {describeError(search.error)}</p>
            <Recover
              error={search.error}
              onRetry={() => search.mutate(search.variables ?? text.trim())}
              className="mt-3"
            />
          </div>
        ) : search.data ? (
          <Results found={search.data} openId={reading ? openId : undefined} onOpen={onOpen} />
        ) : policies ? (
          <ul>
            {policies.map((p) => (
              <LibraryItem key={p.id} id={p.id} openId={openId} reading={reading} onOpen={onOpen}>
                <span className="block font-medium">{p.title}</span>
                <span className="mt-0.5 flex items-center gap-2 text-sm text-muted">
                  {p.category}
                  {p.status === "draft" && <Tag tone="ember">Draft</Tag>}
                </span>
              </LibraryItem>
            ))}
          </ul>
        ) : (
          <Loading label="Loading policies" className="space-y-2">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-control" />
            ))}
          </Loading>
        )}
      </div>
    </>
  );
}

/** A row that leads to the policy on phones, and shows what's open beside it on wider screens. */
function LibraryItem({
  id,
  openId,
  reading,
  onOpen,
  children,
}: {
  id: number;
  openId: number | undefined;
  reading: boolean;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <li className="border-b border-border py-1 last:border-0 lg:border-0 lg:py-0.5">
      <Link
        to={`?policy=${id}`}
        aria-current={id === openId || undefined}
        onClick={onOpen}
        className={cx(
          // The tint reaches past the text, so the text lines up with everything above it.
          "-mx-3.5 flex items-center gap-3 rounded-control px-3.5 py-2.5 leading-snug transition-colors duration-150",
          id !== openId
            ? "hover:bg-surface-2"
            : reading
              ? "bg-surface-3 shadow-stage"
              : "hover:bg-surface-2 lg:bg-surface-3 lg:shadow-stage"
        )}
      >
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-muted lg:hidden" />
      </Link>
    </li>
  );
}

function Results({
  found,
  openId,
  onOpen,
}: {
  found: PolicySearchResponse;
  openId: number | undefined;
  onOpen: () => void;
}) {
  if (!found.grounded || found.results.length === 0) {
    return (
      <div className="rounded-panel border border-dashed border-border p-5">
        <p className="font-semibold">No policy covers “{found.query}”</p>
        <p className="mt-1 text-muted">
          Sage won't guess either, but it can pass your question to HR.
        </p>
        <Link
          to="/agent"
          state={{ draft: found.query }}
          className={buttonClass("secondary", "mt-4")}
        >
          <MessageSquareText size={17} aria-hidden="true" />
          Ask Sage
        </Link>
      </div>
    );
  }
  return (
    <>
      <p className="mb-2 text-sm text-muted">
        {count(found.results.length, "passage")} about “{found.query}”
      </p>
      <ul>
        {found.results.map((r) => (
          <LibraryItem key={r.chunk_id} id={r.document_id} openId={openId} reading onOpen={onOpen}>
            <span className="block font-medium">{r.doc_title}</span>
            <span className="mt-1 line-clamp-3 text-sm text-fg-soft">{r.chunk_text}</span>
          </LibraryItem>
        ))}
      </ul>
    </>
  );
}

// ---- Reading one ----

function Reader({
  id,
  policies,
  isAdmin,
  onDeleted,
}: {
  id: number;
  policies: PolicyBrief[];
  isAdmin: boolean;
  onDeleted: () => void;
}) {
  const { data: policy, error, refetch } = usePolicy(id);
  const [editing, setEditing] = useState(false);

  if (error && !policy) {
    return <ErrorState title="This policy didn't load" error={error} onRetry={() => void refetch()} />;
  }
  if (!policy) return <ReaderSkeleton />;
  if (editing) {
    return (
      <Editor
        policy={policy}
        policies={policies}
        onSaved={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <Card>
      <article className="px-5 py-6 sm:p-8 xl:p-10">
        <h2 className="max-w-[26ch] text-balance font-display text-2xl font-semibold leading-tight lg:text-[1.75rem]">
          {policy.title}
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
          {policy.status === "draft" && <Tag tone="ember">Draft</Tag>}
          <span>
            {policy.category}, version {policy.version}
            {policy.effective_date && `, in effect since ${formatDay(policy.effective_date)}`}
          </span>
        </p>
        <div className="mt-6 max-w-[68ch] whitespace-pre-wrap break-words text-[1.0625rem] leading-[1.75] text-fg-soft">
          {policy.body}
        </div>
        {policy.status === "published" ? (
          <Link
            to="/agent"
            state={{ draft: `About the ${policy.title}: ` }}
            className={buttonClass("secondary", "mt-8")}
          >
            <MessageSquareText size={17} aria-hidden="true" />
            Ask Sage about this
          </Link>
        ) : (
          <p className="mt-8 text-accent-2">
            Only HR can see this draft. Sage won't quote it until it's published.
          </p>
        )}
      </article>
      {isAdmin && <AdminActions policy={policy} onEdit={() => setEditing(true)} onDeleted={onDeleted} />}
    </Card>
  );
}

function AdminActions({
  policy,
  onEdit,
  onDeleted,
}: {
  policy: Policy;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const publish = usePolicyLifecycle("publish");
  const unpublish = usePolicyLifecycle("unpublish");
  const remove = useDeletePolicy();
  const { confirm, done, failed } = useFeedback();

  async function onPublish() {
    try {
      await publish.mutateAsync(policy.id);
      done("Policy published", "Everyone can read it, and Sage can quote it.");
    } catch (err) {
      failed("The policy wasn't published", err);
    }
  }

  async function onUnpublish() {
    try {
      await unpublish.mutateAsync(policy.id);
      done("Policy unpublished", "It's a draft again. Only HR can see it, and Sage won't quote it.");
    } catch (err) {
      failed("The policy wasn't unpublished", err);
    }
  }

  async function onDelete() {
    const yes = await confirm({
      title: "Delete this policy?",
      body: `“${policy.title}” disappears for everyone and Sage stops quoting it. This can't be undone.`,
      confirmLabel: "Delete policy",
      cancelLabel: "Keep it",
    });
    if (!yes) return;
    try {
      await remove.mutateAsync(policy.id);
      done("Policy deleted", policy.title);
      onDeleted();
    } catch (err) {
      failed("The policy wasn't deleted", err);
    }
  }

  return (
    <div className="flex flex-wrap gap-2.5 border-t border-border px-5 py-4 sm:px-8 xl:px-10">
      {policy.status === "draft" && (
        <Button loading={publish.isPending} onClick={() => void onPublish()}>
          Publish
        </Button>
      )}
      <Button variant="secondary" icon={Pencil} onClick={onEdit}>
        Edit
      </Button>
      {policy.status === "published" && (
        <Button variant="quiet" loading={unpublish.isPending} onClick={() => void onUnpublish()}>
          Unpublish
        </Button>
      )}
      <Button
        variant="danger"
        icon={Trash2}
        loading={remove.isPending}
        onClick={() => void onDelete()}
        className="sm:ml-auto"
      >
        Delete
      </Button>
    </div>
  );
}

// ---- Writing one ----

interface Draft {
  title: string;
  category: string;
  body: string;
}

// Unsaved text outlives the editor, so a stray click elsewhere in the app costs nothing.
const unsaved = new Map<string, Draft>();

function Editor({
  policy,
  policies,
  onSaved,
  onCancel,
}: {
  policy?: Policy;
  policies: PolicyBrief[];
  onSaved: (policy: Policy) => void;
  onCancel: () => void;
}) {
  const { me } = useAuth();
  const create = useCreatePolicy();
  const update = useUpdatePolicy();
  const { confirm, done, failed } = useFeedback();
  const listId = useId();
  const form = useRef<HTMLFormElement>(null);

  // Per person and per version, so nobody resumes someone else's text or an outdated edit.
  const key = `${me?.user.id}/${policy ? `${policy.id}v${policy.version}` : "new"}`;
  const before: Draft = {
    title: policy?.title ?? "",
    category: policy?.category ?? "General",
    body: policy?.body ?? "",
  };
  const [resumed] = useState(() => unsaved.has(key));
  const [draft, setDraft] = useState(() => unsaved.get(key) ?? before);
  const [tried, setTried] = useState(false);
  const changed =
    draft.title !== before.title || draft.category !== before.category || draft.body !== before.body;

  useEffect(() => {
    if (!changed) {
      unsaved.delete(key);
      return;
    }
    unsaved.set(key, draft);
    // Closing or reloading the tab is the one exit that would still lose it.
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed, draft, key]);

  const titleError = tried && draft.title.trim().length < 2 ? "Give the policy a title" : null;
  const bodyError = tried && !draft.body.trim() ? "Write the policy text" : null;
  const categories = [...new Set(policies.map((p) => p.category))];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    const body = { title: draft.title.trim(), category: draft.category.trim() || "General", body: draft.body };
    if (body.title.length < 2 || !body.body.trim()) {
      form.current?.querySelector<HTMLElement>(body.title.length < 2 ? "input" : "textarea")?.focus();
      return;
    }
    try {
      const saved = policy
        ? await update.mutateAsync({ id: policy.id, ...body })
        : await create.mutateAsync(body);
      if (policy) done("Changes saved", `Now version ${saved.version}.`);
      else done("Draft created", "Only HR can see it until you publish it.");
      unsaved.delete(key);
      onSaved(saved);
    } catch (err) {
      failed("The policy wasn't saved", err);
    }
  }

  async function cancel() {
    const leave =
      !changed ||
      (await confirm({
        title: "Discard your changes?",
        body: "What you wrote here isn't saved yet.",
        confirmLabel: "Discard changes",
        cancelLabel: "Keep editing",
      }));
    if (!leave) return;
    unsaved.delete(key);
    onCancel();
  }

  return (
    <Card className="p-5 sm:p-8 xl:p-10">
      <h2 className="font-display text-2xl font-semibold leading-tight">
        {policy ? "Edit policy" : "New policy"}
      </h2>
      {resumed && (
        <p className="mt-1 text-muted">This is what you wrote earlier. It isn't saved yet.</p>
      )}
      <form ref={form} onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <Field label="Title" error={titleError}>
            {(control) => (
              <Input
                {...control}
                value={draft.title}
                maxLength={255}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            )}
          </Field>
          <Field label="Category">
            {(control) => (
              <>
                <Input
                  {...control}
                  list={listId}
                  value={draft.category}
                  maxLength={120}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                />
                <datalist id={listId}>
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
        </div>
        <Field
          label="Policy text"
          error={bodyError}
          hint={
            policy?.status === "published"
              ? "This policy is live. Saving makes a new version, and Sage quotes it straight away."
              : "Leave a blank line between paragraphs."
          }
        >
          {(control) => (
            <Textarea
              {...control}
              rows={14}
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" loading={create.isPending || update.isPending}>
            {policy ? "Save changes" : "Create draft"}
          </Button>
          <Button variant="quiet" onClick={() => void cancel()}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ReaderSkeleton() {
  return (
    <Loading label="Loading policy">
      <Card className="space-y-4 p-5 sm:p-8 xl:p-10">
        <Skeleton className="h-8 w-3/5" />
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="!mt-8 h-4 w-full max-w-[68ch]" />
        <Skeleton className="h-4 w-11/12 max-w-[68ch]" />
        <Skeleton className="h-4 w-full max-w-[68ch]" />
        <Skeleton className="h-4 w-2/3 max-w-[68ch]" />
      </Card>
    </Loading>
  );
}
