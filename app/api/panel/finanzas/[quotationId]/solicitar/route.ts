import { requirePermission } from "@/lib/permissions";
import { financeErrorResponse, sendToFinance } from "@/lib/finance";
import { broadcastPanelUpdate } from "@/lib/realtime";

/** Comercial manda a finanzas una cotización aprobada que aún no ha pasado por allá. */
export async function POST(_: Request, { params }: { params: Promise<{ quotationId: string }> }) {
  const access = await requirePermission("MODULE_COTIZACIONES", "edit");
  if (!access.ok) return Response.json({ error: "No autorizado" }, { status: access.status });
  const { quotationId } = await params;
  try {
    await sendToFinance(access.user, quotationId);
    broadcastPanelUpdate("payments").catch(() => {});
    return Response.json({ ok: true });
  } catch (e) {
    return financeErrorResponse(e);
  }
}
