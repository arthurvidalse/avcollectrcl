"use client";

import { useMemo, useState } from "react";
import type { SetOption } from "./card-fields";
import { field } from "./ui";

/**
 * Seletor de coleção com busca (são ~180 coleções). Funciona como campo de
 * formulário (name) ou controlado (value/onChange).
 */
export function SetPicker({
  sets, name, defaultValue, value, onChange, compact = false,
}: {
  sets: SetOption[]; name?: string; defaultValue?: string | null;
  value?: string; onChange?: (id: string) => void; compact?: boolean;
}) {
  const [internal, setInternal] = useState(defaultValue ?? "");
  const [q, setQ] = useState("");
  const selected = value ?? internal;
  const set = (id: string) => (onChange ? onChange(id) : setInternal(id));

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t
      ? sets.filter((s) => s.code.toLowerCase().includes(t) || s.name.toLowerCase().includes(t) || (s.series ?? "").toLowerCase().includes(t))
      : sets;
    // mantém a selecionada visível mesmo fora do filtro
    const cur = sets.find((s) => s.id === selected);
    return cur && !list.includes(cur) ? [cur, ...list] : list;
  }, [q, sets, selected]);

  const label = (s: SetOption) => `${s.code} · ${s.name}${s.release_date ? ` (${s.release_date.slice(0, 4)})` : ""}`;

  return (
    <div className="space-y-1.5">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={compact ? "buscar…" : "Buscar por nome ou sigla (ex.: SSP, Surging)"}
        className={`${field} py-1.5 text-xs`}
        aria-label="Buscar coleção"
      />
      <select name={name} value={selected} onChange={(e) => set(e.target.value)} className={field} aria-label="Coleção">
        <option value="">— sem coleção —</option>
        {filtered.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
      </select>
    </div>
  );
}
