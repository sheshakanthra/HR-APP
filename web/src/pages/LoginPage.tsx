import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { describeError } from "../lib/errors";
import LoginHero from "../components/LoginHero";
import SageMark from "../components/SageMark";
import { Button, Field, IconButton, Input, usePageTitle } from "../components/ui";

// Shortcuts for trying the seeded data. Production builds leave them out.
const DEMO = import.meta.env.DEV;

/** Signing in has its own reasons to fail; the rest are explained the way they are everywhere else. */
function explain(err: unknown): string {
  const status = err instanceof ApiError ? err.status : null;
  if (status === 401) return "That email and password don't match. Check both and try again.";
  if (status === 403) return "This account has been disabled. Contact HR if that's a mistake.";
  if (status === 422) return "Check the email address. It should look like name@company.com.";
  return describeError(err);
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(DEMO ? "admin@peopledesk.io" : "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordField = useRef<HTMLInputElement>(null);

  usePageTitle("Sign in");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate("/directory");
    } catch (err) {
      setError(explain(err));
      setBusy(false);
      passwordField.current?.select(); // the likeliest thing to retype
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:h-dvh lg:flex-row lg:p-2.5">
      <header className="relative flex h-72 shrink-0 flex-col justify-between overflow-hidden px-5 pb-6 pt-4 short:h-32 sm:h-80 sm:px-8 sm:short:h-32 lg:h-auto lg:flex-1 lg:px-10 lg:pb-10 lg:pt-6">
        {/* On small screens the company radiates from the logo; on large ones it's centre stage. */}
        <LoginHero
          busy={busy}
          className="absolute left-12 top-12 w-[42rem] -translate-x-1/2 -translate-y-1/2 [mask-image:linear-gradient(#000_58%,transparent_74%)] sm:left-[4.25rem] sm:top-16 sm:w-[64rem] lg:left-1/2 lg:top-[42%] lg:w-[min(58rem,100%)] lg:[mask-image:linear-gradient(transparent_3%,#000_17%,#000_64%,transparent_90%)]"
        />
        <p className="pointer-events-none relative flex items-center gap-2.5 pl-[4.25rem] pt-3.5 font-display text-xl font-semibold sm:pl-[6rem] sm:pt-[1.875rem] lg:p-0">
          <SageMark size={25} className="hidden lg:block" />
          Sage
        </p>
        <p className="pointer-events-none relative font-display text-[1.625rem] font-semibold leading-[1.15] short:hidden sm:text-[2rem] lg:text-[clamp(1.5rem,2.65vw,3rem)]">
          <span className="block text-balance">Every answer traced to a source.</span>
          <span className="block text-balance">Every decision left to a human.</span>
        </p>
      </header>

      <main className="flex flex-1 items-start justify-center rounded-t-stage bg-surface px-5 pb-12 pt-9 shadow-stage sm:items-center sm:px-8 lg:w-[30rem] lg:flex-none lg:rounded-stage">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-[1.75rem] font-semibold leading-tight">Sign in</h1>
          <form onSubmit={onSubmit} className="mt-7 space-y-5">
            <Field label="Work email">
              {(control) => (
                <Input
                  {...control}
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              )}
            </Field>
            <Field label="Password">
              {(control) => (
                <div className="relative">
                  <Input
                    {...control}
                    ref={passwordField}
                    type={visible ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-12"
                  />
                  <IconButton
                    label={visible ? "Hide password" : "Show password"}
                    icon={visible ? EyeOff : Eye}
                    onClick={() => setVisible(!visible)}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2"
                  />
                </div>
              )}
            </Field>
            {error && (
              <p role="alert" className="flex gap-2.5 text-danger">
                <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
                {error}
              </p>
            )}
            <Button type="submit" loading={busy} className="w-full sm:min-h-11">
              Sign in
            </Button>
          </form>
          {DEMO && (
            <p className="mt-8 border-t border-border pt-5 text-sm text-muted">
              Trying the demo data? Any seeded work email signs in with the password{" "}
              <span className="font-semibold text-fg-soft">Passw0rd!</span>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
