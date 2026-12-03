"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MdArrowForward, MdRefresh, MdOutlineInbox } from "react-icons/md";
import { useRealtimeRefresh } from "@/lib/hooks/use-realtime-refresh";

type Pedido = {
  id: string; number: string; plantNumber: number | null; clientName: string; clientCity: string | null;
  reference: string; seller: string; responsable: string | null; stage: string; days: number;
  href: string; actionLabel: string;
};

// Las columnas del tablero, en el orden real del flujo.
// Cada columna dice qué app del inicio la tiene (area, mismo nombre que en el lanzador) y qué se hace ahí (does).
const COLUMNS: { key: string; label: string; area: string; does: string; color: string }[] = [
  { key: "COTIZACION", label: "Cotización", area: "Comercial", does: "Crea la cotización, la envía y marca si el cliente la aprobó", color: "#051C46" },
  { key: "PAGO", label: "Pago", area: "Finanzas", does: "Confirma el pago y revisa que el cliente esté libre de deudas", color: "#0F766E" },
  { key: "FICHA", label: "Ficha del pedido", area: "Comercial", does: "Completa los datos del cliente y del producto: etiqueta, textos, etc.", color: "#051C46" },
  { key: "DISENO", label: "Diseño del arte", area: "Diseño", does: "Hace el arte con la ficha y lo revisa internamente", color: "#6D28D9" },
  { key: "REVISION", label: "Revisión del arte", area: "Comercial", does: "Revisa ortografía y que sea lo que pidió el cliente; da el OK", color: "#051C46" },
  { key: "PRODUCCION", label: "Producción", area: "Producción", does: "Fabrica el pedido fase por fase hasta liberarlo a despacho", color: "#D60517" },
  { key: "SALDO", label: "Saldo", area: "Finanzas", does: "Verifica que el saldo esté pagado antes de despachar", color: "#0F766E" },
  { key: "DESPACHO", label: "Despacho", area: "Despachos", does: "Coordina el envío: vehículo propio, transportadora o recoge", color: "#2563EB" },
  { key: "RUTA", label: "En ruta", area: "Despachos", does: "El conductor lleva el pedido y registra la entrega con firma y fotos", color: "#15803D" },
  { key: "ENTREGADO", label: "Entregado", area: "Finanzas", does: "Revisa la entrega y finaliza el pedido", color: "#0F766E" },
  { key: "CERRADO", label: "Cerrado", area: "Trazabilidad", does: "Pedido finalizado; queda en el historial", color: "#64748B" },
];

function daysChip(d: number) {
  if (d >= 6) return { bg: "#FEE2E2", fg: "#B91C1C" };
  if (d >= 3) return { bg: "#FEF3C7", fg: "#B45309" };
  return { bg: "#F1F5F9", fg: "#475569" };
}

function Card({ p, color }: { p: Pedido; color: string }) {
  const chip = daysChip(p.days);
  return (
    <div className="rounded-2xl border border-[#E8ECF3] bg-white p-3.5 shadow-sm transition hover:shadow-md" style={{ borderTopColor: color, borderTopWidth: 3 }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-black text-[#051C46]">#{p.number}</span>
        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums" style={{ background: chip.bg, color: chip.fg }}>
          {p.days === 0 ? "hoy" : `${p.days} d`}
        </span>
      </div>
      <p className="mt-1.5 text-sm font-bold leading-tight text-[#0B1B38]">{p.clientName}</p>
      <p className="mt-0.5 line-clamp-2 text-xs text-[#64748B]">{p.reference}</p>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        {p.responsable ? <span className="truncate">{p.responsable}</span> : <span>Finalizado</span>}
        {p.clientCity ? <span className="truncate">· {p.clientCity}</span> : null}
      </div>
      <Link
        href={p.href}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition hover:opacity-90"
        style={{ background: color }}
      >
        {p.actionLabel}
        <MdArrowForward size={15} />
      </Link>
    </div>
  );
}

export default function TrazabilidadPage() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/panel/trazabilidad", { cache: "no-store" });
      const d = await r.json();
      setPedidos(Array.isArray(d.pedidos) ? d.pedidos : []);
    } catch {
      setPedidos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useRealtimeRefresh(["fulfillment", "plant"], load);

  const total = pedidos?.length ?? 0;
  const activos = pedidos?.filter((p) => p.stage !== "CERRADO").length ?? 0;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[#051C46]">Trazabilidad de pedidos</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Todos los pedidos y en qué etapa va cada uno. {activos} activos · {total} en total.
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#334155] transition hover:bg-[#F8FAFC]"
        >
          <MdRefresh size={17} className={loading ? "animate-spin" : ""} /> Actualizar
        </button>
      </header>

      {pedidos === null ? (
        <div className="mt-16 text-center text-sm text-[#94A3B8]">Cargando pedidos…</div>
      ) : total === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-2 text-center text-[#94A3B8]">
          <MdOutlineInbox size={40} />
          <p className="text-sm">Aún no hay pedidos en el flujo.</p>
        </div>
      ) : (
        <div className="mt-5 flex snap-x gap-4 overflow-x-auto pb-4" style={{ scrollSnapType: "x proximity" }}>
          {COLUMNS.map((col) => {
            const cards = (pedidos ?? []).filter((p) => p.stage === col.key);
            return (
              <section key={col.key} className="flex w-[260px] shrink-0 snap-start flex-col" style={{ minWidth: 260 }}>
                <div className="sticky top-0 z-10 mb-3 rounded-xl bg-white/80 px-1 py-1 backdrop-blur">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: col.color }} />
                      <h2 className="truncate text-sm font-black text-[#0B1B38]">{col.label}</h2>
                      <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide" style={{ color: col.color, background: `${col.color}14` }}>{col.area}</span>
                    </div>
                    <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#475569]">{cards.length}</span>
                  </div>
                  <p className="mt-1 min-h-[30px] pl-[18px] text-[11px] leading-snug text-[#64748B]">{col.does}</p>
                </div>
                <div className="flex flex-col gap-3">
                  {cards.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E2E8F0] py-6 text-center text-[11px] text-[#CBD5E1]">—</div>
                  ) : (
                    cards.map((p) => <Card key={p.id} p={p} color={col.color} />)
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
