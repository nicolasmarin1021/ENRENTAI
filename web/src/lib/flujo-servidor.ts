// Lectura de solicitudes con los datos de los 4 pasos (solo en el servidor).
import { SELECT_RESERVA, type ReservaFila } from "@/components/tarjeta-reserva";
import { FALTA_SQL_CLIENTE, FALTA_SQL_FLUJO } from "./flujo";
import type { createClient } from "./supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

// Del más nuevo al más viejo: si falta un SQL (faltan sus columnas), se prueba con el anterior.
const SELECTS = [
  { select: `${SELECT_RESERVA}, aceptada_en, cerrada_en, devuelta_en, cliente_confirma`, falta: "" },
  { select: `${SELECT_RESERVA}, aceptada_en, cerrada_en, devuelta_en`, falta: FALTA_SQL_CLIENTE },
  { select: SELECT_RESERVA, falta: FALTA_SQL_FLUJO },
];

// Las solicitudes de un cliente o de una compañía. faltaSql: el aviso si falta un SQL ("" si no).
export async function leerReservas(supabase: Cliente, campo: "cliente" | "compania_id", valor: string) {
  for (const [i, s] of SELECTS.entries()) {
    const r = await supabase.from("reservas").select(s.select).eq(campo, valor).order("entrega");
    if (r.error?.code !== "42703" || i === SELECTS.length - 1)
      return { data: (r.data ?? []) as unknown as ReservaFila[], error: r.error, faltaSql: r.error ? "" : s.falta };
  }
  return { data: [] as ReservaFila[], error: null, faltaSql: "" };
}

export type CalificacionCliente = {
  reserva_id: string;
  estrellas: number;
  comentario: string | null;
  problema: string | null;
  respuesta: string | null;
};

// Las calificaciones que la compañía ya les dejó a sus clientes (null si falta el SQL 0011).
export async function calificacionesDeCompania(supabase: Cliente, cid: string): Promise<Map<string, CalificacionCliente> | null> {
  const { data, error } = await supabase
    .from("calificaciones_cliente")
    .select("reserva_id, estrellas, comentario, problema, respuesta")
    .eq("compania_id", cid);
  if (error) return null;
  return new Map(((data ?? []) as CalificacionCliente[]).map((c) => [c.reserva_id, c]));
}
