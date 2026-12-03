"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { departamentosColombia, getCitiesForDepartment } from "@/lib/colombia-locations";

const PUBLIC_SITE_URL = process.env.NEXT_PUBLIC_PUBLIC_SITE_URL || "https://presservac.com.co";

type RegisterFormState = {
  fullName: string;
  company: string;
  email: string;
  phone: string;
  department: string;
  city: string;
  addressLine1: string;
  addressLine2: string;
  password: string;
  confirmPassword: string;
};

type ToastState = {
  tone: "success" | "error";
  message: string;
} | null;

const initialState: RegisterFormState = {
  fullName: "",
  company: "",
  email: "",
  phone: "",
  department: "",
  city: "",
  addressLine1: "",
  addressLine2: "",
  password: "",
  confirmPassword: "",
};

export default function RegistroPage() {
  const [form, setForm] = useState<RegisterFormState>(initialState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [inlineError, setInlineError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const cityOptions = useMemo(
    () => getCitiesForDepartment(form.department),
    [form.department],
  );

  useEffect(() => {
    if (!toast) return;

    const timeoutId = window.setTimeout(() => {
      setToast(null);
    }, 2800);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [toast]);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value } = event.target;
    setForm((current) => {
      if (id === "department") {
        return { ...current, department: value, city: "" };
      }

      return { ...current, [id]: value };
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInlineError("");
    setToast(null);

    if (form.password !== form.confirmPassword) {
      const message = "Las contraseñas no coinciden.";
      setInlineError(message);
      setToast({ tone: "error", message });
      return;
    }

    setIsSubmitting(true);

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...form, acceptTerms }),
    });

    const payload = (await response.json()) as {
      error?: string;
      message?: string;
      redirectTo?: string;
    };

    if (!response.ok) {
      setIsSubmitting(false);
      const message = payload.error || "No fue posible crear la cuenta.";
      setInlineError(message);
      setToast({ tone: "error", message });
      return;
    }

    setForm(initialState);
    setInlineError("");
    setToast({
      tone: "success",
      message: payload.message || "Cuenta creada correctamente.",
    });

    window.location.href = payload.redirectTo || "/mi-cuenta";
  };

  return (
    <main className="flex min-h-screen bg-white lg:h-screen lg:overflow-hidden">
      {toast && (
        <div className="fixed right-5 top-5 z-[80] w-[min(92vw,380px)]">
          <div
            className={`rounded-[1.4rem] border px-5 py-4 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur-sm ${
              toast.tone === "success"
                ? "border-[#1f8b45]/18 bg-[#effaf2] text-[#1f6b39]"
                : "border-[#D60517]/18 bg-[#FDEEEF] text-[#051C46]"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em]">
                  {toast.tone === "success" ? "Correcto" : "Atención"}
                </p>
                <p className="mt-2 text-sm font-medium leading-6">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-lg leading-none opacity-60 transition-opacity duration-200 hover:opacity-100"
                aria-label="Cerrar notificación"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Left side — form */}
      <div className="flex flex-1 flex-col items-center px-6 py-5 lg:w-1/2 lg:h-full lg:overflow-y-auto">
        <section className="my-auto w-full max-w-lg">
        <a
          href={PUBLIC_SITE_URL}
          className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-[#5f6368] transition-colors hover:text-[#D60517]"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Volver a Presservac
        </a>
        <a href={PUBLIC_SITE_URL} aria-label="Ir al sitio de Presservac" className="mb-3 block w-fit">
          <Image src="/presservac/logo.png" alt="Presservac" width={120} height={54} priority />
        </a>

        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-[#051C46]">
          Crear tu <span className="text-[#D60517]">cuenta</span>
        </h1>
        <p className="mt-0.5 text-sm text-[#6e7379]">
          Crea tu cuenta y empieza a disfrutar una experiencia más ágil y organizada.
        </p>

        {/* Tab toggle */}
        <div className="mt-3 flex border-b border-black/10">
          <Link
            href="/login"
            className="flex items-center gap-2 pb-2.5 pr-6 text-sm font-bold text-[#6e7379] transition-colors hover:text-[#D60517]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Iniciar sesión
          </Link>
          <span className="flex items-center gap-2 border-b-2 border-[#051C46] pb-2.5 pl-6 text-sm font-bold text-[#051C46]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
            Crear cuenta
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-3 grid gap-x-4 gap-y-2 md:grid-cols-2">
          <p className="border-b border-black/10 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#051C46] md:col-span-2">Tus datos</p>

          <div>
            <label
              htmlFor="fullName"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Nombre completo
            </label>
            <input
              id="fullName"
              type="text"
              value={form.fullName}
              onChange={handleChange}
              placeholder="Tu nombre"
              required
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
          </div>

          <div>
            <label
              htmlFor="company"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Empresa o taller
            </label>
            <input
              id="company"
              type="text"
              value={form.company}
              onChange={handleChange}
              placeholder="Nombre de tu negocio"
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="tu@correo.com"
              required
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
          </div>

          <div>
            <label
              htmlFor="phone"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Teléfono
            </label>
            <input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="Tu número"
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
          </div>

          <p className="mt-1.5 border-b border-black/10 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#051C46] md:col-span-2">Ubicación de entrega</p>

          <div>
            <label
              htmlFor="department"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Departamento
            </label>
            <select
              id="department"
              value={form.department}
              onChange={handleChange}
              required
              className="w-full h-9 rounded-xl border border-black/10 bg-white px-3.5 text-sm outline-none transition focus:border-[#D60517]"
            >
              <option value="">Selecciona un departamento</option>
              {departamentosColombia.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="city"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Ciudad
            </label>
            <input
              id="city"
              type="text"
              value={form.city}
              onChange={handleChange}
              list="registro-cities"
              placeholder={
                form.department
                  ? "Busca o escribe tu ciudad"
                  : "Primero selecciona un departamento"
              }
              required
              disabled={!form.department}
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
            <datalist id="registro-cities">
              {cityOptions.map((city) => (
                <option key={city} value={city} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="addressLine1"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Dirección principal
            </label>
            <input
              id="addressLine1"
              type="text"
              value={form.addressLine1}
              onChange={handleChange}
              placeholder="Calle, carrera, barrio o punto de entrega"
              required
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
          </div>

          <div>
            <label
              htmlFor="addressLine2"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Complemento de dirección
            </label>
            <input
              id="addressLine2"
              type="text"
              value={form.addressLine2}
              onChange={handleChange}
              placeholder="Apto, interior, piso, bodega..."
              className="w-full h-9 rounded-xl border border-black/10 px-3.5 text-sm outline-none transition disabled:bg-[#F7F7F7] focus:border-[#D60517]"
            />
          </div>

          <p className="mt-1.5 border-b border-black/10 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#051C46] md:col-span-2">Contraseña</p>

          <div>
            <label
              htmlFor="password"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={handleChange}
                placeholder="Mínimo 8 caracteres"
                required
                className="w-full h-9 rounded-xl border border-black/10 px-3.5 pr-10 text-sm outline-none transition focus:border-[#D60517]"
              />
              <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-[#5f6368] hover:text-[#555]" aria-label={showPassword ? "Ocultar" : "Mostrar"}>
                {showPassword ? (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-0.5 block text-[13px] font-medium text-[#333]"
            >
              Confirmar contraseña
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Repite tu contraseña"
                required
                className="w-full h-9 rounded-xl border border-black/10 px-3.5 pr-10 text-sm outline-none transition focus:border-[#D60517]"
              />
              <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-[#5f6368] hover:text-[#555]" aria-label={showConfirmPassword ? "Ocultar" : "Mostrar"}>
                {showConfirmPassword ? (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                )}
              </button>
            </div>
          </div>

          {inlineError && (
            <p className="rounded-xl border border-[#D60517]/20 bg-[#FDEEEF] px-4 py-3 text-sm font-medium text-[#051C46] md:col-span-2">
              {inlineError}
            </p>
          )}

          <label className="flex items-start gap-3 text-xs leading-[18px] text-[#4b5158] md:col-span-2">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(event) => setAcceptTerms(event.target.checked)}
              required
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#D60517]"
            />
            <span>
              Autorizo de forma expresa el tratamiento de mis datos personales conforme a la{" "}
              <Link href="/politicas/habeas-data" target="_blank" className="font-semibold text-[#0B2E6B] hover:underline">
                Política de Habeas Data
              </Link>{" "}
              y acepto los{" "}
              <Link href="/politicas/terminos-y-condiciones" target="_blank" className="font-semibold text-[#0B2E6B] hover:underline">
                Términos y Condiciones
              </Link>
              .
            </span>
          </label>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting || !acceptTerms}
              className="h-10 w-full rounded-full bg-[#051C46] text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Creando cuenta..." : "Crear cuenta"}
            </button>
          </div>
        </form>

        <p className="mt-3 text-center text-sm text-[#6e7379]">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-bold text-[#0B2E6B] hover:underline">
            Iniciar sesión
          </Link>
        </p>
        </section>
      </div>

      {/* Right side — register banner */}
      <div className="hidden overflow-hidden bg-[#F3F3F3] lg:flex lg:h-full lg:w-1/2 lg:items-center lg:justify-center">
        <div className="relative h-full w-full">
          <Image
            src="/presservac/acceso-cliente.jpg"
            alt="Oficina comercial de Presservac"
            fill
            priority
            sizes="50vw"
            className="object-cover object-center"
          />
        </div>
      </div>
    </main>
  );
}
