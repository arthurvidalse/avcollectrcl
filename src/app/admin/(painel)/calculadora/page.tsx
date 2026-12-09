import { Suspense } from "react";
import { PricingCalculator } from "@/components/admin/pricing-calculator";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";

async function Calculator() {
  const db = await requireAdmin();
  const { data } = await db.from("store_settings").select("default_payment_fee_percent").eq("id", true).maybeSingle();
  return <PricingCalculator defaultFee={Number(data?.default_payment_fee_percent ?? 0)} />;
}

export default function CalculatorPage() {
  return (
    <>
      <AdminHeader title="Calculadora de precificação" desc="Simule vendas e descubra quanto pagar numa carta antes de fechar negócio." />
      <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
        <Calculator />
      </Suspense>
    </>
  );
}
