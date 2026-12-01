import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotonSalir, EntrarConClave, FormNombre } from "@/components/entrar";
import { Avatar } from "@/components/perfil-cliente";
import { completitud, leerMiPerfil } from "@/lib/perfil";
import { getSesion } from "@/lib/sesion";
import { supabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { AVISOS_ENLACE } from "@/lib/enlace";

export const metadata: Metadata = { title: "Necesito equipos" };

export default function Necesito({ searchParams }: PageProps<"/necesito">) {
  return (
    <section className="page-narrow">
      <Link href="/" className="back-link">← Volver</Link>
      <Suspense fallback={<Titulo />}>
        <Entrada searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

function Titulo({ nombre }: { nombre?: string }) {
  return (
    <>
      <h1 className="title-xl">
        {nombre ? <>Hola, <em>{nombre.split(" ")[0]}</em></> : <>Entra para <em>rentar</em></>}
      </h1>
      <p className="lead">
        {nombre
          ? "Arma tu pedido, revisa disponibilidad en el mapa y sigue tus reservas."
          : "Con tu cuenta agendas, guardas equipos y le preguntas a las compañías."}
      </p>
    </>
  );
}

async function Entrada({ searchParams }: Pick<PageProps<"/necesito">, "searchParams">) {
  const [s, sp] = await Promise.all([getSesion(), searchParams]);

  if (!supabaseConfigured) {
    return (
      <>
        <Titulo />
        <p className="note">Las cuentas se activan cuando la app esté conectada a Supabase (archivo web/.env.local).</p>
      </>
    );
  }

  if (s && !s.nombre) {
    return (
      <>
        <Titulo />
        <FormNombre uid={s.id} modo="necesito" />
      </>
    );
  }

  if (s) {
    // Tu perfil, como la tarjeta de «Cuenta» en la app: foto, a qué te dedicas y qué tan completo va.
    const { perfil } = await leerMiPerfil(await createClient(), s.id);
    const porcentaje = completitud(perfil);
    const linea = [perfil.ocupacion, perfil.empresa].filter(Boolean).join(" · ");
    return (
      <>
        <Titulo nombre={s.nombre} />
        <div className="card">
          <Link href="/necesito/perfil" className="mi-perfil" aria-label="Editar tu perfil">
            <Avatar nombre={perfil.nombre || s.nombre || s.correo} foto={perfil.foto} />
            <div>
              <b>{perfil.nombre || s.nombre || "Sin nombre"}</b>
              <span className="fine">{linea || s.correo}</span>
            </div>
            <span className="link-btn" aria-hidden="true">Editar ›</span>
          </Link>
          {porcentaje < 100 && (
            <Link href="/necesito/perfil" className="mi-perfil-completar">
              <b>Completa tu perfil · {porcentaje}%</b>
              <span className="perfil-barra" aria-hidden="true">
                <i style={{ width: `${porcentaje}%` }} />
              </span>
              <span className="fine">Con foto, a qué te dedicas y dónde trabajas, las compañías confían más en ti.</span>
            </Link>
          )}
          <p className="muted">
            Entraste como <b>{s.correo}</b>.
          </p>
          <Link href="/explorar" className="btn primary lg block">Continuar</Link>
          <div className="row-actions">
            <Link href="/necesito/perfil" className="link-btn">Mi perfil</Link>
            <Link href="/necesito/reservas" className="link-btn">Mis reservas</Link>
            <Link href="/nueva-clave?modo=necesito" className="link-btn">Cambiar contraseña</Link>
            <BotonSalir texto="Entrar con otro correo" />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Titulo />
      {typeof sp.enlace === "string" && AVISOS_ENLACE[sp.enlace] && (
        <p className="form-err" role="alert">{AVISOS_ENLACE[sp.enlace]}</p>
      )}
      <EntrarConClave modo="necesito" />
      <Link href="/explorar" className="link-btn" style={{ justifySelf: "center" }}>
        Explorar sin cuenta por ahora
      </Link>
    </>
  );
}
