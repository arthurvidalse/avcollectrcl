import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function CalculatorPage() {
  return (
    <>
      <AdminHeader title="Calculadora de precificação" />
      <NextStage title="Simulador de compra e venda" items={["Custo total, lucro bruto e líquido, margem, ROI e markup", "Preço mínimo de venda e preço para atingir uma margem", "Cálculo inverso: preço máximo a pagar por uma carta"]} />
    </>
  );
}
