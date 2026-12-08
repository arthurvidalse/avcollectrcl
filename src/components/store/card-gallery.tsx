"use client";

import Image from "next/image";
import { useState } from "react";
import { CardTilt } from "./card-tilt";
import { EmptyCard } from "./card-tile";

export function CardGallery({ urls, alt }: { urls: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  if (urls.length === 0) {
    return <div className="mx-auto w-full max-w-sm"><EmptyCard label="foto em breve" /></div>;
  }
  return (
    <div className="mx-auto w-full max-w-md">
      <CardTilt className="relative">
        <div className="card-frame bg-surface shadow-[0_40px_80px_-30px_rgb(0_0_0_/_0.9)]">
          <Image src={urls[active]} alt={alt} fill priority sizes="(min-width: 1024px) 440px, 90vw" className="object-cover" />
        </div>
        <span className="holo rounded-[4.5%/3.2%]" />
      </CardTilt>
      {urls.length > 1 && (
        <div className="mt-5 flex gap-3">
          {urls.map((u, i) => (
            <button
              key={u}
              onClick={() => setActive(i)}
              aria-label={`Foto ${i + 1}`}
              className={`card-frame w-16 border-2 ${i === active ? "border-amber" : "border-transparent opacity-60 hover:opacity-100"}`}
            >
              <Image src={u} alt="" fill sizes="64px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
