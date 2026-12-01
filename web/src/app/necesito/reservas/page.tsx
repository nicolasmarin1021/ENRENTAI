import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, Suspense } from "react";
import { TarjetaReserva, type ReservaFila } from "@/components/tarjeta-reserva";
import { AccesoMensajes } from "@/components/acceso-mensajes";
import { MiWhatsApp } from "@/components/mi-whatsapp";
import { esRentada } from "@/lib/flujo";
import { leerReservas } from "@/lib/flujo-servidor";
import { agruparPorDia } from "@/lib/medellin";
import { getSesion } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mis solicitudes" };

const ACTIVAS = ["pendiente", "aceptada", "confirmada", "en_curso"];
// Activa: sigue en el flujo y no ha pasado la recogida; una renta confirmada sigue activa hasta que
// la compañía marca que el equipo volvió (las ya terminadas van al historial).
const esActiva = (r: ReservaFila) => ACTIVAS.includes(r.estado) && (Date.parse(r.recogida) >= Date.now() || esRentada(r));
const RENTADA = ["confirmada", "en_curso", "completada"];

export default function MisReservas({ searchParams }: PageProps<"/necesito/reservas">) {
  return (
    <section className="pagina-media">
      <Suspense fallback={<p className="muted">Cargando tus solicitudes…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Lista({ searchParams }: Pick<PageProps<"/necesito/reservas">, "searchParams">) {
  const [sp, s] = await Promise.all([searchParams, getSesion()]);
  const historial = sp.ver === "historial";
  if (!s) {
    return (
      <div className="card">
        <p>Entra a tu cuenta para ver tus solicitudes.</p>
        <Link href="/necesito" className="btn primary">Entrar</Link>
      </div>
    );
  }
  const supabase = await createClient();
  const { data: todas, error } = await leerReservas(supabase, "cliente", s.id);

  const encabezado = (
    <div className="page-hd">
      <div>
        <h1 className="title-lg">Mis solicitudes</h1>
        <p className="muted">
          Lo que has agendado{s.nombre ? `, ${s.nombre}` : ""}, paso a paso. Si la compañía acepta tu solicitud, te escribe
          por WhatsApp; cuando confirma la renta, el equipo queda apartado para ti.
        </p>
      </div>
    </div>
  );

  if (error) {
    return (
      <>
        {encabezado}
        <p className="form-err">
          {error.code === "PGRST205" || error.code === "42P01"
            ? "Las reservas aún no están activadas: falta ejecutar el SQL 0003_reservas.sql en Supabase."
            : "No pudimos cargar tus solicitudes. Recarga la página."}
        </p>
      </>
    );
  }
  const activas = todas.filter(esActiva);
  const pasadas = todas.filter((r) => !esActiva(r));
  const lista = historial ? pasadas : activas;

  // Reseñas que ya dejó (si las reseñas aún no existen en la base de datos, no se muestran).
  const rentadas = todas.filter((r) => RENTADA.includes(r.estado)).map((r) => r.id);
  const { data: rs } = rentadas.length
    ? await supabase.from("resenas").select("reserva_id, estrellas, comentario").in("reserva_id", rentadas)
    : { data: [] };
  const resenas = new Map(
    ((rs ?? []) as { reserva_id: string; estrellas: number; comentario: string | null }[]).map((x) => [x.reserva_id, x]),
  );

  return (
    <>
      {encabezado}
      <Suspense fallback={null}>
        <AccesoMensajes lado="cliente" />
      </Suspense>
      {activas.length > 0 && (
        <MiWhatsApp
          uid={s.id}
          inicial={s.whatsapp}
          soloSiFalta
          motivo="Las compañías que acepten tus solicitudes te escriben por WhatsApp. Sin tu número no te pueden contactar."
        />
      )}
      {!historial && pasadas.some((r) => RENTADA.includes(r.estado) && !resenas.has(r.id)) && (
        <p className="note">
          Tienes rentas que ya terminaron sin calificar.{" "}
          <Link href="/necesito/reservas?ver=historial">Califica a la compañía</Link> para ayudar a otros clientes.
        </p>
      )}
      <nav className="seg-tabs" aria-label="Ver solicitudes">
        <Link href="/necesito/reservas" aria-current={!historial ? "page" : undefined}>
          Activas · {activas.length}
        </Link>
        <Link href="/necesito/reservas?ver=historial" aria-current={historial ? "page" : undefined}>
          Historial · {pasadas.length}
        </Link>
      </nav>
      {lista.length ? (
        <div className="bk-list">
          {agruparPorDia(lista).map((g) => (
            <Fragment key={g.titulo}>
              <h2 className="dia-tit">{g.titulo}</h2>
              {g.filas.map((r) => (
                <TarjetaReserva key={r.id} r={r} vista="cliente" resena={resenas.get(r.id) ?? null} />
              ))}
            </Fragment>
          ))}
        </div>
      ) : (
        <div className="card empty-rider">
          <p className="muted">
            {historial
              ? "Aquí verás las rentas que ya terminaron (para calificar a la compañía), las que no siguieron y las que cancelaste."
              : "No tienes solicitudes activas."}
          </p>
          {!historial && <Link href="/explorar" className="btn primary">Buscar equipos</Link>}
        </div>
      )}
    </>
  );
}
