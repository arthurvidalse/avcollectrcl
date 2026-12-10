import Image from "next/image";

/** Bolt genérico (raio), sem símbolos oficiais. */
export function Bolt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M13.5 1 4 13.5h6.2L8.8 23 20 9.6h-6.4L13.5 1Z" fill="currentColor" stroke="#0b0e1c" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function MiniCard({ className, style }: { className: string; style?: React.CSSProperties }) {
  return (
    <div className={`floaty absolute z-10 w-16 sm:w-24 ${className}`} style={style} aria-hidden>
      <div className="card-frame border-2 border-[#0b0e1c] shadow-2xl">
        <div className="absolute inset-0 bg-[linear-gradient(140deg,var(--color-holo-1),var(--color-holo-2),var(--color-holo-3),var(--color-holo-4))] opacity-90" />
        <div className="absolute inset-[7%] rounded-[3%] border border-white/50 bg-ink/30" />
      </div>
    </div>
  );
}

/** Logo da loja em destaque, como uma figurinha sobre raios de explosão. */
export function LogoHero() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[260px] sm:max-w-[400px] lg:max-w-[520px]">
      {/* raios girando bem devagar atrás da logo */}
      <div className="sunburst spin-slow absolute -inset-[30%] rounded-full [--ray:0.14] [mask-image:radial-gradient(circle,black_25%,transparent_68%)]" aria-hidden />
      <div className="absolute inset-[6%] rounded-full bg-flame/40 blur-3xl" aria-hidden />

      <MiniCard className="-left-1 top-[2%] sm:-left-6" style={{ "--r": "-14deg" } as React.CSSProperties} />
      <MiniCard className="-right-1 bottom-[2%] sm:-right-5" style={{ "--r": "12deg", animationDelay: "-3s" } as React.CSSProperties} />
      <Bolt className="floaty absolute right-[2%] top-0 z-10 h-12 w-12 sm:h-14 sm:w-14 text-sun drop-shadow-[0_6px_0_rgba(0,0,0,0.35)] sm:right-2" />
      <Bolt className="floaty absolute bottom-[4%] left-[4%] z-10 h-10 w-10 text-sun [--r:-20deg] [animation-delay:-2s]" />

      <div className="sticker relative mx-auto mt-[9%] w-[82%] -rotate-3 overflow-hidden rounded-[28px] transition-transform duration-500 hover:rotate-0">
        <Image src="/logo-av.webp" alt="AV Collectr" width={900} height={900} priority sizes="(min-width: 1024px) 430px, 80vw" className="block h-auto w-full" />
      </div>
    </div>
  );
}
