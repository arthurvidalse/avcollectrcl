import { whatsappLink } from "@/lib/format";
import { WhatsAppIcon } from "./icons";

export function WhatsAppFab({ number }: { number: string }) {
  if (!number) return null;
  return (
    <a
      href={whatsappLink(number, "Olá! Vim pelo site da AV Collectr.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar no WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-line bg-surface py-3 pl-3 pr-4 shadow-[0_10px_30px_-10px_rgb(0_0_0_/_0.8)] transition-transform duration-200 hover:-translate-y-0.5"
    >
      <span className="grid h-8 w-8 place-items-center rounded-full bg-[#25D366]/15">
        <WhatsAppIcon className="h-5 w-5 text-[#25D366]" />
      </span>
      <span className="hidden text-sm font-semibold sm:inline">WhatsApp</span>
    </a>
  );
}
