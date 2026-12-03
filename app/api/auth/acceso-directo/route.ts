import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

// Acceso directo SIN contraseña, temporal y solo para pruebas/demos.
// Funciona únicamente si NEXT_PUBLIC_ACCESO_DIRECTO="1" está en el entorno;
// sin esa variable la ruta responde 404 y el login normal sigue igual.
function accesoDirectoActivo() {
  return process.env.NEXT_PUBLIC_ACCESO_DIRECTO === "1";
}

export async function GET(request: Request) {
  if (!accesoDirectoActivo() || !prisma) {
    return new NextResponse("Not found", { status: 404 });
  }

  const tipo = new URL(request.url).searchParams.get("tipo") === "admin" ? "admin" : "cliente";
  const user = await prisma.user.findFirst({
    where: { role: tipo === "admin" ? "SUPERADMIN" : "CUSTOMER", status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, role: true },
  });

  if (!user) {
    return NextResponse.redirect(new URL("/login?acceso=sin-usuario", request.url));
  }

  await setSessionCookie({ userId: user.id, email: user.email, role: user.role });
  await logAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: "auth.acceso_directo",
    entity: "user",
    entityId: user.id,
    ip: getClientIp(request),
  });

  return NextResponse.redirect(new URL(tipo === "admin" ? "/panel" : "/mi-cuenta", request.url));
}
