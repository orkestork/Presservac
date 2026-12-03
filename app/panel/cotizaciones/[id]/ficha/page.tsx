"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { SendToDesignModal } from "../../_components/design-panel";

type Q = { number: string | number; clientName: string; status: string; paymentStatus?: string };
type Req = { reference: string; status: string };

/** Ficha del pedido: se abre directo desde Trazabilidad ("Llenar ficha"). */
export default function FichaPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [q, setQ] = useState<Q | null>(null);
  const [existing, setExisting] = useState<string[]>([]);

  useEffect(() => {
    fetch(`/api/panel/quotations/${id}`).then((r) => r.json()).then(setQ).catch(() => {});
    fetch(`/api/panel/diseno?cotizacion=${id}`).then((r) => r.json())
      .then((d) => setExisting((d.requests ?? []).filter((r: Req) => r.status !== "CANCELLED").map((r: Req) => r.reference)))
      .catch(() => {});
  }, [id]);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-32 pt-6">
      <Link href={`/panel/cotizaciones/${id}`} className="text-xs font-semibold text-[#64748B] hover:text-[#051C46]">← Ver cotización {q?.number ?? ""}</Link>
      <h1 className="mt-1 text-2xl font-black text-[#051C46]">Ficha del pedido</h1>
      <p className="mb-4 mt-0.5 text-sm text-[#64748B]">{q ? `${q.clientName} · ` : ""}Comercial completa la ficha y la envía a diseño.</p>
      <SendToDesignModal
        asPage
        quotationId={id}
        quotationNumber={String(q?.number ?? "")}
        existing={existing}
        onClose={() => router.push("/panel/trazabilidad")}
        onDone={() => router.push("/panel/trazabilidad")}
      />
    </div>
  );
}
