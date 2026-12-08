import type { Condition, PublicStatus } from "@/lib/types";

const CONDITION_TONE: Record<Condition, string> = {
  NM: "text-[#7FE3D3] border-[#7FE3D3]/45",
  LP: "text-[#A8D98A] border-[#A8D98A]/45",
  MP: "text-[#FFD38A] border-[#FFD38A]/45",
  HP: "text-[#FFAD7A] border-[#FFAD7A]/45",
  DMG: "text-[#FF8E8E] border-[#FF8E8E]/45",
};

/** Selo de condição no estilo etiqueta de gradação. */
export function ConditionBadge({ condition, className = "" }: { condition: Condition; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-[3px] border bg-ink/70 px-1.5 py-0.5 font-mono text-[10.5px] font-bold tracking-wider ${CONDITION_TONE[condition]} ${className}`}
    >
      {condition}
    </span>
  );
}

const STATUS: Record<PublicStatus, { label: string; cls: string }> = {
  disponivel: { label: "Disponível", cls: "text-ok" },
  reservado: { label: "Reservado", cls: "text-amber" },
  vendido: { label: "Vendido", cls: "text-sold" },
};

export function StatusBadge({ status }: { status: PublicStatus }) {
  const s = STATUS[status];
  return (
    <span className={`tag-mono inline-flex items-center gap-1.5 ${s.cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  );
}
