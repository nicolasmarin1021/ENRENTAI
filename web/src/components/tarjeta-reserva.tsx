import { ESTADOS_RESERVA } from "@/lib/cobro";
import { negociacionDemorada, porVolver, queSigueCliente, queSigueCompania } from "@/lib/flujo";
import { fechaCO, pesos, rangoCO } from "@/lib/medellin";
import { lineaTrabajo, plural, promedioCorto, type PerfilCliente } from "@/lib/perfil";
import {
  AccionesNegociacion,
  AccionesRentado,
  AccionesSolicitud,
  CalificarCliente,
  ConfirmarCliente,
  type CalificacionInicial,
} from "./acciones-flujo";
import { CancelarReserva } from "./acciones-reserva";
import { BotonPDF } from "./boton-pdf";
import { BotonPreguntar } from "./boton-preguntar";
import { LineaRenta } from "./flujo-renta";
import { Avatar, TarjetaPerfil } from "./perfil-cliente";
import { CalificarCompania } from "./resenas";

export type ReservaFila = {
  id: string;
  codigo: string;
  estado: string;
  entrega: string;
  recogida: string;
  dias: number;
  modalidad: "entrega" | "retiro";
  lugar_nombre: string;
  lugar_direccion: string | null;
  distancia_km: number | null;
  con_tecnico: boolean;
  alquiler: number;
  transporte: number;
  tecnico: number;
  servicio: number;
  deposito_pct: number;
  deposito: number;
  comision: number;
  total: number;
  nota: string | null;
  motivo_rechazo: string | null;
  aceptada_en?: string | null; // SQL 0015: fechas de cada paso
  cerrada_en?: string | null;
  devuelta_en?: string | null;
  cliente_confirma?: boolean | null; // SQL 0016: lo que dijo el cliente en la negociación
  cliente_nombre: string;
  compania_id: string;
  creado: string;
  actualizado?: string;
  companias: { nombre: string; zona: string | null; direccion_bodega: string | null; horario_bodega: string | null } | null;
  reserva_items: { equipo_id: string; nombre: string; cantidad: number; precio_dia: number }[];
  lugar_lat?: number | null;
  lugar_lng?: number | null;
};

export const SELECT_RESERVA =
  "id, codigo, estado, entrega, recogida, dias, modalidad, lugar_nombre, lugar_direccion, distancia_km, con_tecnico, " +
  "lugar_lat, lugar_lng, alquiler, transporte, tecnico, servicio, deposito_pct, deposito, comision, total, nota, motivo_rechazo, cliente_nombre, compania_id, creado, actualizado, " +
  "companias(nombre, zona, direccion_bodega, horario_bodega), reserva_items(equipo_id, nombre, cantidad, precio_dia)";

const km = (n: number | null) => (n === null ? null : `${String(Math.round(Number(n) * 10) / 10).replace(".", ",")} km`);

