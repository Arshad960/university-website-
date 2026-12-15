"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn } from "./actions";
import type { AuthFormState } from "./types";

const initialState: AuthFormState = {};

/**
 * Email and password sign-in. Validation and authentication run on the
 * server (see actions.ts); this component only shows the result.
 */
export function LoginForm({ next, portal }: { next?: string; portal: string }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} noValidate className="space-y-5">
      <input type="hidden" name="portal" value={portal} />
      {next && <input type="hidden" name="next" value={next} />}

      <Input
        name="email"
        type="email"
        label="Email address"
        placeholder="you@university.edu"
        autoComplete="email"
        defaultValue={state.email}
        key={state.email ?? "email"}
        leading={<Mail className="size-4" aria-hidden />}
        error={state.fieldErrors?.email}
      />

      <Input
        name="password"
        type={showPassword ? "text" : "password"}
        label="Password"
        placeholder="Enter your password"
        autoComplete="current-password"
        leading={<Lock className="size-4" aria-hidden />}
        error={state.fieldErrors?.password}
        trailing={
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-ink"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden />
            ) : (
              <Eye className="size-4" aria-hidden />
            )}
          </button>
        }
      />

      {state.error && <Alert variant="danger">{state.error}</Alert>}

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
