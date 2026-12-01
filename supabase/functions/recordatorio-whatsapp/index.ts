// ENRENTA · Bot de recordatorios por WhatsApp (función del servidor de Supabase, Deno).
//
// Hace dos cosas:
// 1. Recordar (la llama Supabase Cron dos veces al día, con ?tarea=recordar): busca las
//    negociaciones sin definir y las rentas cuyo equipo ya debía volver (SQL 0015,
//    recordatorios_pendientes) y le manda a cada compañía una plantilla de WhatsApp con dos
//    botones: «Renta confirmada / No se concretó» o «Volvió sin novedades / Aún no».
// 2. Atender las respuestas (la llama WhatsApp, webhook): cuando la compañía toca un botón,
//    actualiza la solicitud (bot_responder revisa que el número sea el de esa compañía) y le
//    contesta con lo que quedó hecho.
//
// Cómo activarlo: supabase/functions/recordatorio-whatsapp/LEEME.md

import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k: string, porDefecto = "") => Deno.env.get(k) ?? porDefecto;

const WA_TOKEN = env("WHATSAPP_TOKEN"); // token de acceso permanente de la app de Meta
const WA_TELEFONO = env("WHATSAPP_PHONE_ID"); // id del número de WhatsApp Business que envía
const WA_SECRETO_APP = env("WHATSAPP_APP_SECRET"); // para revisar que el webhook venga de Meta
const WA_VERIFICAR = env("WHATSAPP_VERIFY_TOKEN"); // palabra que se escribe al registrar el webhook
const SECRETO_CRON = env("RECORDATORIO_SECRETO"); // la misma del trabajo de Supabase Cron
const IDIOMA = env("WHATSAPP_IDIOMA", "es");
const PLANTILLA_NEGOCIACION = env("WHATSAPP_PLANTILLA_NEGOCIACION", "enrenta_negociacion");
const PLANTILLA_DEVOLUCION = env("WHATSAPP_PLANTILLA_DEVOLUCION", "enrenta_devolucion");
const API = "https://graph.facebook.com/v21.0";

// Con la clave secreta del proyecto (solo existe en el servidor): puede llamar a las funciones
// del bot, que nadie más puede usar.
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

type Pendiente = { id: string; codigo: string; tipo: "negociacion" | "devolucion"; compania: string; whatsapp: string; cliente: string; equipos: string | null };

const respuesta = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // Meta revisa el webhook una vez al registrarlo.
  if (req.method === "GET") {
    const ok = url.searchParams.get("hub.mode") === "subscribe" && WA_VERIFICAR !== "" && url.searchParams.get("hub.verify_token") === WA_VERIFICAR;
    return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("Prohibido", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });

  const cuerpo = await req.text();

  // 1. Supabase Cron: mandar los recordatorios.
  if (url.searchParams.get("tarea") === "recordar") {
    if (!SECRETO_CRON || req.headers.get("x-enrenta-secreto") !== SECRETO_CRON) return new Response("Prohibido", { status: 403 });
    try {
      return respuesta(await enviarRecordatorios());
    } catch (e) {
      return respuesta({ error: String(e) }, 500);
    }
  }

  // 2. WhatsApp: la compañía respondió con un botón.
  if (!(await firmaValida(cuerpo, req.headers.get("x-hub-signature-256")))) return new Response("Firma inválida", { status: 401 });
  try {
    await atenderRespuestas(JSON.parse(cuerpo));
  } catch (e) {
    console.error("No se pudo atender la respuesta:", e);
  }
  // A WhatsApp siempre se le contesta 200 (si no, reintenta el mismo mensaje).
  return new Response("ok");
});

