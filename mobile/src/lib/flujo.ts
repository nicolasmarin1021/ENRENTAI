import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { FALTA_SQL_CLIENTE, FALTA_SQL_FLUJO, type ReservaFila } from "./reservas";
import { mensajeError, supabase } from "./supabase";
import { abrirWhatsApp, mensajeAceptada } from "./whatsapp";

// Lo que la compañía hace en cada paso de una renta (SQL 0015). Lo usan el Panel y el detalle
// de la solicitud. Cada acción devuelve el error para mostrarlo ("" si salió bien).

const error = (e: { code?: string; message?: string } | null, porDefecto: string) =>
  !e ? "" : e.code === "PGRST202" ? FALTA_SQL_FLUJO : mensajeError(e, porDefecto);

const exito = () => {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

// Abre WhatsApp con el resumen del rider para el cliente. Si el cliente no registró su
// celular, devuelve un aviso para escribirle por el chat de ENRENTA.
async function escribir(r: ReservaFila, numero: string | null) {
  if (!numero)
    return "Este cliente todavía no ha registrado su WhatsApp. La app ya le pidió que lo agregue; mientras tanto, escríbele por el chat de ENRENTA (Mensajes).";
  try {
    await abrirWhatsApp(numero, mensajeAceptada(r));
    return "";
  } catch {
    return "No pudimos abrir WhatsApp en este celular.";
  }
}

// Paso 1 → 2: aceptar la solicitud y escribirle al cliente por WhatsApp con su rider.
export async function aceptarSolicitud(r: ReservaFila): Promise<{ error: string; aviso: string }> {
  const { data, error: e } = await supabase.rpc("responder_solicitud", { p_id: r.id, p_aceptar: true, p_motivo: null });
  if (e) return { error: error(e, "No pudimos aceptar la solicitud. Intenta de nuevo."), aviso: "" };
  exito();
  const numero = (data as { whatsapp: string | null } | null)?.whatsapp ?? null;
  return { error: "", aviso: await escribir(r, numero) };
}

// Paso 1: rechazar (no sigue).
export async function rechazarSolicitud(r: ReservaFila, motivo: string) {
  const { error: e } = await supabase.rpc("responder_solicitud", { p_id: r.id, p_aceptar: false, p_motivo: motivo.trim() || null });
  return error(e, "No pudimos guardar. Intenta de nuevo.");
}

// Paso 2: volver a escribirle al cliente (otra vez con el resumen).
export async function escribirAlCliente(r: ReservaFila) {
  const { data, error: e } = await supabase.rpc("whatsapp_cliente", { p_id: r.id });
  if (e) return error(e, "No pudimos abrir WhatsApp. Intenta de nuevo.");
  return escribir(r, (data as string | null) ?? null);
}

// Paso 2 → 3: «Renta confirmada» (aparta el equipo) o «No se concretó».
export async function cerrarNegociacion(r: ReservaFila, rentada: boolean, motivo = "") {
  const { error: e } = await supabase.rpc("cerrar_negociacion", { p_id: r.id, p_rentada: rentada, p_motivo: rentada ? null : motivo.trim() || null });
  if (!e && rentada) exito();
  return error(e, "No pudimos guardar. Intenta de nuevo.");
}

// Paso 3 → 4: el equipo volvió y queda libre en el inventario.
export async function marcarDevuelta(r: ReservaFila) {
  const { error: e } = await supabase.rpc("marcar_devuelta", { p_id: r.id });
  if (!e) exito();
  return error(e, "No pudimos guardar. Intenta de nuevo.");
}

// El cliente cuenta si la renta se concretó (paso 2). «Sí» queda anotado para la compañía;
// «No» cierra la negociación.
export async function clienteConfirmar(r: ReservaFila, si: boolean) {
  const { error: e } = await supabase.rpc("cliente_confirmar", { p_id: r.id, p_si: si });
  if (!e && si) exito();
  return !e ? "" : e.code === "PGRST202" ? FALTA_SQL_CLIENTE : mensajeError(e, "No pudimos guardar tu respuesta. Intenta de nuevo.");
}
