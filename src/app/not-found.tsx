import Link from "next/link";
import { EmptyCard } from "@/components/store/card-tile";
import { Wordmark } from "@/components/store/wordmark";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 text-center">
      <Wordmark />
      <div className="w-32 rotate-6"><EmptyCard label="404" /></div>
      <div>
        <h1 className="font-display text-4xl font-extrabold">Bolso vazio.</h1>
        <p className="mt-3 text-muted">Essa página não está no fichário. Talvez a carta já tenha sido vendida.</p>
      </div>
      <Link href="/catalogo" className="btn-stamp">Ver catálogo</Link>
    </div>
  );
}