// ---------------------------------------------------------------- Recordar
async function enviarRecordatorios() {
  if (!WA_TOKEN || !WA_TELEFONO) throw new Error("Faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_ID en los secretos de la función.");
  const { data, error } = await db.rpc("recordatorios_pendientes");
  if (error) throw new Error(error.message);
  const enviados: string[] = [];
  const fallas: { codigo: string; error: string }[] = [];
  for (const p of (data ?? []) as Pendiente[]) {
    const e = await enviarPlantilla(p);
    if (e) fallas.push({ codigo: p.codigo, error: e });
    else enviados.push(p.id);
  }
  if (enviados.length) {
    const { error: e } = await db.rpc("marcar_recordados", { p_ids: enviados });
    if (e) throw new Error(e.message);
  }
  return { enviados: enviados.length, fallas };
}

// Los textos de las plantillas no pueden tener saltos de línea ni ser muy largos.
const limpio = (t: string, max = 120) => {
  const s = t.replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

function enviarPlantilla(p: Pendiente) {
  const negociacion = p.tipo === "negociacion";
  const botones = negociacion ? [`rentada:${p.id}`, `no:${p.id}`] : [`devuelta:${p.id}`, `aun_no:${p.id}`];
  return enviar({
    messaging_product: "whatsapp",
    to: p.whatsapp,
    type: "template",
    template: {
      name: negociacion ? PLANTILLA_NEGOCIACION : PLANTILLA_DEVOLUCION,
      language: { code: IDIOMA },
      components: [
        {
          type: "body",
          parameters: [limpio(p.compania, 60), p.codigo, limpio(p.cliente, 60), limpio(p.equipos ?? "tu equipo")].map((text) => ({ type: "text", text })),
        },
        ...botones.map((payload, i) => ({ type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload }] })),
      ],
    },
  });
}

// Devuelve "" si WhatsApp lo recibió, o el error.
async function enviar(mensaje: unknown) {
  const r = await fetch(`${API}/${WA_TELEFONO}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${WA_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(mensaje),
  });
  if (r.ok) return "";
  const t = await r.text();
  return `WhatsApp respondió ${r.status}: ${t.slice(0, 300)}`;
}

// ---------------------------------------------------------------- Respuestas
type MensajeWA = {
  from: string;
  type: string;
  button?: { payload?: string; text?: string };
  interactive?: { button_reply?: { id?: string } };
};

async function atenderRespuestas(cuerpo: { entry?: { changes?: { value?: { messages?: MensajeWA[] } }[] }[] }) {
  const mensajes = (cuerpo.entry ?? []).flatMap((e) => (e.changes ?? []).flatMap((c) => c.value?.messages ?? []));
  for (const m of mensajes) {
    const dato = m.type === "button" ? m.button?.payload : m.type === "interactive" ? m.interactive?.button_reply?.id : undefined;
    const [accion, id] = (dato ?? "").split(":");
    if (!accion || !id) continue; // un mensaje de texto normal: el bot no contesta
    const { data, error } = await db.rpc("bot_responder", { p_id: id, p_whatsapp: m.from, p_accion: accion });
    const texto = error
      ? `No pudimos actualizar la solicitud: ${error.message} Puedes hacerlo en la app de ENRENTA → Panel.`
      : String(data ?? "Listo.");
    await enviar({ messaging_product: "whatsapp", to: m.from, type: "text", text: { body: texto } });
  }
}

// Revisa que el aviso venga de Meta: la firma es un HMAC-SHA256 del cuerpo con el secreto de la app.
async function firmaValida(cuerpo: string, firma: string | null) {
  if (!WA_SECRETO_APP || !firma?.startsWith("sha256=")) return false;
  const llave = await crypto.subtle.importKey("raw", new TextEncoder().encode(WA_SECRETO_APP), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", llave, new TextEncoder().encode(cuerpo)));
  const esperada = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const recibida = firma.slice(7);
  if (recibida.length !== esperada.length) return false;
  let diferencia = 0;
  for (let i = 0; i < esperada.length; i++) diferencia |= esperada.charCodeAt(i) ^ recibida.charCodeAt(i);
  return diferencia === 0;
}
