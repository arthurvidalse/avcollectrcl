"use client";

import { useActionState } from "react";
import { signIn } from "../actions";

export function LoginForm({ next, disabled }: { next?: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  const field = "w-full rounded-md border border-line bg-ink px-3 py-3 text-fg focus:border-amber focus:outline-none";
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="block">
        <span className="tag-mono mb-1.5 block text-muted">E-mail</span>
        <input name="email" type="email" autoComplete="email" required className={field} />
      </label>
      <label className="block">
        <span className="tag-mono mb-1.5 block text-muted">Senha</span>
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>
      {state?.error && <p className="text-sm text-vermilion" role="alert">{state.error}</p>}
      <button disabled={pending || disabled} className="btn-stamp w-full justify-center disabled:opacity-50">
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
