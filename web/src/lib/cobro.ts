// Cálculo del cobro de una reserva (igual al de la base de datos, 0003_reservas.sql).
// Aquí solo se usa para mostrarlo; el valor que vale es el que calcula Supabase.
import { costoTransporte, distanciaKm, type Punto, type Transporte } from "./geo";

export const SERVICIO = 0.07; // lo paga el cliente
export const COMISION = 0.1; // se descuenta a la compañía

export type CompaniaCobro = Transporte &
  Punto & { deposito_pct: number; tecnico_tarifa_dia: number | null };

export function calcularCobro(
  c: CompaniaCobro,
  items: { precio_dia: number; cantidad: number }[],
  dias: number,
  lugar: Punto,
  modalidad: "entrega" | "retiro",
  tecnico: boolean,
) {
  const alquiler = items.reduce((a, i) => a + i.precio_dia * i.cantidad * dias, 0);
  const km = distanciaKm(c, lugar);
  const costoEntrega = costoTransporte(c, km);
  const transporte = modalidad === "entrega" ? costoEntrega ?? 0 : 0;
  const tecnicoValor = tecnico && c.tecnico_tarifa_dia ? c.tecnico_tarifa_dia * dias : 0;
  const base = alquiler + transporte + tecnicoValor;
  const servicio = Math.round(base * SERVICIO);
  const deposito = Math.round((alquiler * c.deposito_pct) / 100);
  return {
    alquiler,
    transporte,
    tecnico: tecnicoValor,
    base,
    servicio,
    deposito,
    total: base + servicio + deposito,
    km,
    puedeEntregar: costoEntrega !== null,
  };
}

// Nombres de los estados en la BETA: la compañía marca cada solicitud como rentada o no concretada.
export const ESTADOS_RESERVA: Record<string, { texto: string; tono: "" | "ok" | "warn" | "accent" }> = {
  pendiente: { texto: "Por confirmar", tono: "warn" },
  aceptada: { texto: "En negociación", tono: "accent" }, // SQL 0015 (la app ya usa los 4 pasos)
  confirmada: { texto: "Rentada", tono: "accent" },
  rechazada: { texto: "Rechazada", tono: "" },
  no_concretada: { texto: "No se concretó", tono: "" },
  cancelada: { texto: "Cancelada", tono: "" },
  en_curso: { texto: "Equipo en el show", tono: "ok" },
  completada: { texto: "Completada", tono: "" },
};
