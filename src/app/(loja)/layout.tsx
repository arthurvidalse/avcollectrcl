import { Suspense } from "react";
import { StoreFooter } from "@/components/store/footer";
import { StoreHeader } from "@/components/store/header";
import { WhatsAppFab } from "@/components/store/whatsapp-fab";
import { getStoreSettings } from "@/lib/data/catalog";
import { DEFAULT_SETTINGS } from "@/lib/types";

const DEFAULTS = DEFAULT_SETTINGS;

async function DynamicChrome() {
  const settings = await getStoreSettings();
  return (
    <>
      <StoreFooter settings={settings} />
      <WhatsAppFab number={settings.whatsapp_number} />
    </>
  );
}

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <Suspense
        fallback={
          <>
            <StoreFooter settings={DEFAULTS} />
            <WhatsAppFab number={DEFAULTS.whatsapp_number} />
          </>
        }
      >
        <DynamicChrome />
      </Suspense>
    </>
  );
}
