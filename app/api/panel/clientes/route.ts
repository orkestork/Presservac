import { requirePermission } from "@/lib/permissions";
import { listClients } from "@/lib/clients";

/** Módulo Clientes: todos los clientes, registrados y los que solo están en cotizaciones. */
export async function GET() {
  const access = await requirePermission("MODULE_COTIZACIONES", "view");
  if (!access.ok) return Response.json({ error: "No autorizado" }, { status: access.status });
  return Response.json({ clients: await listClients() });
}
