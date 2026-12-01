import Link from "next/link";
import { Fragment, Suspense, type ReactNode } from "react";
import { AccesoMensajes } from "@/components/acceso-mensajes";
import { Trazo } from "@/components/flujo-renta";
import { Mapa, type Marcador } from "@/components/mapa";
import { TarjetaReserva, type ReservaFila } from "@/components/tarjeta-reserva";
import { UbicacionBodega } from "@/components/ubicacion-bodega";
import { PanelPasos } from "@/components/tengo/panel-pasos";
import { hoyCO, ocupacionDia, sumarDias, type Movimiento } from "@/lib/agenda";
import { Estrellas, ListaResenas } from "@/components/resenas";
import { ESTADOS_RESERVA } from "@/lib/cobro";
import { esRentada, finOcupacion, negociacionDemorada, porVolver, type Paso } from "@/lib/flujo";
import type { CalificacionCliente } from "@/lib/flujo-servidor";
import { agruparPorDia, pesos, rangoCO } from "@/lib/medellin";
import type { PerfilCliente } from "@/lib/perfil";
import { promedioTexto, type Resena } from "@/lib/resenas";

export type CompaniaPanel = {
  id: string;
  nombre: string;
  zona: string | null;
  ciudad: string;
  creado: string;
  verificada: boolean;
  lat: number | null;
  lng: number | null;
};
export type BloqueoPanel = { equipo_id: string; cantidad: number; desde: string; hasta: string };

// BETA: precio de referencia de la solicitud (sin comisión de ENRENTA).
const valor = (r: ReservaFila) => r.alquiler + r.transporte + r.tecnico;
const DIA = 864e5;
const DIAS_PARA_CALIFICAR = 60;

