import Link from "next/link";
import { whatsappLink } from "@/lib/format";
import type { PublicSettings } from "@/lib/types";
import { WhatsAppIcon } from "./icons";
import { Wordmark } from "./wordmark";

function formatPhone(n: string) {
  const d = n.replace(/\D/g, "");
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
}

export function StoreFooter({ settings }: { settings: PublicSettings }) {
  return (
    <footer className="mt-auto border-t border-line bg-ink-deep">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div className="space-y-4">
          <Wordmark name={settings.store_name} />
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Cartas avulsas com foto real e condição avaliada carta a carta. Atendimento direto, sem robô.
          </p>
          {settings.whatsapp_number && (
            <a
              href={whatsappLink(settings.whatsapp_number)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 font-mono text-sm text-fg hover:text-amber"
            >
              <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
              {formatPhone(settings.whatsapp_number)}
            </a>
          )}
        </div>
        <div>
          <p className="tag-mono mb-4 text-muted">Loja</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-amber" href="/catalogo">Catálogo</Link></li>
            <li><Link className="hover:text-amber" href="/venda-sua-colecao">Venda sua coleção</Link></li>
            <li><Link className="hover:text-amber" href="/sobre">Sobre</Link></li>
          </ul>
        </div>
        <div>
          <p className="tag-mono mb-4 text-muted">Políticas</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-amber" href="/como-comprar#pagamento">Pagamento</Link></li>
            <li><Link className="hover:text-amber" href="/como-comprar#envio">Envio</Link></li>
            <li><Link className="hover:text-amber" href="/como-comprar#vendas">Política de vendas</Link></li>
            {settings.instagram_url && (
              <li><a className="hover:text-amber" href={settings.instagram_url} target="_blank" rel="noopener noreferrer">Instagram</a></li>
            )}
            {settings.email && (
              <li><a className="hover:text-amber" href={`mailto:${settings.email}`}>{settings.email}</a></li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-line/60">
        <p className="mx-auto max-w-7xl px-5 py-6 text-xs leading-relaxed text-muted/80 lg:px-8">
          Pokémon e seus personagens são marcas de seus respectivos proprietários. {settings.store_name} é uma loja
          independente, sem afiliação oficial.
        </p>
      </div>
    </footer>
  );
}
