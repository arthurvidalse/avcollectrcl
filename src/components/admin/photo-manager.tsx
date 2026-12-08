"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { photoUrl } from "@/lib/supabase/env";
import { getBrowserClient } from "@/lib/supabase/browser";

type Photo = { id: string; storage_path: string; position: number };

const MAX_SIDE = 1600;

/** Redimensiona para no máximo 1600px no maior lado e converte para WebP. */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao comprimir"))), "image/webp", 0.85),
  );
}

export function PhotoManager({ cardId, photos }: { cardId: string; photos: Photo[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const db = getBrowserClient();
    setError(null);
    let pos = photos.reduce((m, p) => Math.max(m, p.position), -1) + 1;
    try {
      for (const [i, file] of Array.from(files).entries()) {
        setBusy(`Enviando ${i + 1} de ${files.length}…`);
        const blob = await compress(file);
        const path = `${cardId}/${crypto.randomUUID()}.webp`;
        const up = await db.storage.from("card-photos").upload(path, blob, { contentType: "image/webp" });
        if (up.error) throw up.error;
        const ins = await db.from("card_photos").insert({ card_id: cardId, storage_path: path, position: pos++ });
        if (ins.error) {
          await db.storage.from("card-photos").remove([path]);
          throw ins.error;
        }
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove(p: Photo) {
    const db = getBrowserClient();
    setBusy("Removendo…");
    setError(null);
    const del = await db.from("card_photos").delete().eq("id", p.id);
    if (del.error) setError(del.error.message);
    else await db.storage.from("card-photos").remove([p.storage_path]);
    setBusy(null);
    router.refresh();
  }

  async function makeCover(p: Photo) {
    const db = getBrowserClient();
    setBusy("Reordenando…");
    const min = photos.reduce((m, x) => Math.min(m, x.position), 0);
    const { error } = await db.from("card_photos").update({ position: min - 1 }).eq("id", p.id);
    if (error) setError(error.message);
    setBusy(null);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap gap-4">
        {photos.map((p, i) => (
          <div key={p.id} className="w-28">
            <div className="card-frame bg-surface">
              <Image src={photoUrl(p.storage_path)} alt="" fill sizes="112px" className="object-cover" />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px]">
              {i === 0 ? <span className="text-amber">capa</span> : (
                <button type="button" onClick={() => makeCover(p)} className="text-muted hover:text-fg">tornar capa</button>
              )}
              <button type="button" onClick={() => remove(p)} className="text-vermilion hover:underline">remover</button>
            </div>
          </div>
        ))}
        <label className="card-frame card-empty grid w-28 cursor-pointer place-items-center text-center text-xs text-muted hover:text-fg">
          <span className="relative z-10 px-2">+ adicionar fotos</span>
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => upload(e.target.files)} disabled={!!busy} />
        </label>
      </div>
      {busy && <p className="tag-mono mt-3 text-amber">{busy}</p>}
      {error && <p className="mt-3 text-sm text-vermilion">{error}</p>}
      <p className="mt-3 text-xs text-muted">As fotos são reduzidas para até 1600px e convertidas para WebP antes do envio.</p>
    </div>
  );
}
