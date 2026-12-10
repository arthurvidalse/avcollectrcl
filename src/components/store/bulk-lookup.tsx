"use client";

import { useMemo, useState } from "react";
import { ALL_SETS } from "@/lib/data/all-sets";
import { whatsappLink } from "@/lib/format";
import { WhatsAppIcon } from "./icons";

const TYPES = ["Comuns / incomuns", "Reverse foil", "Foil (holo)", "Treinadores", "Energias"];

/** Consulta de bulk: monta a mensagem e abre o WhatsApp. Nada é salvo. */
export function BulkLookup({ number }: { number: string }) {
  const [set, setSet] = useState("");
  const [types, setTypes] = useState<string[]>(["Comuns / incomuns"]);
  const [cards, setCards] = useState("");

  const message = useMemo(() => {
    const lines = ["Olá! Vi no site e queria saber se você tem bulk:"];
    lines.push(`Coleção: ${set.trim() || "qualquer uma / várias"}`);
    if (types.length) lines.push(`Tipo: ${types.join(", ")}`);
    if (cards.trim()) lines.push(`Cartas que procuro: ${cards.trim()}`);
    return lines.join("\n");
  }, [set, types, cards]);

  const toggle = (t: string) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const field = "w-full rounded-md border-2 border-[#0b0e1c] bg-white/95 px-3 py-2.5 text-sm text-paper-ink placeholder:text-paper-ink/50 focus:outline-none focus:ring-2 focus:ring-azure";

  return (
    <div className="rounded-xl border-2 border-[#0b0e1c] bg-ink/85 p-5 shadow-[8px_8px_0_0_#0b0e1c] backdrop-blur sm:p-6">
      <label className="block">
        <span className="tag-mono mb-1.5 block text-sun">Coleção</span>
        <input list="bulk-sets" value={set} onChange={(e) => setSet(e.target.value)} placeholder="Digite: Surging Sparks, SV08, 151…" className={field} />
        <datalist id="bulk-sets">
          {ALL_SETS.map((s) => <option key={s.code} value={`${s.name} (${s.code})`} />)}
        </datalist>
      </label>
      <fieldset className="mt-4">
        <legend className="tag-mono mb-2 block text-sun">O que você procura</legend>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => {
            const on = types.includes(t);
            return (
              <button key={t} type="button" onClick={() => toggle(t)} aria-pressed={on}
                className={`rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors ${on ? "border-sun bg-sun text-paper-ink" : "border-line text-fg hover:border-sun"}`}>
                {t}
              </button>
            );
          })}
        </div>
      </fieldset>
      <label className="mt-4 block">
        <span className="tag-mono mb-1.5 block text-sun">Cartas específicas (opcional)</span>
        <textarea value={cards} onChange={(e) => setCards(e.target.value)} rows={2} placeholder="ex.: Pikachu 063, Rare Candy reverse…" className={field} />
      </label>
      <a href={whatsappLink(number, message)} target="_blank" rel="noopener noreferrer" className="btn-stamp mt-5 w-full justify-center">
        <WhatsAppIcon className="h-[18px] w-[18px]" /> Consultar no WhatsApp
      </a>
      <p className="mt-3 text-center text-[11px] text-muted">A mensagem já vai pronta. A resposta é na conversa.</p>
    </div>
  );
}
