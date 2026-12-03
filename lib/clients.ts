import { prisma } from "@/lib/prisma";
import { getQuotationTaxConfig } from "@/lib/panel";

/** Cotización resumida dentro de la ficha de un cliente. */
export type ClientQuote = {
  id: string; number: string; status: string; paymentStatus: string; createdAt: string;
  total: number; paid: number; sellerName: string;
};

/** Un cliente del módulo Clientes: registrado (cuenta CUSTOMER) o solo visto en cotizaciones. */
export type ClientRow = {
  key: string;
  registered: boolean;
  userId: string | null;
  name: string;
  nit: string | null;
  contact: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  createdAt: string | null;
  quotes: ClientQuote[];
  quoteCount: number;
  approvedCount: number;
  approvedTotal: number;
  balance: number;
  lastActivity: string | null;
};

const digits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");
const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Todos los clientes: las cuentas CUSTOMER más los clientes que solo aparecen en cotizaciones.
 * Una cotización se une a su cliente por cuenta vinculada, luego por NIT y luego por nombre.
 * No cambia datos: solo lee usuarios y cotizaciones.
 */
export async function listClients(): Promise<ClientRow[]> {
  if (!prisma) return [];
  const [users, quotes, cfg] = await Promise.all([
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      select: { id: true, fullName: true, company: true, email: true, phone: true, city: true, addressLine1: true, createdAt: true },
      take: 5000,
    }),
    prisma.quotation.findMany({
      select: {
        id: true, number: true, status: true, paymentStatus: true, createdAt: true, clientId: true,
        clientName: true, clientNit: true, clientContact: true, clientEmail: true, clientPhone: true, clientCity: true, clientAddress: true,
        seller: { select: { fullName: true } },
        items: { select: { quantity: true, unitPrice: true } },
        payments: { select: { amount: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    }),
    getQuotationTaxConfig(),
  ]);

  const rows = new Map<string, ClientRow>();
  const byName = new Map<string, string>();
  const byNit = new Map<string, string>();

  for (const u of users) {
    const key = `u:${u.id}`;
    rows.set(key, {
      key, registered: true, userId: u.id,
      name: u.company?.trim() || u.fullName,
      nit: null,
      contact: u.company?.trim() && u.fullName !== u.company ? u.fullName : null,
      email: u.email, phone: u.phone, city: u.city, address: u.addressLine1,
      createdAt: u.createdAt.toISOString(),
      quotes: [], quoteCount: 0, approvedCount: 0, approvedTotal: 0, balance: 0, lastActivity: u.createdAt.toISOString(),
    });
    for (const n of [u.company, u.fullName]) if (norm(n)) byName.set(norm(n), key);
  }

  for (const q of quotes) {
    const nit = digits(q.clientNit);
    let key = q.clientId ? `u:${q.clientId}` : null;
    if (!key || !rows.has(key)) key = (nit.length >= 5 && byNit.get(nit)) || byName.get(norm(q.clientName)) || null;
    if (!key) {
      key = nit.length >= 5 ? `n:${nit}` : `c:${norm(q.clientName) || q.id}`;
      rows.set(key, {
        key, registered: false, userId: null,
        name: q.clientName || "Sin nombre", nit: q.clientNit, contact: q.clientContact, email: q.clientEmail,
        phone: q.clientPhone, city: q.clientCity, address: q.clientAddress, createdAt: null,
        quotes: [], quoteCount: 0, approvedCount: 0, approvedTotal: 0, balance: 0, lastActivity: null,
      });
      if (norm(q.clientName)) byName.set(norm(q.clientName), key);
    }
    const r = rows.get(key)!;
    if (nit.length >= 5) byNit.set(nit, key);
    // Completa con lo más reciente de las cotizaciones lo que la cuenta no tenga.
    r.nit ??= q.clientNit; r.contact ??= q.clientContact; r.email ??= q.clientEmail;
    r.phone ??= q.clientPhone; r.city ??= q.clientCity; r.address ??= q.clientAddress;

    const subtotal = q.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    const total = Math.round(subtotal * (1 + cfg.ivaPct / 100));
    const paid = q.payments.reduce((s, p) => s + p.amount, 0);
    r.quotes.push({
      id: q.id, number: q.number, status: q.status, paymentStatus: q.paymentStatus, createdAt: q.createdAt.toISOString(),
      total, paid, sellerName: q.seller.fullName,
    });
    r.quoteCount++;
    if (q.status === "APPROVED") {
      r.approvedCount++;
      r.approvedTotal += total;
      if (q.paymentStatus === "CONFIRMED") r.balance += Math.max(0, total - paid);
    }
    const at = q.createdAt.toISOString();
    if (!r.lastActivity || at > r.lastActivity) r.lastActivity = at;
  }

  return [...rows.values()].sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""));
}
