"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MdAttachMoney, MdCheckCircle, MdPalette } from "react-icons/md";
import { DESIGN_STATUS } from "@/lib/design-status";
import { useRealtimeRefresh } from "@/lib/hooks/use-realtime-refresh";

type Req = { id: string; reference: string; status: string; latest: { version: number } | null; myTurn: boolean };
type Pay = {
  status: "NONE" | "REQUESTED" | "CONFIRMED"; financeNote: string | null; proof: { name: string | null } | null;
  total: number; paid: number; confirmedAt: string | null;
  payments: { id: string; kindLabel: string; amount: number; paidAt: string }[];
};
const money = (n: number) => (n || 0).toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
type Op = { id: string; number: number; reference: string; status: string; stage: string; current: { name: string; status: string } | null; progress: { done: number; total: number } };
type QItem = { name: string; reference: string | null; structure: string | null; bagType: string | null; widthCm: number | null; lengthCm: number | null; microns: number | null };

const num = (n: number | null) => (n == null ? "" : n.toLocaleString("es-CO", { maximumFractionDigits: 1 }));
const describe = (i: QItem) =>
  [i.structure === "LAMINADO" ? "Laminado" : i.structure ? "PAPE" : null, i.widthCm && i.lengthCm ? `${num(i.widthCm)} × ${num(i.lengthCm)} cm` : null, i.microns ? `${i.microns} µ` : null]
    .filter(Boolean).join(" · ");

/**
 * Flujo después de la cotización: aprobada → Finanzas (pago y cliente al día) →
 * Comercial llena la ficha → Diseño → Comercial revisa el arte → Producción.
 */