// Panel de la compañía (solo dibuja; los datos los trae la página): indicadores y el seguimiento de
// cada renta en 4 pasos conectados (Solicitudes → Negociación → Rentado → Reseñas), como en la app.
export function PanelVista({
  c,
  reservas,
  equipos,
  bloqueos,
  resenas,
  perfiles = {},
  calificadas = null,
  faltaSql = "",
  paso = null,
}: {
  c: CompaniaPanel;
  reservas: ReservaFila[];
  equipos: { id: string; unidades: number }[];
  bloqueos: BloqueoPanel[];
  resenas: Resena[];
  perfiles?: Record<string, PerfilCliente>; // el perfil de quien pidió, por id de solicitud
  calificadas?: Map<string, CalificacionCliente> | null; // null = falta el SQL 0011
  faltaSql?: string; // aviso si falta el SQL 0015 o 0016
  paso?: Paso | null; // el paso que se abre (?paso=1); si no, el primero con algo por hacer
}) {
  const ahora = new Date().getTime(); // (Date.now no se permite al dibujar)
  const hace30 = ahora - 30 * DIA;
  const porFecha = (campo: "entrega" | "recogida") => (a: ReservaFila, b: ReservaFila) => a[campo].localeCompare(b[campo]);

  // 1 · Solicitudes: por aceptar o rechazar (las que aún no pasan).
  const solicitudes = reservas.filter((r) => r.estado === "pendiente" && Date.parse(r.recogida) >= ahora);
  const rechazadas = reservas.filter((r) => r.estado === "rechazada" && Date.parse(r.creado) >= hace30);
  // 2 · Negociación: aceptadas, la del show más cercano primero.
  const negociacion = reservas.filter((r) => r.estado === "aceptada").sort(porFecha("entrega"));
  const demoradas = negociacion.filter((r) => negociacionDemorada(r, ahora)).length;
  const noConcretadas = reservas.filter(
    (r) => (r.estado === "no_concretada" || (r.estado === "cancelada" && r.aceptada_en)) && Date.parse(r.creado) >= hace30,
  );
  // 3 · Rentado: confirmadas hasta que el equipo vuelve.
  const rentado = reservas.filter(esRentada);
  const atrasadas = rentado.filter((r) => porVolver(r, ahora)).sort(porFecha("recogida"));
  const enShow = rentado.filter((r) => !porVolver(r, ahora) && Date.parse(r.entrega) <= ahora).sort(porFecha("recogida"));
  const porSalir = rentado.filter((r) => Date.parse(r.entrega) > ahora).sort(porFecha("entrega"));
  // 4 · Reseñas: devueltas en los últimos 60 días, las por calificar primero.
  const devueltas = reservas
    .filter((r) => r.estado === "completada" && Date.parse(r.devuelta_en ?? r.recogida) >= ahora - DIAS_PARA_CALIFICAR * DIA)
    .sort((a, b) => (b.devuelta_en ?? b.recogida).localeCompare(a.devuelta_en ?? a.recogida));
  const porCalificar = calificadas ? devueltas.filter((r) => !calificadas.has(r.id)) : [];
  const yaCalificadas = calificadas ? devueltas.filter((r) => calificadas.has(r.id)) : [];

  const cuentas = [solicitudes.length, negociacion.length, rentado.length, porCalificar.length];
  const alertas = [solicitudes.length > 0, demoradas > 0, atrasadas.length > 0, porCalificar.length > 0];
  const primero = alertas.findIndex(Boolean);
  const pasoInicial: Paso = paso ?? (primero === -1 ? 0 : (primero as Paso));

  const tarjeta = (r: ReservaFila) => (
    <TarjetaReserva
      key={r.id}
      r={r}
      vista="compania"
      perfil={perfiles[r.id] ?? null}
      calificacion={calificadas?.get(r.id) ?? null}
    />
  );

  const historial = reservas
    .filter((r) => ["completada", "cancelada", "rechazada", "no_concretada"].includes(r.estado))
    .sort((a, b) => (b.actualizado ?? b.creado).localeCompare(a.actualizado ?? a.creado))
    .slice(0, 6);

  // Indicadores
  const mesActual = hoyCO().slice(0, 7);
  const contactosMes = reservas.filter((r) => r.creado.slice(0, 7) === mesActual).length;
  const nombreMes = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", month: "long" }).format(new Date());
  // Solo las rentas confirmadas (y los bloqueos) apartan equipo en la agenda; si ya debían volver,
  // siguen ocupándolo hasta que se marquen como devueltas.
  const movs: Movimiento[] = [
    ...rentado.flatMap((r) =>
      r.reserva_items.map((i) => ({ equipo_id: i.equipo_id, cantidad: i.cantidad, desde: r.entrega, hasta: finOcupacion(r, ahora), bloqueo: false })),
    ),
    ...bloqueos.map((b) => ({ ...b, bloqueo: true })),
  ];
  const hoy = hoyCO();
  const dias = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, i));
  const capacidad = equipos.reduce((a, e) => a + e.unidades * dias.length, 0);
  const ocupado = equipos.reduce(
    (a, e) =>
      a +
      dias.reduce((b, d) => {
        const o = ocupacionDia(movs, e.id, d);
        return b + Math.min(e.unidades, o.usadas + o.bloqueadas);
      }, 0),
    0,
  );
  const ocupacion = capacidad ? Math.round((ocupado / capacidad) * 100) : 0;
  const promedio = resenas.length ? resenas.reduce((a, r) => a + r.estrellas, 0) / resenas.length : 0;
  const desde = new Date(c.creado).getFullYear();

  // Mapa: la bodega y los lugares a donde va el equipo.
  const marcadores: Marcador[] = [];
  if (c.lat !== null && c.lng !== null) {
    marcadores.push({ id: "bodega", lat: Number(c.lat), lng: Number(c.lng), texto: "Tu bodega", tipo: "lugar" });
  }
  const destinos = new Map<string, { lat: number; lng: number }>();
  for (const r of [...solicitudes, ...negociacion, ...rentado]) {
    const rr = r as ReservaFila & { lugar_lat?: number | null; lugar_lng?: number | null };
    if (rr.modalidad === "entrega" && rr.lugar_lat != null && rr.lugar_lng != null)
      destinos.set(rr.lugar_nombre, { lat: Number(rr.lugar_lat), lng: Number(rr.lugar_lng) });
  }
  destinos.forEach((p, nombre) => marcadores.push({ id: nombre, ...p, texto: nombre, tipo: "lugar" }));

  return (
    <>
      <div className="page-hd">
        <div>
          <h1 className="title-lg">{c.nombre}</h1>
          <p className="muted">
            Bodega en {c.zona ?? c.ciudad} · en ENRENTA desde {desde} ·{" "}
            {c.verificada ? <span className="ok-txt">✓ Verificada</span> : <span className="warn-txt">Sin verificar</span>}
          </p>
        </div>
        <div className="row-actions">
          <Link href="/tengo/inventario" className="btn">Ver inventario y agenda</Link>
          <Link href="/tengo/inventario/nuevo" className="btn primary">Publicar equipo</Link>
        </div>
      </div>

      <div className="kpis">
        <div className={`card kpi ${solicitudes.length + negociacion.length ? "alerta" : ""}`}>
          <span className="lbl">Por definir</span>
          <b>{solicitudes.length + negociacion.length}</b>
          <span className="fine">
            {solicitudes.length + negociacion.length
              ? `${pesos([...solicitudes, ...negociacion].reduce((a, r) => a + valor(r), 0))} entre solicitudes y negociaciones`
              : "Al día"}
          </span>
        </div>
        <div className="card kpi">
          <span className="lbl">Rentado</span>
          <b>{rentado.length}</b>
          <span className="fine">{pesos(rentado.reduce((a, r) => a + valor(r), 0))} en precio de referencia</span>
        </div>
        <div className="card kpi">
          <span className="lbl">Contactos en {nombreMes}</span>
          <b>{contactosMes}</b>
          <span className="fine">solicitudes que te llegaron</span>
        </div>
        <div className="card kpi">
          <span className="lbl">Ocupación · 14 días</span>
          <b>{ocupacion} %</b>
          <span className="fine">unidades-día rentadas o bloqueadas</span>
        </div>
      </div>

      <Suspense fallback={null}>
        <AccesoMensajes lado="compania" />
      </Suspense>
      {faltaSql && <p className="note warn-txt">{faltaSql}</p>}

      {!c.verificada && (
        <p className="note">
          Verifica tu compañía con su NIT y el RUT o el certificado de Cámara de Comercio para mostrar el sello «Verificada» a
          los clientes. Es opcional: mientras tanto ya puedes publicar y recibir solicitudes.{" "}
          <Link href="/tengo/verificacion">Verificar mi compañía</Link>
        </p>
      )}

      <div className="panel">
        <div className="panel-main">
          {equipos.length === 0 && (
            <div className="card">
              <h2>Publica tu primer equipo</h2>
              <p className="muted">Cuando publiques el primero, tu compañía aparece en el mapa de ENRENTA.</p>
              <Link href="/tengo/inventario/nuevo" className="btn primary" style={{ justifySelf: "start" }}>
                + Publicar equipo
              </Link>
            </div>
          )}

          <PanelPasos
            cuentas={cuentas}
            alertas={alertas}
            inicial={pasoInicial}
            paneles={[
              <Fragment key="solicitudes">
                {solicitudes.length ? (
                  agruparPorDia(solicitudes).map((g) => (
                    <section key={g.titulo} className="bk-list" aria-label={g.titulo}>
                      <h3 className="dia-tit">{g.titulo}</h3>
                      {g.filas.map(tarjeta)}
                    </section>
                  ))
                ) : (
                  <Vacio icono="bandeja">
                    No tienes solicitudes nuevas. Cuando un cliente toque «Agendar» en su rider, la solicitud llega aquí para que la
                    aceptes o la rechaces.
                  </Vacio>
                )}
                <Cerradas titulo="Rechazadas" items={rechazadas} tarjeta={tarjeta} />
              </Fragment>,

              <Fragment key="negociacion">
                {demoradas > 0 && (
                  <p className="note recordatorio">
                    <Trazo n="reloj" tam={20} grosor={2} />
                    <span>
                      {demoradas === 1 ? "1 negociación lleva" : `${demoradas} negociaciones llevan`} rato sin definirse. Cuéntanos si se
                      concretó: así el equipo queda apartado (o libre) a tiempo.
                    </span>
                  </p>
                )}
                {negociacion.length ? (
                  <section className="bk-list" aria-label="En negociación">
                    {negociacion.map(tarjeta)}
                  </section>
                ) : (
                  <Vacio icono="chat">No tienes negociaciones abiertas. Cuando aceptes una solicitud, aquí defines si la renta se concretó.</Vacio>
                )}
                <Cerradas titulo="No se concretaron" items={noConcretadas} tarjeta={tarjeta} />
              </Fragment>,

              <Fragment key="rentado">
                {rentado.length ? (
                  <>
                    <Grupo titulo="Ya debían volver" items={atrasadas} tarjeta={tarjeta} alerta />
                    <Grupo titulo="En el show" items={enShow} tarjeta={tarjeta} />
                    <Grupo titulo="Por salir" items={porSalir} tarjeta={tarjeta} />
                  </>
                ) : (
                  <Vacio icono="camion">Aquí verás las rentas confirmadas: el equipo queda apartado hasta que marques que volvió.</Vacio>
                )}
              </Fragment>,

              <Fragment key="resenas">
                {calificadas === null && <p className="note warn-txt">Falta ejecutar el SQL 0011_calificar_clientes.sql en Supabase para calificar a tus clientes.</p>}
                <Grupo titulo="Por calificar" items={porCalificar} tarjeta={tarjeta} alerta />
                <Grupo titulo={`Calificadas · últimos ${DIAS_PARA_CALIFICAR} días`} items={yaCalificadas} tarjeta={tarjeta} />
                {!devueltas.length && (
                  <Vacio icono="estrella">
                    Cuando el equipo de una renta vuelva, aquí cuentas cómo te fue con el cliente y si hubo alguna novedad.
                  </Vacio>
                )}
                {devueltas.length > 0 && <p className="fine">Lo que tus clientes dicen de ti está en «Reseñas», al lado.</p>}
              </Fragment>,
            ]}
          />
        </div>

        <aside className="panel-side">
          <section className="card side-card">
            <div className="sec-hd">
              <h2>A dónde va tu equipo</h2>
              <span className="fine">
                {destinos.size} {destinos.size === 1 ? "lugar" : "lugares"}
              </span>
            </div>
            <div className="mapa-side">
              <Mapa etiqueta="Mapa con tu bodega y los lugares de tus reservas" marcadores={marcadores} encuadrar zoom={12} />
            </div>
          </section>

          <section className="card side-card">
            <h2>Historial reciente</h2>
            {historial.length ? (
              <ul className="mini-list">
                {historial.map((r) => {
                  const est = ESTADOS_RESERVA[r.estado];
                  return (
                    <li key={r.id}>
                      <span>
                        <b>{r.codigo}</b> {r.cliente_nombre}
                        <span className="fine bloque">{rangoCO(r.entrega, r.recogida)}</span>
                      </span>
                      <span className={`tag ${est?.tono ?? ""}`}>{est?.texto ?? r.estado}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="fine">Aquí verás las solicitudes que no se concretaron o que el cliente canceló.</p>
            )}
          </section>

          <section className="card side-card" aria-labelledby="panel-resenas">
            <div className="sec-hd">
              <h2 id="panel-resenas">Reseñas</h2>
              <span className="fine">
                {resenas.length ? (
                  <>
                    <Estrellas valor={promedio} /> {promedioTexto(promedio)} · {resenas.length}{" "}
                    {resenas.length === 1 ? "reseña" : "reseñas"}
                  </>
                ) : (
                  "Aún no tienes"
                )}
              </span>
            </div>
            <ListaResenas resenas={resenas.slice(0, 5)} compania={c.nombre} puedeResponder />
            <p className="fine">
              Los clientes califican las rentas que confirmas.{" "}
              <Link href={`/compania/${c.id}`}>Ver tu perfil público</Link> (puedes compartir ese enlace).
            </p>
          </section>

          <section className="card side-card">
            <h2>Ubicación de tu bodega</h2>
            <p className="fine">Elige la ciudad y mueve el pin hasta la puerta para que las distancias y el transporte sean exactos.</p>
            <UbicacionBodega
              companiaId={c.id}
              inicial={c.lat !== null && c.lng !== null ? { lat: Number(c.lat), lng: Number(c.lng) } : null}
              ciudad={c.ciudad}
            />
          </section>
        </aside>
      </div>
    </>
  );
}

type Tarjeta = (r: ReservaFila) => ReactNode;

// Un grupo con título (no se muestra si está vacío).
function Grupo({ titulo, items, tarjeta, alerta = false }: { titulo: string; items: ReservaFila[]; tarjeta: Tarjeta; alerta?: boolean }) {
  if (!items.length) return null;
  return (
    <section className="bk-list" aria-label={titulo}>
      <h3 className={`dia-tit${alerta ? " mal" : ""}`}>
        {titulo} · {items.length}
      </h3>
      {items.map(tarjeta)}
    </section>
  );
}

// Las que no siguieron (rechazadas o no concretadas, últimos 30 días), plegadas.
function Cerradas({ titulo, items, tarjeta }: { titulo: string; items: ReservaFila[]; tarjeta: Tarjeta }) {
  if (!items.length) return null;
  return (
    <details className="flujo-cerradas">
      <summary>
        {titulo} · últimos 30 días ({items.length})
      </summary>
      <div className="bk-list">{items.map(tarjeta)}</div>
    </details>
  );
}

function Vacio({ icono, children }: { icono: "bandeja" | "chat" | "camion" | "estrella"; children: ReactNode }) {
  return (
    <div className="vacio flujo-vacio">
      <Trazo n={icono} tam={26} />
      <p>{children}</p>
    </div>
  );
}
