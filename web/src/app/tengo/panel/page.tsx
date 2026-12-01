import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { ReservaFila } from "@/components/tarjeta-reserva";
import { PanelVista, type BloqueoPanel } from "@/components/tengo/panel-vista";
import { esRentada, type Paso } from "@/lib/flujo";
import { calificacionesDeCompania, leerReservas } from "@/lib/flujo-servidor";
import { perfilDeSolicitud, type PerfilCliente } from "@/lib/perfil";
import { SELECT_RESENA, type Resena } from "@/lib/resenas";
import { getSesion } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Panel" };

// Las solicitudes que siguen en el flujo (para mostrar el perfil de quien pidió).
const enCurso = (r: ReservaFila) => ["pendiente", "aceptada", "completada"].includes(r.estado) || esRentada(r);

export default function Panel({ searchParams }: PageProps<"/tengo/panel">) {
  return (
    <section className="pagina-ancha">
      <Suspense fallback={<p className="muted">Cargando tu panel…</p>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Contenido({ searchParams }: Pick<PageProps<"/tengo/panel">, "searchParams">) {
  const [sp, s] = await Promise.all([searchParams, getSesion()]);
  if (!s) {
    return (
      <div className="card">
        <p>Entra con el correo de tu compañía para ver tu panel.</p>
        <Link href="/tengo" className="btn primary">Entrar</Link>
      </div>
    );
  }
  if (!s.compania) {
    return (
      <div className="card">
        <p>Todavía no has registrado tu compañía.</p>
        <Link href="/tengo/registro" className="btn primary">Registrar mi compañía</Link>
      </div>
    );
  }

  const supabase = await createClient();
  const cid = s.compania.id;
  const [{ data: c }, resRes, { data: eqs }, bloqRes, { data: rs }, calificadas] = await Promise.all([
    supabase.from("companias").select("*").eq("id", cid).single(),
    leerReservas(supabase, "compania_id", cid),
    supabase.from("equipos").select("id, unidades").eq("compania_id", cid),
    supabase.from("bloqueos").select("equipo_id, cantidad, desde, hasta"),
    // Si las reseñas aún no existen en la base de datos (falta 0009), la lista queda vacía.
    supabase.from("resenas").select(SELECT_RESENA).eq("compania_id", cid).order("creado", { ascending: false }).limit(20),
    calificacionesDeCompania(supabase, cid),
  ]);
  if (!c) return <p className="form-err">No pudimos cargar tu compañía. Recarga la página.</p>;

  // El perfil de quien pidió (foto, a qué se dedica, identidad verificada y lo que dicen otras
  // compañías, SQL 0010 a 0012), solo de las solicitudes que siguen en el flujo, como en la app.
  const reservas = resRes.data;
  const pares = await Promise.all(reservas.filter(enCurso).map(async (r) => [r.id, await perfilDeSolicitud(supabase, r.id)] as const));
  const perfiles: Record<string, PerfilCliente> = {};
  for (const [id, p] of pares) if (p) perfiles[id] = p;
  const paso = Number(sp.paso);

  return (
    <PanelVista
      c={c}
      reservas={reservas}
      equipos={(eqs ?? []) as { id: string; unidades: number }[]}
      bloqueos={(bloqRes.data ?? []) as BloqueoPanel[]}
      resenas={(rs ?? []) as Resena[]}
      perfiles={perfiles}
      calificadas={calificadas}
      faltaSql={resRes.faltaSql}
      paso={[0, 1, 2, 3].includes(paso) ? (paso as Paso) : null}
    />
  );
}
