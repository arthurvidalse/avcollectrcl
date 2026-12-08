import { AdminHeader, NextStage } from "@/components/admin/ui";

export default function ReportsPage() {
  return (
    <>
      <AdminHeader title="Relatórios" />
      <NextStage title="Relatórios e análises" items={["Mais vendidas, mais lucrativas e estoque parado", "Margem por raridade/coleção e rentabilidade por fornecedor", "Evolução do capital e desempenho mensal, com exportação CSV"]} />
    </>
  );
}
