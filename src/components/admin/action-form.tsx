"use client";

import { useState, useTransition } from "react";

type Result = { error?: string } | void;

/**
 * Formulário que chama uma server action SEM limpar os campos em caso de
 * erro (o reset automático do React 19 apagaria o que foi digitado).
 */
export function ActionForm({
  action, children, className, submitLabel = "Salvar", pendingLabel = "Salvando…", confirmText,
}: {
  action: (fd: FormData) => Promise<Result>;
  children: React.ReactNode;
  className?: string;
  submitLabel?: string;
  pendingLabel?: string;
  confirmText?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmText && !window.confirm(confirmText)) return;
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const r = await action(fd);
          if (r && r.error) setError(r.error);
        });
      }}
    >
      {children}
      {error && <p className="mt-4 rounded-md border border-vermilion/50 bg-vermilion/10 p-3 text-sm text-vermilion" role="alert">{error}</p>}
      <div className="mt-5">
        <button disabled={pending} className="btn-stamp text-sm disabled:opacity-60">{pending ? pendingLabel : submitLabel}</button>
      </div>
    </form>
  );
}
