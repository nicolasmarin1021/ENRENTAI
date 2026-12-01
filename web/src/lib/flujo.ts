// El seguimiento de cada renta en 4 pasos (SQL 0015 y 0016), igual que en la app
// (mobile/src/lib/reservas.ts y mobile/src/lib/flujo.ts):
// 1. Solicitud: el cliente toca «Agendar» y la compañía la acepta o la rechaza.
// 2. Negociación: la compañía le escribe al cliente por WhatsApp con el resumen del rider y marca
//    «Renta confirmada» (ahí se aparta el equipo) o «No se concretó». El cliente también cuenta
//    si se concretó.
// 3. Rentado: el equipo está afuera hasta que la compañía marca que volvió.
// 4. Reseñas: la compañía califica al cliente y cuenta si hubo alguna novedad.
import type { ReservaFila } from "@/components/tarjeta-reserva";
import { diaCO, fechaCO, pesos } from "./medellin";

export type Paso = 0 | 1 | 2 | 3;
export const PASOS = [
  { titulo: "Solicitud", corto: "Solicitudes" },
  { titulo: "Negociación", corto: "Negociación" },
  { titulo: "Rentado", corto: "Rentado" },
  { titulo: "Reseña", corto: "Reseñas" },
] as const;

export const FALTA_SQL_FLUJO = "Falta ejecutar el SQL 0015_flujo_renta.sql en Supabase para usar los 4 pasos de cada renta.";
export const FALTA_SQL_CLIENTE = "Falta ejecutar el SQL 0016_cliente_confirma.sql en Supabase para que el cliente confirme la renta.";

// En qué paso va una solicitud y si se cerró ahí sin seguir (rechazada, no concretada, cancelada).
export function pasoDe(r: Pick<ReservaFila, "estado" | "aceptada_en">): { paso: Paso; cortada: boolean } {
  switch (r.estado) {
    case "pendiente":
      return { paso: 0, cortada: false };
    case "rechazada":
      return { paso: 0, cortada: true };
    case "aceptada":
      return { paso: 1, cortada: false };
    case "no_concretada":
      return { paso: 1, cortada: true };
    case "cancelada":
      return { paso: r.aceptada_en ? 1 : 0, cortada: true };
    case "confirmada":
    case "en_curso":
      return { paso: 2, cortada: false };
    default:
      return { paso: 3, cortada: false }; // completada
  }
}

export const esRentada = (r: Pick<ReservaFila, "estado">) => r.estado === "confirmada" || r.estado === "en_curso";

// La renta ya debía volver y la compañía no ha marcado el equipo como devuelto.
export const porVolver = (r: ReservaFila, ahora = Date.now()) => esRentada(r) && Date.parse(r.recogida) < ahora;

// Hasta cuándo aparta equipo una renta: si ya debía volver y no se ha marcado como devuelta,
// sigue ocupándolo hasta mañana a esta hora (igual que unidades_ocupadas en el SQL 0015).
export const finOcupacion = (r: Pick<ReservaFila, "recogida">, ahora = Date.now()) =>
  Date.parse(r.recogida) < ahora ? new Date(ahora + 864e5).toISOString() : r.recogida;

// Una negociación que lleva mucho sin definirse: aceptada hace más de 20 h o con el show a menos de un día.
export function negociacionDemorada(r: ReservaFila, ahora = Date.now()) {
  if (r.estado !== "aceptada") return false;
  const desde = Date.parse(r.aceptada_en ?? r.creado);
  return ahora - desde > 20 * 36e5 || Date.parse(r.entrega) - ahora < 864e5;
}

