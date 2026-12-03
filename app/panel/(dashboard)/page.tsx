import { redirect } from "next/navigation";
import { requirePermissionWithFallback } from "@/lib/permissions";
import { PanelLauncher } from "../_components/panel-launcher";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inicio — Panel Presservac" };

/** Inicio: solo los módulos. Los resúmenes y métricas viven dentro de cada módulo. */
export default async function PanelDashboard() {
  const access = await requirePermissionWithFallback("MODULE_DASHBOARD", "view");
  if (!access.ok) redirect(access.redirectTo);

  return (
    <div className="p-6 pb-32 lg:p-8 lg:pb-32">
      <PanelLauncher />
    </div>
  );
}
