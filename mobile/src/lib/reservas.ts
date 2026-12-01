import { useEffect, useState } from "react";
import { aISO, leerLocal } from "./formato";
import { supabase, supabaseConfigurado } from "./supabase";

// Solicitudes (tabla "reservas"). En la BETA cada renta pasa por 4 pasos (SQL 0015):
// 1. Solicitud: el cliente toca «Rentar» y la compañía la acepta o la rechaza.
// 2. Negociación: la compañía le escribe al cliente por WhatsApp y marca «Renta confirmada»
//    (ahí se aparta el equipo) o «No se concretó».
// 3. Rentado: el equipo está afuera hasta que la compañía marca que volvió.
// 4. Reseñas: la compañía califica al cliente y cuenta si hubo alguna novedad.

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
  nota: string | null;
  motivo_rechazo: string | null;
  aceptada_en?: string | null; // SQL 0015
  cerrada_en?: string | null;
  devuelta_en?: string | null;
  cliente_confirma?: boolean | null; // SQL 0016: lo que dijo el cliente en la negociación (null = nada)
  cliente_nombre: string;
  compania_id: string;
  creado: string;
  companias: { nombre: string; zona: string | null; direccion_bodega: string | null; horario_bodega: string | null } | null;
  reserva_items: { equipo_id: string; nombre: string; cantidad: number; precio_dia: number }[];
};

const SELECT_BASE =
  "id, codigo, estado, entrega, recogida, dias, modalidad, lugar_nombre, lugar_direccion, distancia_km, con_tecnico, " +
  "alquiler, transporte, tecnico, nota, motivo_rechazo, cliente_nombre, compania_id, creado, " +
  "companias(nombre, zona, direccion_bodega, horario_bodega), reserva_items(equipo_id, nombre, cantidad, precio_dia)";
export const FALTA_SQL_FLUJO = "Falta ejecutar el SQL 0015_flujo_renta.sql en Supabase para usar los 4 pasos de cada renta.";
export const FALTA_SQL_CLIENTE = "Falta ejecutar el SQL 0016_cliente_confirma.sql en Supabase para que el cliente confirme la renta.";

// Del más nuevo al más viejo: si falta un SQL (faltan sus columnas), se prueba con el anterior.
const SELECTS = [
  { select: `${SELECT_BASE}, aceptada_en, cerrada_en, devuelta_en, cliente_confirma`, falta: "" },
  { select: `${SELECT_BASE}, aceptada_en, cerrada_en, devuelta_en`, falta: FALTA_SQL_CLIENTE },
  { select: SELECT_BASE, falta: FALTA_SQL_FLUJO },
];

// Lee solicitudes con las fechas de cada paso y lo que dijo el cliente. Si todavía falta un SQL,
// las lee como antes y devuelve en faltaSql el aviso para mostrar ("" si no falta nada).
export async function leerReservas(campo: "cliente" | "compania_id", valor: string) {
  for (const [i, s] of SELECTS.entries()) {
    const r = await supabase.from("reservas").select(s.select).eq(campo, valor).order("entrega");
    if (r.error?.code !== "42703" || i === SELECTS.length - 1)
      return { data: (r.data ?? []) as unknown as ReservaFila[], error: r.error, faltaSql: r.error ? "" : s.falta };
  }
  return { data: [] as ReservaFila[], error: null, faltaSql: "" };
}

// Precio de referencia de la BETA: alquiler + transporte + técnico.
export const referencia = (r: Pick<ReservaFila, "alquiler" | "transporte" | "tecnico">) =>
  Number(r.alquiler) + Number(r.transporte) + Number(r.tecnico);

export type Tono = "" | "ok" | "aviso" | "acento" | "mal";
export const ESTADOS_RESERVA: Record<string, { texto: string; tono: Tono }> = {
  pendiente: { texto: "Por confirmar", tono: "aviso" },
  aceptada: { texto: "En negociación", tono: "acento" },
  confirmada: { texto: "Renta confirmada", tono: "ok" },
  en_curso: { texto: "Equipo en el show", tono: "ok" },
  completada: { texto: "Equipo devuelto", tono: "" },
  rechazada: { texto: "Rechazada", tono: "" },
  no_concretada: { texto: "No se concretó", tono: "" },
  cancelada: { texto: "Cancelada", tono: "" },
};

export const RENTADA = ["confirmada", "en_curso", "completada"];
const ACTIVAS = ["pendiente", "aceptada", "confirmada", "en_curso"];
// Activa: en curso en el flujo y todavía no ha pasado la recogida (o el equipo no ha vuelto).
export const esActiva = (r: ReservaFila, ahora: number) =>
  ACTIVAS.includes(r.estado) && (Date.parse(r.recogida) >= ahora || r.estado === "confirmada" || r.estado === "en_curso");

// ---------------------------------------------------------------- Los 4 pasos
export type Paso = 0 | 1 | 2 | 3; // Solicitud, Negociación, Rentado, Reseña
export const PASOS = [
  { titulo: "Solicitud", corto: "Solicitudes", icono: "bandeja" },
  { titulo: "Negociación", corto: "Negociación", icono: "chat" },
  { titulo: "Rentado", corto: "Rentado", icono: "camion" },
  { titulo: "Reseña", corto: "Reseñas", icono: "estrella" },
] as const;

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

// La renta ya debía volver y la compañía no ha marcado el equipo como devuelto.
export const porVolver = (r: ReservaFila, ahora: number) => (r.estado === "confirmada" || r.estado === "en_curso") && Date.parse(r.recogida) < ahora;

// Una negociación que lleva mucho sin definirse: aceptada hace más de 20 h o con el show a menos de un día.
export function negociacionDemorada(r: ReservaFila, ahora: number) {
  if (r.estado !== "aceptada") return false;
  const desde = r.aceptada_en ? Date.parse(r.aceptada_en) : Date.parse(r.creado);
  return ahora - desde > 20 * 3600000 || Date.parse(r.entrega) - ahora < 86400000;
}

// "hace 5 min", "hace 3 h", "hace 2 días"
export function hace(iso: string, ahora: number) {
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60000));
  if (min < 60) return min <= 1 ? "hace un momento" : `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hace 1 día" : `hace ${d} días`;
}

// Unidades ya apartadas por otras reservas en las fechas del pedido, por equipo.
// Si la función aún no existe en la base de datos, se asume que todo está libre.
export function useOcupadas(entrega: string, recogida: string, version = 0) {
  // Solo con fechas válidas (un pedido guardado con fechas dañadas no debe cerrar la app).
  const clave = leerLocal(entrega) && leerLocal(recogida) ? `${entrega}|${recogida}|${version}` : "";
  const [estado, setEstado] = useState<{ clave: string; mapa: Record<string, number> }>({ clave: "", mapa: {} });

  useEffect(() => {
    if (!clave || !supabaseConfigurado) return;
    let vivo = true;
    supabase.rpc("unidades_ocupadas", { p_desde: aISO(entrega), p_hasta: aISO(recogida) }).then(({ data, error }) => {
      if (!vivo) return;
      const mapa: Record<string, number> = {};
      if (!error && Array.isArray(data))
        for (const f of data as { equipo_id: string; ocupadas: number }[]) mapa[f.equipo_id] = Number(f.ocupadas);
      setEstado({ clave, mapa });
    });
    return () => {
      vivo = false;
    };
  }, [clave, entrega, recogida]);

  return estado.clave === clave ? estado.mapa : {};
}
