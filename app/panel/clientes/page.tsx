"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MdAdd, MdClose, MdSearch } from "react-icons/md";
import type { ClientRow } from "@/lib/clients";
import { NewClientModal } from "../cotizaciones/_components/quote-builder";

const fmt = (n: number) => (n || 0).toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" }) : "—");

const QUOTE_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  DRAFT: { label: "Borrador", color: "#64748B", bg: "#F1F5F9" },
  SENT: { label: "Enviada", color: "#D97706", bg: "#FEF3C7" },
  APPROVED: { label: "Aprobada", color: "#16A34A", bg: "#DCFCE7" },
  REJECTED: { label: "Rechazada", color: "#DC2626", bg: "#FEE2E2" },
  EXPIRED: { label: "Vencida", color: "#94A3B8", bg: "#F1F5F9" },
};

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "registered", label: "Registrados" },
  { key: "prospect", label: "Solo en cotizaciones" },
  { key: "balance", label: "Con saldo pendiente" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export default function ClientesPage() {
  const [rows, setRows] = useState<ClientRow[] | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [detail, setDetail] = useState<ClientRow | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const d = await fetch("/api/panel/clientes").then((r) => r.json()).catch(() => null);
    setRows(d?.clients ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => {
    const r = rows ?? [];
    return {
      all: r.length,
      registered: r.filter((c) => c.registered).length,
      prospect: r.filter((c) => !c.registered).length,
      balance: r.filter((c) => c.balance > 0).length,
    };
  }, [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows ?? []).filter((c) =>
      (filter === "all" || (filter === "registered" ? c.registered : filter === "prospect" ? !c.registered : c.balance > 0)) &&
      (!q || [c.name, c.nit, c.contact, c.email, c.phone, c.city].filter(Boolean).join(" ").toLowerCase().includes(q)));
  }, [rows, search, filter]);

  return (
    <div className="p-6 pb-32 lg:p-8 lg:pb-32">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#94A3B8]">Comercial</p>
          <h1 className="mt-1 text-2xl font-black text-[#051C46]">Clientes</h1>
          <p className="mt-0.5 text-sm text-[#64748B]">Todos los clientes: los registrados y los que solo aparecen en cotizaciones, con su historial.</p>
        </div>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#D60517] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B00413]">
          <MdAdd size={18} /> Nuevo cliente
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <MdSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre, NIT, contacto, correo o ciudad" className="w-80 rounded-xl border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#051C46]" />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition-colors ${filter === f.key ? "border-[#051C46] bg-[#051C46] text-white" : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#E8EDF3]"}`}
            >
              {f.label} <span className={filter === f.key ? "text-white/70" : "text-[#94A3B8]"}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {rows === null ? (
        <div className="flex h-40 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D60517] border-t-transparent" /></div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-[#F8FAFC] text-left text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">
              <tr>{["Cliente", "NIT / C.C.", "Contacto", "Ciudad", "Cotizaciones", "Aprobado", "Saldo pendiente", "Última actividad"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.key} onClick={() => setDetail(c)} className="cursor-pointer border-t border-[#F1F5F9] transition-colors duration-150 hover:bg-[#E8EDF3]">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#051C46]">{c.name}</p>
                    <p className="text-[11px] text-[#94A3B8]">{c.registered ? "Registrado" : "Solo en cotizaciones"}</p>
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">{c.nit || "—"}</td>
                  <td className="px-4 py-3 text-[#64748B]">
                    <p>{c.contact || "—"}</p>
                    {c.phone && <p className="text-[11px] text-[#94A3B8]">{c.phone}</p>}
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">{c.city || "—"}</td>
                  <td className="px-4 py-3 font-semibold text-[#1A1A1A]">{c.quoteCount}{c.approvedCount > 0 && <span className="ml-1 text-xs font-normal text-[#16A34A]">· {c.approvedCount} {c.approvedCount === 1 ? "aprobada" : "aprobadas"}</span>}</td>
                  <td className="px-4 py-3 font-bold text-[#1A1A1A]">{c.approvedTotal ? fmt(c.approvedTotal) : "—"}</td>
                  <td className={`px-4 py-3 font-bold ${c.balance > 0 ? "text-[#DC2626]" : "text-[#CBD5E1]"}`}>{c.balance > 0 ? fmt(c.balance) : "—"}</td>
                  <td className="px-4 py-3 text-[#64748B]">{date(c.lastActivity)}</td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-[#94A3B8]">{rows.length === 0 ? "Todavía no hay clientes." : "Ningún cliente coincide con la búsqueda."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {detail && <ClientDetail c={detail} onClose={() => setDetail(null)} />}
      {adding && (
        <NewClientModal
          initialName={search.trim()}
          initialNit=""
          initialContact=""
          onClose={() => setAdding(false)}
          onCreated={() => { setAdding(false); load(); }}
        />
      )}
    </div>
  );
}

/** Ficha del cliente: datos de contacto, resumen y todas sus cotizaciones. */
function ClientDetail({ c, onClose }: { c: ClientRow; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const info: [string, string | null][] = [
    ["NIT / C.C.", c.nit], ["Contacto", c.contact], ["Correo", c.email], ["Teléfono", c.phone],
    ["Dirección", c.address], ["Ciudad", c.city], ["Cliente desde", c.createdAt ? date(c.createdAt) : null],
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside className="flex h-full w-full max-w-xl flex-col overflow-hidden bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-[#E2E8F0] px-6 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">{c.registered ? "Cliente registrado" : "Solo en cotizaciones"}</p>
            <h2 className="text-xl font-black text-[#051C46]">{c.name}</h2>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-full p-2 text-[#64748B] hover:bg-[#F1F5F9]"><MdClose size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#F8FAFC] p-3"><p className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">Cotizaciones</p><p className="mt-1 text-lg font-black text-[#051C46]">{c.quoteCount}</p></div>
            <div className="rounded-xl bg-[#F8FAFC] p-3"><p className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">Aprobado</p><p className="mt-1 text-lg font-black text-[#16A34A]">{fmt(c.approvedTotal)}</p></div>
            <div className="rounded-xl bg-[#F8FAFC] p-3"><p className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">Saldo pendiente</p><p className={`mt-1 text-lg font-black ${c.balance > 0 ? "text-[#DC2626]" : "text-[#94A3B8]"}`}>{fmt(c.balance)}</p></div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {info.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]">{k}</dt>
                <dd className="mt-0.5 break-words font-semibold text-[#1A1A1A]">{v || "—"}</dd>
              </div>
            ))}
          </dl>

          <h3 className="mb-2 mt-6 text-sm font-black text-[#051C46]">Cotizaciones</h3>
          {c.quotes.length === 0 ? (
            <p className="rounded-xl border-2 border-dashed border-[#E2E8F0] p-6 text-center text-sm text-[#94A3B8]">Este cliente todavía no tiene cotizaciones.</p>
          ) : (
            <div className="divide-y divide-[#F1F5F9] overflow-hidden rounded-xl border border-[#E2E8F0]">
              {c.quotes.map((q) => {
                const st = QUOTE_STATUS[q.status] ?? QUOTE_STATUS.DRAFT;
                return (
                  <Link key={q.id} href={`/panel/cotizaciones/${q.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors duration-150 hover:bg-[#E8EDF3]">
                    <div className="min-w-0">
                      <p><b className="text-[#D60517]">Cot. {q.number}</b> <span className="ml-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase" style={{ color: st.color, background: st.bg }}>{st.label}</span></p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">{date(q.createdAt)} · {q.sellerName}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold text-[#1A1A1A]">{fmt(q.total)}</p>
                      {q.status === "APPROVED" && q.paymentStatus === "CONFIRMED" && q.total - q.paid > 0 && (
                        <p className="text-[11px] font-semibold text-[#DC2626]">Saldo {fmt(q.total - q.paid)}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-[#E2E8F0] px-6 py-4">
          <Link href="/panel/cotizaciones/nueva" className="block w-full rounded-xl bg-[#051C46] py-2.5 text-center text-sm font-bold text-white hover:bg-[#0A2A63]">+ Nueva cotización</Link>
        </div>
      </aside>
    </div>
  );
}
