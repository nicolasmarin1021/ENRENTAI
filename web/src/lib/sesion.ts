import { connection } from "next/server";
import { cache } from "react";
import { whatsappDe } from "./flujo";
import { supabaseConfigured } from "./supabase/config";
import { createClient } from "./supabase/server";

export type Sesion = {
  id: string;
  correo: string;
  nombre: string;
  whatsapp: string | null; // el WhatsApp de su perfil ("573001234567"), o null si no lo tiene
  foto: string | null; // su foto de perfil (ruta en el bucket "avatares"), o null
  admin: boolean;
  compania: { id: string; nombre: string; verificada: boolean } | null;
};

// Lee la sesión de la petición actual (solo en el servidor).
// Quien la use debe estar dentro de un <Suspense>, porque lee cookies.
// `cache` evita repetir la consulta si varios componentes la piden en la misma petición.
export const getSesion = cache(async (): Promise<Sesion | null> => {
  if (!supabaseConfigured) return null;
  // Supabase mira la hora para saber si la sesión venció. Next no deja leer la hora
  // mientras prepara páginas por adelantado, así que la sesión se lee solo al momento
  // de la visita.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  // La foto (SQL 0010) se pide aparte del resto: si faltara esa columna, igual se leen el nombre y lo demás.
  const leerPerfil = async () => {
    const r = await supabase.from("perfiles").select("nombre, telefono, es_admin, foto").eq("id", claims.sub).maybeSingle();
    if (r.error?.code !== "42703") return r.data as { nombre: string; telefono: string | null; es_admin: boolean; foto: string | null } | null;
    const b = await supabase.from("perfiles").select("nombre, telefono, es_admin").eq("id", claims.sub).maybeSingle();
    return b.data ? { ...b.data, foto: null } : null;
  };
  const [perfil, { data: compania }] = await Promise.all([
    leerPerfil(),
    supabase
      .from("companias")
      .select("id, nombre, verificada")
      .eq("duenio", claims.sub)
      .order("creado")
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    id: claims.sub,
    correo: typeof claims.email === "string" ? claims.email : "",
    nombre: perfil?.nombre ?? "",
    whatsapp: whatsappDe(perfil?.telefono),
    foto: perfil?.foto ?? null,
    admin: perfil?.es_admin === true,
    compania: compania ?? null,
  };
});

// Las iniciales viven en lib/perfil.ts (también se usan en el navegador).
export { iniciales } from "./perfil";
