import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MisCalificaciones } from "@/components/mis-calificaciones";
import { PerfilEditor } from "@/components/perfil-editor";
import { calificacionesRecibidas, leerMiPerfil } from "@/lib/perfil";
import { getSesion } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tu perfil" };

// Tu perfil de cliente (como «Cuenta → tu perfil» en la app): lo ven las compañías cuando les pides equipo.
export default function MiPerfil() {
  return (
    <section className="page-narrow">
      <Link href="/necesito" className="back-link">← Volver</Link>
      <Suspense fallback={<p className="muted">Cargando tu perfil…</p>}>
        <Contenido />
      </Suspense>
    </section>
  );
}

async function Contenido() {
  const s = await getSesion();
  if (!s) {
    return (
      <div className="card">
        <p>Entra o crea tu cuenta para completar tu perfil.</p>
        <Link href="/necesito" className="btn primary">Entrar</Link>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ perfil, faltaSql }, calif] = await Promise.all([leerMiPerfil(supabase, s.id), calificacionesRecibidas(supabase, s.id)]);

  return (
    <>
      <PerfilEditor uid={s.id} inicial={perfil} faltaSql={faltaSql} whatsapp={s.whatsapp} />
      {/* Lo que dicen de ti las compañías a las que les has rentado (con tu respuesta) */}
      {!calif.faltaSql && <MisCalificaciones lista={calif.lista} />}
    </>
  );
}
