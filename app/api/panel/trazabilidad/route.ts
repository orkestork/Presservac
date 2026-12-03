import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

/**
 * Trazabilidad: un solo pedido (la cotización) con la etapa en la que va,
 * derivada de la cadena Cotización → Finanzas → Ficha comercial → Diseño →
 * Revisión comercial → Producción → Saldo → Despacho → En ruta → Entregado → Cerrado.
 * Solo lectura; cada tarjeta enlaza a la pantalla donde se hace la acción.
 */

// Orden de las etapas de despacho (FulfillmentStage) para hallar el "cuello de botella".
const FULFILL_ORDER = ["PRODUCTION", "BALANCE_CHECK", "LOGISTICS", "IN_TRANSIT", "DELIVERED", "CLOSED"] as const;

type StageKey =
  | "COTIZACION" | "PAGO" | "FICHA" | "DISENO" | "REVISION" | "PRODUCCION"
  | "SALDO" | "DESPACHO" | "RUTA" | "ENTREGADO" | "CERRADO";

const FULFILL_TO_STAGE: Record<string, StageKey> = {
  PRODUCTION: "PRODUCCION", BALANCE_CHECK: "SALDO", LOGISTICS: "DESPACHO",
  IN_TRANSIT: "RUTA", DELIVERED: "ENTREGADO", CLOSED: "CERRADO",
};

export async function GET() {
  const access = await requirePermission("MODULE_PEDIDOS", "view");
  if (!access.ok) return Response.json({ error: "No autorizado" }, { status: access.status });
  if (!prisma) return Response.json({ pedidos: [] });

  const rows = await prisma.quotation.findMany({
    where: { status: { in: ["DRAFT", "SENT", "APPROVED"] } },
    orderBy: { updatedAt: "desc" },
    take: 300,
    select: {
      id: true, number: true, clientName: true, clientCity: true, status: true,
      paymentStatus: true, paymentRequestedAt: true, paymentConfirmedAt: true,
      approvedAt: true, createdAt: true, updatedAt: true,
      seller: { select: { fullName: true } },
      items: { take: 1, orderBy: { order: "asc" }, select: { name: true, reference: true } },
      designRequests: { select: { id: true, status: true, designer: { select: { fullName: true } }, updatedAt: true } },
      plantOrders: {
        where: { status: { not: "CANCELLED" } },
        select: {
          id: true, number: true, reference: true, quantity: true, status: true, stage: true,
          releasedAt: true, balanceApprovedAt: true, closedAt: true, updatedAt: true,
          shipment: { select: { driverName: true, dispatchedAt: true, deliveredAt: true } },
        },
      },
    },
  });

  const pedidos = rows.map((q) => {
    const designs = q.designRequests.filter((d) => d.status !== "CANCELLED");
    const inReview = designs.find((d) => d.status === "COMMERCIAL_REVIEW");
    const design = inReview ?? designs.find((d) => d.status !== "APPROVED") ?? designs[0];
    const refName = q.plantOrders[0]?.reference || q.items[0]?.name || q.items[0]?.reference || "Sin referencia";

    let stage: StageKey;
    let responsable: string | null = null;
    let since: Date = q.updatedAt;
    let href = `/panel/cotizaciones/${q.id}`;
    let actionLabel = "Abrir cotización";
    let plantNumber: number | null = null;

    if (q.plantOrders.length > 0) {
      // Pedido con producción: su etapa es la del plant order menos avanzado (el cuello).
      const po = [...q.plantOrders].sort(
        (a, b) => FULFILL_ORDER.indexOf(a.stage) - FULFILL_ORDER.indexOf(b.stage),
      )[0];
      plantNumber = po.number;
      stage = FULFILL_TO_STAGE[po.stage] ?? "PRODUCCION";
      since = po.closedAt ?? po.balanceApprovedAt ?? po.releasedAt ?? po.updatedAt;
      switch (stage) {
        case "PRODUCCION":
          responsable = "Producción"; href = `/panel/planta/${po.id}`; actionLabel = "Abrir en Producción"; break;
        case "SALDO":
          responsable = "Finanzas"; href = "/panel/finanzas?tab=saldos"; actionLabel = "Verificar saldo"; break;
        case "DESPACHO":
          responsable = "Despachos"; href = "/panel/despachos"; actionLabel = "Coordinar envío"; break;
        case "RUTA":
          responsable = po.shipment?.driverName || "Conductor"; href = "/panel/despachos"; actionLabel = "Ver entrega"; break;
        case "ENTREGADO":
          responsable = "Finanzas"; href = "/panel/finanzas"; actionLabel = "Cerrar pedido"; break;
        case "CERRADO":
          responsable = null; href = `/panel/cotizaciones/${q.id}`; actionLabel = "Ver pedido"; break;
      }
    } else if (q.paymentStatus === "REQUESTED") {
      stage = "PAGO"; responsable = "Finanzas"; since = q.paymentRequestedAt ?? q.updatedAt;
      href = "/panel/finanzas"; actionLabel = "Confirmar pago";
    } else if (inReview) {
      stage = "REVISION"; responsable = q.seller.fullName; since = inReview.updatedAt;
      href = `/panel/diseno/${inReview.id}`; actionLabel = "Revisar arte";
    } else if (design) {
      stage = "DISENO"; responsable = design.designer?.fullName || "Diseño";
      since = design.updatedAt;
      href = `/panel/diseno/${design.id}`; actionLabel = "Ver diseño";
    } else if (q.paymentStatus === "CONFIRMED") {
      stage = "FICHA"; responsable = q.seller.fullName; since = q.paymentConfirmedAt ?? q.updatedAt;
      href = `/panel/cotizaciones/${q.id}/ficha`; actionLabel = "Llenar ficha";
    } else {
      stage = "COTIZACION"; responsable = q.seller.fullName;
      since = q.approvedAt ?? q.createdAt;
      href = `/panel/cotizaciones/${q.id}`; actionLabel = q.status === "APPROVED" ? "Enviar a Finanzas" : "Abrir cotización";
    }

    const days = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 864e5));

    return {
      id: q.id, number: q.number, plantNumber, clientName: q.clientName, clientCity: q.clientCity,
      reference: refName, seller: q.seller.fullName, responsable, stage, days,
      href, actionLabel,
    };
  });

  return Response.json({ pedidos });
}
