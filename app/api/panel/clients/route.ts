import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";
import { hash } from "bcryptjs";
import { randomBytes } from "node:crypto";

export async function GET() {
  const access = await requirePermission("MODULE_COTIZACIONES", "view");
  if (!access.ok) return Response.json({ error: "No autorizado" }, { status: access.status });
  if (!prisma) return Response.json([]);
  const clients = await prisma.user.findMany({
    where: { role: "CUSTOMER" },
    select: { id: true, fullName: true, company: true, email: true, city: true, phone: true, addressLine1: true },
    orderBy: { fullName: "asc" },
    take: 1000,
  });
  return Response.json(clients);
}

const CLIENT_SELECT = { id: true, fullName: true, company: true, email: true, city: true, phone: true, addressLine1: true } as const;

/** Registra un cliente nuevo desde la cotización. Nace sin contraseña conocida:
 *  si algún día quiere entrar a la tienda, usa "Restablecer contraseña". */
export async function POST(request: Request) {
  const access = await requirePermission("MODULE_COTIZACIONES", "create");
  if (!access.ok) return Response.json({ error: "No autorizado" }, { status: access.status });
  if (!prisma) return Response.json({ error: "Base de datos no disponible" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (k: string) => (typeof body?.[k] === "string" ? (body[k] as string).trim() : "");
  const company = text("company");
  const contact = text("contact");
  const email = text("email").toLowerCase();

  if (!company) return Response.json({ error: "Escribe la razón social o el nombre del cliente" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "Escribe un correo válido" }, { status: 400 });

  const existing = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  if (existing) {
    return Response.json(
      { error: existing.role === "CUSTOMER" ? "Ya hay un cliente con ese correo: búscalo en la lista" : "Ese correo ya pertenece a una cuenta del equipo" },
      { status: 409 },
    );
  }

  const client = await prisma.user.create({
    data: {
      fullName: contact || company,
      company,
      email,
      phone: text("phone") || null,
      addressLine1: text("address") || null,
      city: text("city") || null,
      role: "CUSTOMER",
      passwordHash: await hash(randomBytes(24).toString("base64url"), 10),
    },
    select: CLIENT_SELECT,
  });

  await logAudit({
    actorId: access.user.id,
    actorEmail: access.user.email,
    action: "client.create",
    entity: "user",
    entityId: client.id,
    meta: { company, email, from: "cotizacion" },
    ip: getClientIp(request),
  });

  return Response.json(client, { status: 201 });
}