export function DesignPanel({ quotationId, quotationNumber, closed, approved }: { quotationId: string; quotationNumber: string; closed?: boolean; approved?: boolean }) {
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [open, setOpen] = useState(false);
  const [ops, setOps] = useState<Op[]>([]);
  const [pay, setPay] = useState<Pay | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/panel/diseno?cotizacion=${quotationId}`);
    if (r.status === 401 || r.status === 403) { setAllowed(false); return; }
    const d = await r.json().catch(() => ({}));
    setReqs(d.requests ?? []);
    const p = await fetch(`/api/panel/planta?cotizacion=${quotationId}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    setOps(p?.orders ?? []);
    const f = await fetch(`/api/panel/finanzas/${quotationId}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    setPay(f);
  }, [quotationId]);

  const uploadProof = async (file: File) => {
    setUploading(true);
    const fd = new FormData(); fd.append("file", file);
    await fetch(`/api/panel/finanzas/${quotationId}/soporte`, { method: "POST", body: fd }).catch(() => {});
    setUploading(false);
    load();
  };
  const sendToFinance = async () => {
    setSending(true); setSendError(null);
    const r = await fetch(`/api/panel/finanzas/${quotationId}/solicitar`, { method: "POST" }).catch(() => null);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) setSendError(d.error ?? "No se pudo enviar a Finanzas");
    setSending(false);
    load();
  };
  // Se recarga también al aprobarse la cotización: en ese momento pasa sola a Finanzas.
  useEffect(() => { load(); }, [load, approved]);
  useRealtimeRefresh(["design", "plant", "payments"], load);

  if (!allowed || reqs === null) return null;
  const active = reqs.filter((r) => r.status !== "CANCELLED");
  // Antes de que el cliente apruebe no hay nada que hacer aquí: no se muestra.
  if (!approved && active.length === 0 && ops.length === 0) return null;

  const paid = pay?.status === "CONFIRMED";
  const lastPay = pay?.payments[0];
  const payText = lastPay ? `${lastPay.kindLabel.toLowerCase()}${lastPay.amount ? ` de ${money(lastPay.amount)}` : ""}` : "pago";
  // Una sola etapa a la vista, con su ícono, una frase y su acción.
  const phase: "send" | "finance" | "ficha" | "design" =
    active.length > 0 || ops.length > 0 ? "design" : paid ? "ficha" : pay?.status === "REQUESTED" ? "finance" : "send";
  const view = {
    send:    { icon: <MdAttachMoney size={20} />, tone: "bg-[#CCFBF1] text-[#0F766E]", title: "Finanzas", text: "Esta cotización aprobada aún no ha pasado a Finanzas." },
    finance: { icon: <MdAttachMoney size={20} />, tone: "bg-[#FFEDD5] text-[#C2410C]", title: "En Finanzas", text: "Finanzas está confirmando el pago y que el cliente esté al día." },
    ficha:   { icon: <MdCheckCircle size={20} />, tone: "bg-[#DCFCE7] text-[#15803D]", title: "Pago confirmado", text: `✓ Finanzas confirmó el ${payText}. Ahora llena la ficha.` },
    design:  { icon: <MdPalette size={20} />, tone: "bg-[#FCE7F3] text-[#BE185D]", title: "Diseño del arte", text: `${active.filter((r) => r.status === "APPROVED").length} de ${active.length} arte(s) aprobado(s)` },
  }[phase];

  return (
    <section className="mb-6 rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${view.tone}`}>{view.icon}</span>
          <div className="min-w-0">
            <p className="text-sm font-black text-[#051C46]">{view.title}</p>
            <p className="text-xs text-[#64748B]">{view.text}</p>
          </div>
        </div>
        {!closed && (
          <div className="flex flex-wrap items-center gap-2">
            {phase === "send" && (
              <button onClick={sendToFinance} disabled={sending} className="rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
                {sending ? "Enviando…" : "Enviar a Finanzas →"}
              </button>
            )}
            {phase === "finance" && (
              <>
                {pay?.proof && <a href={`/api/panel/finanzas/${quotationId}/soporte`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#051C46] underline">Ver comprobante</a>}
                <label className="cursor-pointer rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-bold text-[#051C46] hover:bg-[#F8FAFC]">
                  {uploading ? "Subiendo…" : pay?.proof ? "Cambiar comprobante" : "Adjuntar comprobante del cliente"}
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => e.target.files?.[0] && uploadProof(e.target.files[0])} />
                </label>
              </>
            )}
            {(phase === "ficha" || (phase === "design" && paid)) && (
              <button onClick={() => setOpen(true)} className={phase === "ficha" ? "rounded-xl bg-[#051C46] px-4 py-2 text-sm font-bold text-white hover:opacity-90" : "rounded-xl border border-[#CBD5E1] px-3 py-2 text-xs font-bold text-[#051C46] hover:bg-[#F8FAFC]"}>
                {phase === "ficha" ? "Llenar ficha y pasar a diseño →" : "+ Otra referencia a diseño"}
              </button>
            )}
          </div>
        )}
      </div>
      {phase === "finance" && pay?.financeNote && (
        <p className="mt-3 rounded-lg bg-[#FEF3C7] px-3 py-1.5 text-xs text-[#92400E]">Finanzas dice: “{pay.financeNote}”</p>
      )}
      {sendError && <p className="mt-3 text-xs font-semibold text-[#DC2626]">{sendError}</p>}
      {active.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {active.map((r) => {
            const m = DESIGN_STATUS[r.status];
            return (
              <Link key={r.id} href={`/panel/diseno/${r.id}`} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm hover:shadow-sm ${r.myTurn ? "border-[#D60517]" : "border-[#E2E8F0]"}`}>
                <span className="font-bold text-[#1A1A1A]">{r.reference}</span>
                {r.latest && <span className="text-xs text-[#94A3B8]">v{r.latest.version}</span>}
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ color: m.color, background: m.bg }}>{m.label}</span>
                {r.myTurn && <span className="text-[10px] font-black uppercase text-[#D60517]">Te toca</span>}
              </Link>
            );
          })}
        </div>
      )}
      {ops.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F1F5F9] pt-3">
          <span className="self-center text-xs font-bold text-[#94A3B8]">Producción:</span>
          {ops.map((o) => (
            <Link key={o.id} href={`/panel/planta/${o.id}`} className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm hover:shadow-sm">
              <span className="font-black text-[#D60517]">OP-{o.number}</span>
              <span className="font-bold text-[#1A1A1A]">{o.reference}</span>
              <span className="text-xs text-[#64748B]">
                {o.status === "DONE" ? (o.stage === "CLOSED" ? "✓ Finalizado" : o.stage === "DELIVERED" ? "✓ Entregado" : o.stage === "IN_TRANSIT" ? "En entrega" : o.stage === "LOGISTICS" ? "En logística" : o.stage === "BALANCE_CHECK" ? "Finanzas: saldo" : "✓ Producida") : o.status === "CANCELLED" ? "Cancelada" : o.current ? `${o.current.status === "IN_PROGRESS" ? "En" : "Sigue:"} ${o.current.name}` : ""} · {o.progress.done}/{o.progress.total}
              </span>
            </Link>
          ))}
        </div>
      )}
      {open && <SendToDesignModal quotationId={quotationId} quotationNumber={quotationNumber} existing={active.map((r) => r.reference)} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />}
    </section>
  );
}

// Ficha comercial GENÉRICA: los campos definitivos los define el cliente más adelante.
// Se guarda como texto ordenado en las instrucciones del arte (brief), sin cambiar la base de datos.
type FichaField = { key: string; label: string; placeholder?: string; long?: boolean; options?: string[] };
const FICHA: { title: string; fields: FichaField[] }[] = [
  { title: "Datos del cliente", fields: [
    { key: "marca", label: "Marca o nombre comercial" },
    { key: "aprueba", label: "Quién aprueba el arte" },
    { key: "contactoArte", label: "Teléfono o correo de quien aprueba" },
  ] },
  { title: "Producto", fields: [
    { key: "producto", label: "Nombre del producto" },
    { key: "contenido", label: "Contenido neto / presentación", placeholder: "Ej. 250 g, 1 kg" },
    { key: "tipo", label: "Tipo de producto", placeholder: "Ej. café molido, snack, granos" },
  ] },
  { title: "Etiqueta y textos", fields: [
    { key: "textos", label: "Textos que van en el empaque", long: true },
    { key: "ingredientes", label: "Ingredientes / composición", long: true },
    { key: "registro", label: "Registro sanitario (INVIMA)" },
    { key: "barras", label: "Código de barras", placeholder: "Número, o “no lleva”" },
    { key: "lote", label: "Lote y vencimiento", placeholder: "Ej. espacio para sticker" },
  ] },
  { title: "Arte", fields: [
    { key: "origen", label: "¿Qué envía el cliente?", options: ["Arte final listo", "Logo y textos", "Nada: hacer desde cero"] },
    { key: "colores", label: "Colores y referencias de estilo" },
    { key: "instrucciones", label: "Otras instrucciones para diseño", long: true },
  ] },
];

function fichaToBrief(v: Record<string, string>) {
  const blocks = FICHA.map((sec) => {
    const lines = sec.fields.filter((f) => v[f.key]?.trim()).map((f) => `• ${f.label}: ${v[f.key].trim()}`);
    return lines.length ? `${sec.title.toUpperCase()}\n${lines.join("\n")}` : "";
  }).filter(Boolean);
  return blocks.length ? `FICHA COMERCIAL\n\n${blocks.join("\n\n")}` : "";
}

export function SendToDesignModal({
  quotationId, quotationNumber, existing, onClose, onDone, asPage = false,
}: { quotationId: string; quotationNumber: string; existing: string[]; onClose: () => void; onDone: () => void; asPage?: boolean }) {
  const [ficha, setFicha] = useState<Record<string, string>>({});
  const [items, setItems] = useState<QItem[]>([]);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [names, setNames] = useState<Record<number, string>>({});
  const [extra, setExtra] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/panel/quotations/${quotationId}`).then((r) => r.json()).then((q) => {
      setFicha((f) => ({
        marca: f.marca ?? q.clientName ?? "",
        aprueba: f.aprueba ?? q.clientContact ?? "",
        contactoArte: f.contactoArte ?? [q.clientPhone, q.clientEmail].filter(Boolean).join(" · "),
        ...f,
      }));
      // Una opción por empaque distinto (referencia + medidas); los impresos vienen marcados.
      const seen = new Set<string>();
      const bags = (q.items ?? []).filter((i: QItem) => i.structure).filter((i: QItem) => {
        const k = `${i.reference ?? ""}|${i.widthCm}|${i.lengthCm}`;
        if (seen.has(k)) return false; seen.add(k); return true;
      });
      setItems(bags);
      setChecked(Object.fromEntries(bags.map((b: QItem, i: number) => [i, /IMPRES/i.test(b.name)])));
      setNames(Object.fromEntries(bags.map((b: QItem, i: number) => [i, b.reference || `Bolsa ${num(b.widthCm)} × ${num(b.lengthCm)} cm`])));
    }).catch(() => {});
  }, [quotationId]);

  const refs = useMemo(() => {
    const list = items.map((it, i) => ({ it, i })).filter(({ i }) => checked[i]).map(({ it, i }) => ({
      reference: (names[i] || "").trim(), description: describe(it), widthCm: it.widthCm, lengthCm: it.lengthCm,
    }));
    if (extra.trim()) list.push({ reference: extra.trim(), description: "", widthCm: null, lengthCm: null });
    return list.filter((r) => r.reference);
  }, [items, checked, names, extra]);

  const send = async () => {
    if (refs.length === 0) { setError("Elige o escribe al menos una referencia"); return; }
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/panel/diseno", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotationId, brief: fichaToBrief(ficha), dueDate: due || null, references: refs }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error ?? "No se pudo enviar"); return; }
      onDone();
    } finally { setBusy(false); }
  };

  return (
    <div className={asPage ? "" : "fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"}>
      <div className={asPage ? "w-full rounded-2xl border border-[#E2E8F0] bg-white p-6" : "max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"}>
        <h3 className="text-lg font-black text-[#051C46]">Ficha para diseño</h3>
        <p className="text-sm text-[#64748B]">Cotización {quotationNumber}. Completa lo que sepas: diseño lo recibe tal cual. Se crea un arte por cada referencia marcada.</p>
        <p className="mt-4 text-xs font-black uppercase tracking-wide text-[#94A3B8]">Referencias</p>

        <div className="mt-4 space-y-2">
          {items.map((it, i) => (
            <label key={i} className={`flex items-start gap-3 rounded-xl border p-3 ${checked[i] ? "border-[#051C46] bg-[#F8FAFC]" : "border-[#E2E8F0]"}`}>
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[#D60517]" checked={Boolean(checked[i])} onChange={(e) => setChecked((c) => ({ ...c, [i]: e.target.checked }))} />
              <div className="flex-1">
                <input value={names[i] ?? ""} onChange={(e) => setNames((n) => ({ ...n, [i]: e.target.value }))} className="w-full rounded-lg border border-[#E2E8F0] px-2 py-1 text-sm font-bold outline-none focus:border-[#051C46]" />
                <p className="mt-1 text-xs text-[#64748B]">{describe(it)}{/IMPRES/i.test(it.name) ? " · impreso" : ""}{existing.includes(names[i] ?? "") ? " · ya está en diseño" : ""}</p>
              </div>
            </label>
          ))}
          {items.length === 0 && <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#64748B]">La cotización no tiene empaques; escribe la referencia abajo.</p>}
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="+ Otra referencia (opcional)" className="w-full rounded-xl border border-dashed border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#051C46]" />
        </div>

        {FICHA.map((sec) => (
          <fieldset key={sec.title} className="mt-5">
            <legend className="text-xs font-black uppercase tracking-wide text-[#94A3B8]">{sec.title}</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {sec.fields.map((f) => (
                <label key={f.key} className={`block text-xs font-semibold text-[#64748B] ${f.long ? "sm:col-span-2" : ""}`}>
                  {f.label}
                  {f.options ? (
                    <select value={ficha[f.key] ?? ""} onChange={(e) => setFicha((v) => ({ ...v, [f.key]: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#051C46]">
                      <option value="">Sin definir</option>
                      {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : f.long ? (
                    <textarea rows={2} value={ficha[f.key] ?? ""} placeholder={f.placeholder} onChange={(e) => setFicha((v) => ({ ...v, [f.key]: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#E2E8F0] p-3 text-sm text-[#1A1A1A] outline-none focus:border-[#051C46]" />
                  ) : (
                    <input value={ficha[f.key] ?? ""} placeholder={f.placeholder} onChange={(e) => setFicha((v) => ({ ...v, [f.key]: e.target.value }))} className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#1A1A1A] outline-none focus:border-[#051C46]" />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <label className="mt-5 block text-xs font-semibold text-[#64748B]">¿Para cuándo? (opcional)</label>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="mt-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#051C46]" />

        {error && <p className="mt-3 text-xs font-semibold text-[#DC2626]">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-bold text-[#64748B]">Cancelar</button>
          <button onClick={send} disabled={busy || refs.length === 0} className="rounded-xl bg-[#D60517] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {busy ? "Enviando…" : `Enviar ${refs.length || ""} a diseño`}
          </button>
        </div>
      </div>
    </div>
  );
}
