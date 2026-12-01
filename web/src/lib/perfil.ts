import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./supabase/config";

// Perfil del cliente (supabase/migrations/0010_perfil_cliente.sql), igual que en la app
// (mobile/src/lib/perfil.ts): lo que ve una compañía de quien le pide equipo, para saber a quién le renta.
// Sirve en el servidor y en el navegador.

export type ResumenCalificacion = { promedio: number | null; total: number; problemas: number };

// Lo que una compañía le dejó a un cliente (SQL 0011).
export type CalificacionRecibida = {
  id?: string;
  compania?: string; // en perfil_de_solicitud
  compania_nombre?: string; // en la tabla calificaciones_cliente
  estrellas: number;
  comentario: string | null;
  problema: string | null;
  respuesta: string | null;
  creado: string;
};

export type PerfilCliente = {
  nombre: string;
  ocupacion: string | null;
  empresa: string | null;
  descripcion: string | null;
  ciudad: string;
  enlace: string | null;
  foto: string | null; // ruta en el bucket "avatares"
  miembro_desde?: string;
  rentas?: number;
  identidad_verificada?: boolean; // con el SQL 0012: un admin revisó su cédula

  // Con el SQL 0011: lo que dicen de esta persona las compañías a las que les ha rentado.
  calificacion?: ResumenCalificacion | null;
  calificaciones?: CalificacionRecibida[];
};

export const OCUPACIONES = [
  "Ingeniero/a de sonido",
  "Productor/a",
  "Técnico/a RF",
  "Músico / artista",
  "Empresa de eventos",
  "Organizador/a",
  "Otro",
];

export const MAX_DESCRIPCION = 300;
export const FALTA_SQL_PERFIL = "Falta ejecutar el SQL 0010_perfil_cliente.sql en Supabase.";

export const PROBLEMAS = [
  { id: "dano", texto: "Daño al equipo" },
  { id: "faltante", texto: "Faltó equipo o accesorios" },
  { id: "retraso", texto: "Devolución tarde" },
  { id: "pago", texto: "Problema con el pago" },
  { id: "trato", texto: "Mal trato" },
  { id: "otro", texto: "Otro" },
] as const;
export const textoProblema = (id: string | null | undefined) => PROBLEMAS.find((p) => p.id === id)?.texto ?? "Problema";

// "4,6" (o "" si no hay promedio).
export const promedioCorto = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n * 10) / 10).replace(".", ","));

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// "Ana María Pérez" → "AM".
export function iniciales(texto: string) {
  const partes = texto.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  return (partes[0][0] + (partes[1]?.[0] ?? "")).toUpperCase();
}

// URL pública de una foto de perfil.
export const urlAvatar = (ruta: string) =>
  `${supabaseUrl}/storage/v1/object/public/avatares/${ruta.split("/").map(encodeURIComponent).join("/")}`;

// Qué tan completo está el perfil (0 a 100): ayuda a que la persona lo termine.
export function completitud(p: Pick<PerfilCliente, "nombre" | "ocupacion" | "empresa" | "descripcion" | "foto" | "enlace">) {
  const partes = [p.nombre?.trim(), p.ocupacion, p.empresa?.trim(), p.descripcion?.trim(), p.foto, p.enlace?.trim()];
  return Math.round((partes.filter(Boolean).length / partes.length) * 100);
}

// "instagram.com/ana" o "@ana" → enlace que se puede abrir.
export function enlaceAbrible(v: string) {
  const t = v.trim();
  if (!t) return "";
  if (/^@[\w.]+$/.test(t)) return `https://instagram.com/${t.slice(1)}`;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

// Texto corto del enlace para mostrar: "instagram.com/ana".
export const enlaceCorto = (v: string) => enlaceAbrible(v).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

// "Trabaja en Producciones Andes · Ingeniero/a de sonido" (o lo que tenga).
export function lineaTrabajo(p: PerfilCliente | null | undefined) {
  if (!p) return "";
  if (p.empresa) return `Trabaja en ${p.empresa}${p.ocupacion ? ` · ${p.ocupacion}` : ""}`;
  return p.ocupacion ?? "";
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
// "mar 2026" (en hora de Colombia).
export function mesAnio(iso?: string) {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) - 5 * 3600000);
  return `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const CAMPOS = "nombre, ocupacion, empresa, descripcion, ciudad, enlace, foto, creado";

// Mi perfil (si falta el SQL 0010, devuelve solo lo básico y avisa con faltaSql).
export async function leerMiPerfil(sb: SupabaseClient, uid: string): Promise<{ perfil: PerfilCliente; faltaSql: boolean }> {
  const { data, error } = await sb.from("perfiles").select(CAMPOS).eq("id", uid).maybeSingle();
  if (error?.code === "42703") {
    const { data: basico } = await sb.from("perfiles").select("nombre, ciudad, creado").eq("id", uid).maybeSingle();
    const b = basico as { nombre: string; ciudad: string; creado: string } | null;
    return {
      faltaSql: true,
      perfil: { nombre: b?.nombre ?? "", ciudad: b?.ciudad ?? "Medellín", ocupacion: null, empresa: null, descripcion: null, enlace: null, foto: null, miembro_desde: b?.creado },
    };
  }
  const d = data as (Omit<PerfilCliente, "miembro_desde"> & { creado: string }) | null;
  return {
    faltaSql: false,
    perfil: {
      nombre: d?.nombre ?? "",
      ocupacion: d?.ocupacion ?? null,
      empresa: d?.empresa ?? null,
      descripcion: d?.descripcion ?? null,
      ciudad: d?.ciudad ?? "Medellín",
      enlace: d?.enlace ?? null,
      foto: d?.foto ?? null,
      miembro_desde: d?.creado,
    },
  };
}

// Las calificaciones que las compañías le dejaron al cliente (para su perfil).
export async function calificacionesRecibidas(sb: SupabaseClient, uid: string): Promise<{ lista: CalificacionRecibida[]; faltaSql: boolean }> {
  const { data, error } = await sb
    .from("calificaciones_cliente")
    .select("id, compania_nombre, estrellas, comentario, problema, respuesta, creado")
    .eq("cliente", uid)
    .order("creado", { ascending: false });
  return { lista: (data ?? []) as CalificacionRecibida[], faltaSql: error?.code === "PGRST205" || error?.code === "42P01" };
}

// El perfil de quien hizo una solicitud (para la compañía), o null si no se puede leer.
export async function perfilDeSolicitud(sb: SupabaseClient, reservaId: string): Promise<PerfilCliente | null> {
  const { data, error } = await sb.rpc("perfil_de_solicitud", { p_reserva: reservaId });
  if (error || !data) return null;
  return data as PerfilCliente;
}