// Una solicitud vista por el cliente o por la compañía (BETA: precio de referencia, sin cobros de ENRENTA),
// con la línea de sus 4 pasos y lo que se puede hacer en el paso en que va.
export function TarjetaReserva({
  r,
  vista,
  resena = null,
  calificacion = null,
  perfil = null,
}: {
  r: ReservaFila;
  vista: "cliente" | "compania";
  resena?: { estrellas: number; comentario: string | null } | null; // la reseña del cliente, si ya calificó
  calificacion?: CalificacionInicial; // la que la compañía le dejó al cliente (SQL 0011)
  perfil?: PerfilCliente | null; // el perfil de quien pidió, para la compañía (SQL 0010 a 0012)
}) {
  const nombreCliente = perfil?.nombre || r.cliente_nombre || "Cliente";
  const trabajo = lineaTrabajo(perfil);
  const resumen = perfil?.calificacion;
  const ahora = new Date().getTime(); // (Date.now no se permite al dibujar)
  const atrasada = porVolver(r, ahora);
  const salio = Date.parse(r.entrega) <= ahora;
  const est = ESTADOS_RESERVA[r.estado] ?? { texto: r.estado, tono: "" };
  const referencia = r.alquiler + r.transporte + r.tecnico;
  const futura = new Date(r.entrega) > new Date();
  // Se califica una solicitud rentada desde su fecha de entrega.
  const puedeCalificar = vista === "cliente" && !futura && ["confirmada", "en_curso", "completada"].includes(r.estado);
  const logistica =
    (r.modalidad === "entrega"
      ? `Entrega en ${r.lugar_nombre} ${fechaCO(r.entrega)} · recogida ${fechaCO(r.recogida)}`
      : `Retiro en bodega${r.companias?.direccion_bodega ? ` (${r.companias.direccion_bodega})` : ""} ${fechaCO(r.entrega)} · devolución ${fechaCO(r.recogida)}`) +
    (r.con_tecnico ? " · con técnico" : "");

  return (
    <article className="card bk">
      <header className="bk-hd">
        <span className="code">{r.codigo}</span>
        <span className={`tag ${est.tono}`}>{est.texto}</span>
        <span className="bk-when">
          {rangoCO(r.entrega, r.recogida)} · {r.dias} {r.dias === 1 ? "día" : "días"}
        </span>
      </header>

      {/* En qué paso va y qué sigue */}
      <div className={`bk-flujo${atrasada && vista === "compania" ? " mal" : ""}`}>
        <LineaRenta r={r} detalle />
        <p>
          {vista === "compania" ? queSigueCompania(r, ahora) : queSigueCliente(r, ahora)}
          {vista === "compania" && r.estado === "aceptada" && (r.cliente_confirma || negociacionDemorada(r, ahora)) && (
            <span className="bk-chips">
              {r.cliente_confirma && <span className="tag sm ok">✓ El cliente dice que sí se concretó</span>}
              {negociacionDemorada(r, ahora) && <span className="tag sm warn">⏰ Define si se concretó</span>}
            </span>
          )}
        </p>
      </div>

      <div className="bk-body">
        <div className="bk-col">
          {vista === "compania" ? (
            <>
              <span className="lbl">Cliente</span>
              {perfil ? (
                <div className="bk-cliente">
                  <Avatar nombre={nombreCliente} foto={perfil.foto} tam={40} />
                  <div>
                    <b>{nombreCliente}</b>
                    {trabajo && <span className="trabajo">{trabajo}</span>}
                  </div>
                </div>
              ) : (
                <b>{nombreCliente}</b>
              )}
              {perfil?.identidad_verificada && <span className="ok-txt fine">✓ Identidad verificada</span>}
              {/* Lo que dicen otras compañías de este cliente */}
              {resumen && resumen.total > 0 && (
                <span className="fine">
                  <b className="estrellas-txt">★ {promedioCorto(resumen.promedio)}</b> · {plural(resumen.total, "calificación", "calificaciones")}
                  {resumen.problemas > 0 && <span className="mal-txt"> · ⚠ {plural(resumen.problemas, "reporte", "reportes")}</span>}
                </span>
              )}
              {r.distancia_km !== null && <span className="fine">a {km(r.distancia_km)} de tu bodega</span>}
            </>
          ) : (
            <>
              <span className="lbl">Compañía</span>
              <b>{r.companias?.nombre}</b>
              {r.companias?.zona && <span className="fine">{r.companias.zona}</span>}
            </>
          )}
          <span className="lbl mt">Show</span>
          <b>{r.lugar_nombre}</b>
        </div>
        <div className="bk-col">
          <span className="lbl">Equipos</span>
          <ul className="bk-items">
            {r.reserva_items.map((i, k) => (
              <li key={k}>
                <span className="cant">{i.cantidad}×</span>
                {i.nombre}
              </li>
            ))}
          </ul>
          <p className="fine logi">{logistica}</p>
        </div>
        <div className="bk-amt">
          <span className="lbl">Precio de referencia</span>
          <b>{pesos(referencia)}</b>
          <span className="fine">
            {vista === "compania" ? "Sin comisión de ENRENTA en la BETA" : "El valor final lo acuerdas con la compañía"}
          </span>
        </div>
      </div>

      {r.nota && <p className="bk-note">“{r.nota}”</p>}
      {/* Para saber a quién le rentas: su perfil y lo que dicen otras compañías (como en la app). */}
      {vista === "compania" && perfil && (
        <details className="bk-perfil">
          <summary>Ver el perfil de {nombreCliente.split(" ")[0]}</summary>
          <TarjetaPerfil p={perfil} />
        </details>
      )}
      {["rechazada", "no_concretada"].includes(r.estado) && r.motivo_rechazo && <p className="bk-note">Motivo: {r.motivo_rechazo}</p>}
      <footer className="bk-ft">
        <details>
          <summary>Detalle de la cotización</summary>
          <dl className="cobro mini">
            <div><dt>Alquiler ({r.dias} {r.dias === 1 ? "día" : "días"})</dt><dd>{pesos(r.alquiler)}</dd></div>
            <div><dt>Transporte</dt><dd>{r.modalidad === "retiro" ? "Retiro en bodega" : pesos(r.transporte)}</dd></div>
            {r.tecnico > 0 && <div><dt>Técnico</dt><dd>{pesos(r.tecnico)}</dd></div>}
            <div className="total"><dt>Total de referencia</dt><dd>{pesos(referencia)}</dd></div>
          </dl>
          <p className="fine">
            Precio de referencia: el valor final se acuerda directamente con la compañía. Solicitud enviada{" "}
            {fechaCO(r.creado)}.
          </p>
        </details>
        <div className="bk-actions">
          {puedeCalificar && (
            <CalificarCompania reservaId={r.id} compania={r.companias?.nombre ?? "la compañía"} inicial={resena} />
          )}
          {vista === "compania" && r.estado === "pendiente" && <AccionesSolicitud r={r} />}
          {vista === "compania" && r.estado === "aceptada" && <AccionesNegociacion r={r} />}
          {vista === "compania" && (r.estado === "confirmada" || r.estado === "en_curso") && salio && <AccionesRentado r={r} />}
          {vista === "compania" && r.estado === "completada" && <CalificarCliente r={r} inicial={calificacion} />}
          {vista === "cliente" && r.estado === "aceptada" && <ConfirmarCliente r={r} />}
          {(
            <BotonPDF
              texto="Cotización PDF"
              datos={{
                tipo: "cotizacion",
                numero: r.codigo,
                cliente: { nombre: r.cliente_nombre },
                compania: {
                  nombre: r.companias?.nombre ?? "",
                  zona: r.companias?.zona,
                  direccionBodega: r.companias?.direccion_bodega,
                  horario: r.companias?.horario_bodega,
                },
                evento: {
                  lugar: r.lugar_nombre,
                  direccion: r.lugar_direccion,
                  entrega: r.entrega,
                  recogida: r.recogida,
                  dias: r.dias,
                  modalidad: r.modalidad,
                  distanciaKm: r.distancia_km === null ? null : Number(r.distancia_km),
                },
                items: r.reserva_items.map((i) => ({ nombre: i.nombre, cantidad: i.cantidad, precioDia: i.precio_dia })),
                tecnico: r.con_tecnico ? { nombre: "Técnico", valor: r.tecnico } : null,
                cobro: {
                  alquiler: r.alquiler,
                  transporte: r.transporte,
                  tecnico: r.tecnico,
                  servicio: 0,
                  depositoPct: 0,
                  deposito: 0,
                  total: referencia,
                },
              }}
            />
          )}
          {vista === "cliente" && futura && ["pendiente", "aceptada", "confirmada"].includes(r.estado) && (
            <CancelarReserva id={r.id} />
          )}
          {vista === "cliente" && ["pendiente", "aceptada", "confirmada"].includes(r.estado) && (
            <BotonPreguntar companiaId={r.compania_id} className="btn primary" texto={`Hola, te escribo por la solicitud ${r.codigo}: `}>
              Conversar con proveedor
            </BotonPreguntar>
          )}
        </div>
      </footer>
    </article>
  );
}