// "hace 5 min", "hace 3 h", "hace 2 días"
export function hace(iso: string, ahora = Date.now()) {
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 6e4));
  if (min < 60) return min <= 1 ? "hace un momento" : `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hace 1 día" : `hace ${d} días`;
}

// "300 123 4567" → "573001234567"; null si no es un celular que sirva para WhatsApp.
export function whatsappDe(telefono: string | null | undefined) {
  const d = (telefono ?? "").replace(/\D/g, "");
  const n = d.length === 10 && d.startsWith("3") ? `57${d}` : d;
  return n.length >= 11 && n.length <= 15 ? n : null;
}

// Cómo se llama cada paso (hecho, en curso o donde se cortó) y su fecha, para la línea de avance.
export function etapas(r: ReservaFila, ahora = Date.now()) {
  const { paso, cortada } = pasoDe(r);
  const volver = porVolver(r, ahora);
  const nombres = [
    { hecho: "Recibida", ahora: "Por responder", corte: r.estado === "cancelada" ? "Cancelada" : "Rechazada", fecha: diaCO(r.creado) },
    {
      hecho: "Aceptada",
      ahora: "Negociando",
      corte: r.estado === "cancelada" ? "Cancelada" : "No se concretó",
      fecha: r.aceptada_en ? diaCO(r.aceptada_en) : "",
    },
    {
      hecho: "Confirmada",
      ahora: volver ? "Por volver" : Date.parse(r.entrega) > ahora ? "Por salir" : "En el show",
      corte: "",
      fecha: r.cerrada_en ? diaCO(r.cerrada_en) : "",
    },
    { hecho: "Devuelto", ahora: "Devuelto", corte: "", fecha: r.devuelta_en ? diaCO(r.devuelta_en) : "" },
  ];
  const terminada = r.estado === "completada";
  const estadoDe = (i: number): "hecho" | "ahora" | "corte" | "luego" =>
    i < paso || (i === paso && terminada) ? "hecho" : i === paso ? (cortada ? "corte" : "ahora") : "luego";
  return { paso, cortada, volver, nombres, estadoDe };
}

// Qué sigue en esta renta, dicho para la compañía.
export function queSigueCompania(r: ReservaFila, ahora = Date.now()) {
  switch (r.estado) {
    case "pendiente":
      return "Acepta o rechaza esta solicitud. Al aceptarla se abre WhatsApp con el resumen del rider para el cliente. Todavía no aparta equipo.";
    case "aceptada":
      return r.cliente_confirma
        ? "El cliente dice que la renta sí se concretó. Márcala como «Renta confirmada» para apartar el equipo en tu inventario."
        : "Cuadra los detalles por WhatsApp y marca si la renta se concretó. El equipo todavía no está apartado: se aparta cuando confirmes la renta.";
    case "confirmada":
    case "en_curso":
      if (porVolver(r, ahora)) return `Debía volver el ${diaCO(r.recogida)}. Márcalo como devuelto para que el equipo quede libre en tu inventario.`;
      return Date.parse(r.entrega) > ahora
        ? `El equipo quedó apartado en tu inventario. Sale el ${fechaCO(r.entrega)}.`
        : `El equipo está en el show. Vuelve el ${fechaCO(r.recogida)}.`;
    case "completada":
      return "El equipo volvió y quedó libre en tu inventario. Cuenta cómo te fue con el cliente y si hubo alguna novedad.";
    case "rechazada":
      return "Rechazaste esta solicitud.";
    case "no_concretada":
      return r.cliente_confirma === false ? "El cliente indicó que la renta no se concretó. El equipo sigue libre." : "Esta renta no se concretó. El equipo sigue libre.";
    case "cancelada":
      return "El cliente canceló esta solicitud.";
    default:
      return "";
  }
}

// Qué sigue en esta renta, dicho para el cliente.
export function queSigueCliente(r: ReservaFila, ahora = Date.now()) {
  switch (r.estado) {
    case "pendiente":
      return "La compañía está revisando tu solicitud. Si la acepta, te escribe por WhatsApp con el resumen.";
    case "aceptada":
      return r.cliente_confirma
        ? "Solo falta que la compañía confirme la renta."
        : "¡La compañía aceptó! Te escribe por WhatsApp para cuadrar los detalles. El equipo queda apartado cuando confirme la renta.";
    case "confirmada":
    case "en_curso":
      return Date.parse(r.entrega) > ahora ? "Renta confirmada: el equipo está apartado para ti." : "Renta confirmada: el equipo está contigo.";
    case "completada":
      return "El equipo volvió a la bodega. ¡Gracias por rentar! Califica a la compañía.";
    case "rechazada":
      return "La compañía no pudo atender esta solicitud. Busca otra compañía con equipo libre.";
    case "no_concretada":
      return r.cliente_confirma === false ? "Le contaste a la compañía que la renta no se concretó." : "Esta renta no se concretó.";
    case "cancelada":
      return "Cancelaste esta solicitud.";
    default:
      return "";
  }
}

// El mensaje con el que la compañía abre la conversación cuando acepta una solicitud:
// el saludo y todo el resumen del rider que armó el cliente (igual que en la app).
export function mensajeAceptada(r: ReservaFila) {
  const nombre = (r.cliente_nombre || "").trim().split(" ")[0];
  const compania = r.companias?.nombre ?? "tu proveedor";
  const logistica =
    r.modalidad === "entrega"
      ? `Entrega y recogida en ${r.lugar_nombre}${r.lugar_direccion ? ` (${r.lugar_direccion})` : ""}`
      : `Retiro y devolución en nuestra bodega${r.companias?.direccion_bodega ? ` (${r.companias.direccion_bodega})` : ""}`;
  return [
    `Hola${nombre ? ` ${nombre}` : ""}, te escribimos de ${compania}. Recibimos tu solicitud ${r.codigo} en ENRENTA y la aceptamos. Este es el resumen de tu rider:`,
    "",
    ...r.reserva_items.map((i) => `• ${i.cantidad}× ${i.nombre}`),
    "",
    `📅 Desde el ${fechaCO(r.entrega)} hasta el ${fechaCO(r.recogida)} (${r.dias} ${r.dias === 1 ? "día" : "días"})`,
    `📍 ${logistica}`,
    ...(r.con_tecnico ? ["🎧 Con técnico"] : []),
    `💲 Precio de referencia en ENRENTA: ${pesos(r.alquiler + r.transporte + r.tecnico)}`,
    ...(r.nota?.trim() ? [`📝 Tu nota: ${r.nota.trim()}`] : []),
    "",
    "¿Cuadramos los detalles para confirmar la renta?",
  ].join("\n");
}
