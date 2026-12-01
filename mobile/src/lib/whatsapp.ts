import { Linking } from "react-native";
import { fechaCO, pesos, plural } from "./formato";
import { referencia, type ReservaFila } from "./reservas";

// BETA: el cliente y la compañía se hablan por WhatsApp (igual que web/src/lib/whatsapp.ts).
// En la app, la compañía le escribe primero al cliente cuando acepta su solicitud (mensajeAceptada).

// "300 123 4567" → "573001234567" (Colombia); otros países se escriben con su indicativo.
export function normalizarWhatsApp(v: string) {
  const d = v.replace(/\D/g, "");
  return d.length === 10 && d.startsWith("3") ? `57${d}` : d;
}

export const whatsappValido = (numero: string) => /^[0-9]{10,15}$/.test(numero);

// "573001234567" → "+57 300 123 4567"
export function mostrarWhatsApp(numero: string) {
  const m = numero.match(/^57(\d{3})(\d{3})(\d{4})$/);
  return m ? `+57 ${m[1]} ${m[2]} ${m[3]}` : `+${numero}`;
}

export const enlaceWhatsApp = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

// Abre WhatsApp (la app si está instalada; si no, la página de WhatsApp).
export const abrirWhatsApp = (numero: string, texto: string) => Linking.openURL(enlaceWhatsApp(numero, texto));

export type DatosMensaje = {
  compania: string;
  codigo: string;
  entrega: string; // ISO
  recogida: string; // ISO
  lugar: string;
  modalidad: "entrega" | "retiro";
  tecnico: string | null; // nombre del técnico, si lo pide
  items: { nombre: string; cantidad: number }[];
  referencia: number; // alquiler + transporte + técnico
  nota: string;
};

// El mensaje que le llega a la compañía.
export function mensajeSolicitud(d: DatosMensaje) {
  const logistica =
    d.modalidad === "entrega"
      ? `con entrega y recogida en ${d.lugar}`
      : `para el show en ${d.lugar}; lo recojo y lo devuelvo en su bodega`;
  return [
    `Hola ${d.compania}, vi su equipo en ENRENTA (solicitud ${d.codigo}).`,
    `Lo necesito desde el ${fechaCO(d.entrega)} hasta el ${fechaCO(d.recogida)}, ${logistica}${d.tecnico ? `, con ${d.tecnico}` : ""}:`,
    ...d.items.map((i) => `• ${i.cantidad}× ${i.nombre}`),
    `Precio de referencia en ENRENTA: ${pesos(d.referencia)}.`,
    ...(d.nota.trim() ? [`Nota: ${d.nota.trim()}`] : []),
    "¿Está disponible?",
  ].join("\n");
}

// El mensaje con el que la compañía abre la conversación cuando acepta una solicitud:
// el saludo y todo el resumen del rider que armó el cliente.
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
    `📅 Desde el ${fechaCO(r.entrega)} hasta el ${fechaCO(r.recogida)} (${plural(r.dias, "día", "días")})`,
    `📍 ${logistica}`,
    ...(r.con_tecnico ? ["🎧 Con técnico"] : []),
    `💲 Precio de referencia en ENRENTA: ${pesos(referencia(r))}`,
    ...(r.nota?.trim() ? [`📝 Tu nota: ${r.nota.trim()}`] : []),
    "",
    "¿Cuadramos los detalles para confirmar la renta?",
  ].join("\n");
}
