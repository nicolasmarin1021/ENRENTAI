// ENRENTA · Correos de seguimiento de cada renta (función del servidor de Supabase, Deno).
//
// Como el seguimiento de un pedido: cada vez que una solicitud avanza (nueva, aceptada, renta
// confirmada, próxima a recoger, equipo devuelto, o se cierra) le llega un correo al cliente y a la
// compañía con el paso en el que va, las fotos y fichas de los equipos y el total de referencia.
//
// Cómo funciona: el SQL 0017 anota cada aviso en la cola `avisos_correo`; Supabase Cron llama a esta
// función cada minuto (solo si hay algo por enviar) y ella los envía con Resend.
// Cómo activarlo: supabase/functions/avisos-correo/LEEME.md
//
// Es un solo archivo, sin librerías, para pegarlo tal cual en Supabase → Edge Functions.

declare const Deno: { env: { get(k: string): string | undefined }; serve(f: (req: Request) => Response | Promise<Response>): void } | undefined;

const env = (k: string, porDefecto = "") => (typeof Deno !== "undefined" ? Deno.env.get(k) : undefined) ?? porDefecto;

const SUPABASE_URL = env("SUPABASE_URL");
const CLAVE = env("SUPABASE_SERVICE_ROLE_KEY"); // la clave secreta del proyecto (solo existe en el servidor)
const RESEND = env("RESEND_API_KEY");
const REMITENTE = env("CORREO_REMITENTE"); // p. ej. «ENRENTA <avisos@tudominio.com>» (dominio verificado en Resend)
const RESPONDER_A = env("CORREO_RESPONDER_A"); // opcional: a dónde llegan las respuestas
const SECRETO = env("AVISOS_SECRETO"); // la misma palabra del trabajo de Supabase Cron
const SITIO = env("SITIO_URL").replace(/\/+$/, ""); // opcional: la dirección de la web (para los botones)
const LOGO = env("LOGO_URL"); // opcional: una imagen del logo; si no, el logo va en letras

// ---------------------------------------------------------------- Tipos
export type Evento = "solicitud" | "aceptada" | "confirmada" | "por_recoger" | "devuelta" | "rechazada" | "no_concretada" | "cancelada";
export type Para = "cliente" | "compania";
type Aviso = { id: number; reserva_id: string; evento: Evento; para: Para; intentos: number };
export type Item = {
  nombre: string;
  cantidad: number;
  precio_dia: number;
  categoria: string | null;
  categoria_id: string | null;
  incluye: string | null;
  estado: string | null;
  dimensiones: string | null;
  peso_kg: number | null;
  banda_nombre: string | null;
  banda_min_mhz: number | null;
  banda_max_mhz: number | null;
  foto: string | null;
};
export type Datos = {
  reserva: {
    id: string;
    codigo: string;
    estado: string;
    entrega: string;
    recogida: string;
    dias: number;
    modalidad: "entrega" | "retiro";
    lugar_nombre: string;
    lugar_direccion: string | null;
    con_tecnico: boolean;
    alquiler: number;
    transporte: number;
    tecnico: number;
    nota: string | null;
    motivo_rechazo: string | null;
  };
  compania: { nombre: string; ciudad: string | null; zona: string | null; direccion_bodega: string | null; horario_bodega: string | null; correo: string | null; whatsapp: string | null };
  cliente: { nombre: string; correo: string | null; whatsapp: string | null };
  items: Item[];
};

// ---------------------------------------------------------------- Servidor
if (typeof Deno !== "undefined") {
  Deno.serve(async (req) => {
    if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
    if (!SECRETO || req.headers.get("x-enrenta-secreto") !== SECRETO) return new Response("Prohibido", { status: 403 });
    try {
      return respuesta(await enviarPendientes());
    } catch (e) {
      console.error("avisos-correo:", e);
      return respuesta({ error: String(e) }, 500);
    }
  });
}

const respuesta = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function rpc<T>(nombre: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nombre}`, {
    method: "POST",
    // Con las claves nuevas de Supabase (sb_secret_…) basta apikey; con la clásica (JWT) va también Authorization.
    headers: { apikey: CLAVE, ...(CLAVE.startsWith("sb_") ? {} : { Authorization: `Bearer ${CLAVE}` }), "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${nombre} respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const t = await r.text();
  return (t ? JSON.parse(t) : null) as T;
}

async function enviarPendientes() {
  if (!SUPABASE_URL || !CLAVE) throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY (Supabase los pone solos).");
  if (!RESEND || !REMITENTE) throw new Error("Faltan RESEND_API_KEY o CORREO_REMITENTE en los secretos de la función.");
  const avisos = (await rpc<Aviso[]>("avisos_correo_tomar", { p_limite: 20 })) ?? [];
  const datos = new Map<string, Datos | null>();
  let enviados = 0;
  const fallas: { id: number; error: string }[] = [];

  for (const a of avisos) {
    if (!datos.has(a.reserva_id)) datos.set(a.reserva_id, await rpc<Datos | null>("aviso_correo_datos", { p_reserva: a.reserva_id }));
    const d = datos.get(a.reserva_id);
    if (!d) {
      await rpc("avisos_correo_listo", { p_id: a.id, p_error: "La solicitud ya no existe", p_reintentar: false });
      continue;
    }
    const destino = (a.para === "cliente" ? d.cliente.correo : d.compania.correo)?.trim();
    if (!destino) {
      await rpc("avisos_correo_listo", { p_id: a.id, p_error: "Sin correo", p_reintentar: false });
      continue;
    }
    const c = armarCorreo(a.evento, a.para, d, Date.now());
    const error = await enviarCorreo(destino, c, `enrenta-aviso-${a.id}`);
    await rpc("avisos_correo_listo", { p_id: a.id, p_error: error || null, p_reintentar: true });
    if (error) fallas.push({ id: a.id, error });
    else enviados++;
    await esperar(550); // Resend recibe unas 2 por segundo
  }
  return { revisados: avisos.length, enviados, fallas };
}

// Devuelve "" si Resend lo recibió, o el error.
async function enviarCorreo(para: string, c: Correo, clave: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json", "Idempotency-Key": clave },
    body: JSON.stringify({
      from: REMITENTE,
      to: [para],
      subject: c.asunto,
      html: c.html,
      text: c.texto,
      ...(RESPONDER_A ? { reply_to: RESPONDER_A } : {}),
    }),
  });
  if (r.ok) return "";
  return `Resend respondió ${r.status}: ${(await r.text()).slice(0, 300)}`;
}

// ---------------------------------------------------------------- Formatos (hora de Colombia, UTC−5)
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const CO = 5 * 3600000;
function partes(iso: string) {
  const d = new Date(Date.parse(iso) - CO);
  return { mes: d.getUTCMonth(), dia: d.getUTCDate(), sem: d.getUTCDay(), h: d.getUTCHours(), m: d.getUTCMinutes() };
}
const hora = (iso: string) => {
  const p = partes(iso);
  return `${p.h % 12 || 12}:${String(p.m).padStart(2, "0")} ${p.h < 12 ? "a. m." : "p. m."}`;
};
const dia = (iso: string) => {
  const p = partes(iso);
  return `${DIAS[p.sem]} ${p.dia} ${MESES[p.mes]}`;
};
const cuando = (iso: string) => `${dia(iso)}, ${hora(iso)}`; // «sáb 22 nov, 2:00 p. m.»
function diaRelativo(iso: string, ahora: number) {
  const n = (t: number) => Math.floor((t - CO) / 86400000);
  const d = n(Date.parse(iso)) - n(ahora);
  return d === 0 ? "hoy" : d === 1 ? "mañana" : `el ${dia(iso)}`;
}
// «mañana a las 2:00 p. m.», «hoy a la 1:30 p. m.»
const relativo = (iso: string, ahora: number) => `${diaRelativo(iso, ahora)} a ${partes(iso).h % 12 === 1 ? "la" : "las"} ${hora(iso)}`;
const pesos = (n: number) => `$${String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const numero = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
function whatsapp(n: string | null) {
  const d = (n ?? "").replace(/\D/g, "");
  if (!d) return "";
  const m = d.match(/^57(\d{3})(\d{3})(\d{4})$/);
  return m ? `+57 ${m[1]} ${m[2]} ${m[3]}` : `+${d}`;
}
const esc = (t: unknown) =>
  String(t ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const urlFoto = (ruta: string) =>
  /^https?:\/\//.test(ruta) ? ruta : `${SUPABASE_URL}/storage/v1/object/public/equipos/${ruta.split("/").map(encodeURIComponent).join("/")}`;

// ---------------------------------------------------------------- Qué dice cada correo
const PASOS = ["Solicitud", "Negociación", "Rentado", "Devuelto"];
const PASO_DE: Partial<Record<Evento, number>> = { solicitud: 0, aceptada: 1, confirmada: 2, por_recoger: 2, devuelta: 3 };

type Contenido = {
  asunto: string;
  previa: string; // el texto corto que se ve en la bandeja de entrada
  emoji: string;
  chip: string;
  titulo: string;
  texto: string[];
  aviso?: { tono: "acento" | "aviso" | "mal" | "ok"; texto: string };
  boton?: { texto: string; ruta: string };
};

function contenido(evento: Evento, para: Para, d: Datos, ahora: number): Contenido {
  const r = d.reserva;
  const cia = d.compania.nombre || "la compañía";
  const cli = d.cliente.nombre?.trim() || "el cliente";
  const nombre = cli.split(/\s+/)[0];
  const lugar = r.lugar_nombre;
  const bodega = d.compania.direccion_bodega ? ` (${d.compania.direccion_bodega})` : "";
  const retiro = r.modalidad === "retiro";
  const paso = PASO_DE[evento];
  const chipPaso = paso === undefined ? "Solicitud cerrada" : `Paso ${paso + 1} de 4 · ${PASOS[paso]}`;
  const motivo = r.motivo_rechazo?.trim() ? { tono: "aviso" as const, texto: `Motivo: «${r.motivo_rechazo.trim()}»` } : undefined;
  const panel = (p: number) => ({ texto: "Ir a mi Panel", ruta: `/tengo/panel?paso=${p}` });
  const misSolicitudes = { texto: "Ver mi solicitud", ruta: "/necesito/reservas" };
  const buscar = { texto: "Buscar otra compañía", ruta: "/explorar" };

  if (para === "cliente") {
    const sinWa = !d.cliente.whatsapp;
    switch (evento) {
      case "solicitud":
        return {
          asunto: `📩 Recibimos tu solicitud ${r.codigo} · ${cia}`,
          previa: `${cia} está revisando tu solicitud. Si la acepta, te escribe por WhatsApp.`,
          emoji: "📩",
          chip: chipPaso,
          titulo: `¡Listo, ${nombre}! Tu solicitud va en camino`,
          texto: [`${cia} la está revisando. Si la acepta, te escribe por WhatsApp para cuadrar los detalles.`, "Todavía no se aparta el equipo: queda apartado cuando la compañía confirme la renta."],
          aviso: sinWa ? { tono: "aviso", texto: "Agrega tu WhatsApp en ENRENTA (Mis solicitudes o tu perfil): es por donde te escribe la compañía." } : undefined,
          boton: misSolicitudes,
        };
      case "aceptada":
        return {
          asunto: `🎉 ${cia} aceptó tu solicitud ${r.codigo}`,
          previa: `Te va a escribir por WhatsApp para cuadrar los detalles.`,
          emoji: "🤝",
          chip: chipPaso,
          titulo: `¡${cia} aceptó tu solicitud!`,
          texto: [
            `Te va a escribir por WhatsApp${sinWa ? "" : ` al ${whatsapp(d.cliente.whatsapp)}`} para cuadrar los detalles y el valor final.`,
            "Cuando se pongan de acuerdo, cuéntanos en Mis solicitudes si la renta se concretó. El equipo queda apartado cuando la compañía la confirme.",
          ],
          aviso: sinWa ? { tono: "aviso", texto: "No tienes tu WhatsApp en ENRENTA. Agrégalo en Mis solicitudes para que la compañía te pueda escribir." } : undefined,
          boton: misSolicitudes,
        };
      case "confirmada":
        return {
          asunto: `✅ Renta confirmada ${r.codigo}: tu equipo está apartado`,
          previa: retiro ? `Lo retiras ${relativo(r.entrega, ahora)}.` : `${cia} lo lleva ${relativo(r.entrega, ahora)}.`,
          emoji: "✅",
          chip: chipPaso,
          titulo: "¡Renta confirmada! El equipo está apartado para ti",
          texto: [
            retiro
              ? `Lo retiras en la bodega de ${cia}${bodega} ${relativo(r.entrega, ahora)} y lo devuelves ${relativo(r.recogida, ahora)}.`
              : `${cia} lleva el equipo a ${lugar} ${relativo(r.entrega, ahora)} y lo recoge ${relativo(r.recogida, ahora)}.`,
            "¡Que sea un gran show!",
          ],
          boton: misSolicitudes,
        };
      case "por_recoger":
        return {
          asunto: `⏰ Tu renta ${r.codigo} termina ${diaRelativo(r.recogida, ahora)}`,
          previa: retiro ? `Devuelve el equipo ${relativo(r.recogida, ahora)}.` : `${cia} recoge el equipo ${relativo(r.recogida, ahora)}.`,
          emoji: "⏰",
          chip: chipPaso,
          titulo: retiro ? `${mayuscula(diaRelativo(r.recogida, ahora))} devuelves el equipo` : `${mayuscula(diaRelativo(r.recogida, ahora))} se recoge el equipo`,
          texto: [
            retiro
              ? `Llévalo a la bodega de ${cia}${bodega} ${relativo(r.recogida, ahora)}.`
              : `${cia} pasa por el equipo a ${lugar} ${relativo(r.recogida, ahora)}.`,
            "Tenlo listo, completo y con todos sus accesorios para entregarlo sin afanes.",
          ],
          boton: misSolicitudes,
        };
      case "devuelta":
        return {
          asunto: `🙌 El equipo volvió · ¿cómo te fue con ${cia}?`,
          previa: "Tu calificación ayuda a otros clientes a elegir bien.",
          emoji: "🙌",
          chip: "Renta terminada",
          titulo: "¡Gracias por rentar con ENRENTA!",
          texto: [`El equipo de tu renta ${r.codigo} volvió a la bodega de ${cia}.`, "¿Cómo te fue? Califica a la compañía: tu opinión ayuda a otros a elegir bien."],
          boton: { texto: `Calificar a ${cia}`, ruta: "/necesito/reservas" },
        };
      case "rechazada":
        return {
          asunto: `${cia} no puede atender tu solicitud ${r.codigo}`,
          previa: "Hay más compañías con equipo libre para tu show.",
          emoji: "🔎",
          chip: chipPaso,
          titulo: `Esta vez ${cia} no puede atenderte`,
          texto: ["No te preocupes: hay más compañías con equipo libre para tu show. Arma de nuevo tu pedido y pide cotización a otra."],
          aviso: motivo,
          boton: buscar,
        };
      default: // no_concretada (la marcó la compañía)
        return {
          asunto: `La renta ${r.codigo} con ${cia} no se concretó`,
          previa: "El equipo no quedó apartado.",
          emoji: "📁",
          chip: chipPaso,
          titulo: `La renta con ${cia} no se concretó`,
          texto: [`${cia} marcó que esta vez no se cerró el negocio, así que el equipo no quedó apartado.`, "Si todavía lo necesitas, busca otra compañía con equipo libre."],
          aviso: motivo,
          boton: buscar,
        };
    }
  }

  // La compañía
  const waCli = whatsapp(d.cliente.whatsapp);
  switch (evento) {
    case "solicitud":
      return {
        asunto: `📩 Nueva solicitud ${r.codigo} · ${cli}`,
        previa: `${cli} quiere rentar tu equipo para ${dia(r.entrega)}.`,
        emoji: "📩",
        chip: chipPaso,
        titulo: "¡Tienes una nueva solicitud!",
        texto: [
          `${cli} quiere rentar tu equipo para un show en ${lugar}.`,
          "Acéptala o recházala en tu Panel. Al aceptarla le escribes por WhatsApp con su rider. Todavía no se aparta el equipo.",
        ],
        boton: { texto: "Responder la solicitud", ruta: "/tengo/panel?paso=0" },
      };
    case "aceptada":
      return {
        asunto: `🤝 Negociación abierta ${r.codigo} · ${cli}`,
        previa: "Cuadra los detalles por WhatsApp y marca si la renta se concretó.",
        emoji: "🤝",
        chip: chipPaso,
        titulo: `Aceptaste la solicitud de ${cli}`,
        texto: [
          `Cuadra los detalles por WhatsApp${waCli ? ` (${waCli})` : ""}.`,
          "Cuando se pongan de acuerdo, marca «Renta confirmada» en tu Panel para apartar el equipo, o «No se concretó».",
        ],
        boton: panel(1),
      };
    case "confirmada":
      return {
        asunto: `✅ Renta confirmada ${r.codigo}: el equipo quedó apartado`,
        previa: retiro ? `${cli} lo retira ${relativo(r.entrega, ahora)}.` : `Lo llevas ${relativo(r.entrega, ahora)}.`,
        emoji: "✅",
        chip: chipPaso,
        titulo: `¡Renta confirmada con ${cli}!`,
        texto: [
          "El equipo quedó apartado en tu inventario para esas fechas.",
          retiro
            ? `${cli} lo retira en tu bodega ${relativo(r.entrega, ahora)} y lo devuelve ${relativo(r.recogida, ahora)}.`
            : `Lo llevas a ${lugar} ${relativo(r.entrega, ahora)} y lo recoges ${relativo(r.recogida, ahora)}.`,
        ],
        boton: panel(2),
      };
    case "por_recoger":
      return {
        asunto: `⏰ El equipo de ${r.codigo} vuelve ${diaRelativo(r.recogida, ahora)}`,
        previa: retiro ? `${cli} lo devuelve ${relativo(r.recogida, ahora)}.` : `Lo recoges ${relativo(r.recogida, ahora)}.`,
        emoji: "⏰",
        chip: chipPaso,
        titulo: retiro ? `${mayuscula(diaRelativo(r.recogida, ahora))} vuelve tu equipo` : `${mayuscula(diaRelativo(r.recogida, ahora))} recoges el equipo`,
        texto: [
          retiro ? `${cli} lo devuelve en tu bodega ${relativo(r.recogida, ahora)}.` : `Pasa por el equipo a ${lugar} ${relativo(r.recogida, ahora)}.`,
          "Revisa que vuelva completo y márcalo como devuelto en tu Panel para que quede libre otra vez.",
        ],
        boton: panel(2),
      };
    case "devuelta":
      return {
        asunto: `📦 Equipo devuelto ${r.codigo} · califica a ${cli}`,
        previa: "Quedó libre en tu inventario para nuevas rentas.",
        emoji: "📦",
        chip: "Renta terminada",
        titulo: "El equipo volvió a tu bodega",
        texto: [
          "Quedó libre en tu inventario para nuevas rentas.",
          `Cuéntanos cómo te fue con ${cli} y si hubo alguna novedad: así cuidamos a toda la comunidad.`,
        ],
        boton: { texto: "Calificar al cliente", ruta: "/tengo/panel?paso=3" },
      };
    case "cancelada":
      return {
        asunto: `${cli} canceló la solicitud ${r.codigo}`,
        previa: "El equipo sigue libre en tu inventario.",
        emoji: "↩️",
        chip: chipPaso,
        titulo: `${cli} canceló su solicitud`,
        texto: ["El equipo sigue libre en tu inventario para esas fechas. No tienes que hacer nada."],
        boton: panel(0),
      };
    default: // no_concretada (lo dijo el cliente)
      return {
        asunto: `${cli} indicó que la renta ${r.codigo} no se concretó`,
        previa: "El equipo sigue libre en tu inventario.",
        emoji: "📁",
        chip: chipPaso,
        titulo: `La renta con ${cli} no se concretó`,
        texto: [`${cli} contó que esta vez no se cerró el negocio. El equipo sigue libre en tu inventario.`],
        aviso: motivo,
        boton: panel(1),
      };
  }
}

// ---------------------------------------------------------------- Diseño (el mismo de la web)
const F = "'Space Grotesk',Arial,Helvetica,sans-serif";
const C = {
  fondo: "#F7F8FC",
  superficie: "#FFFFFF",
  superficie2: "#F3F5FB",
  tinta: "#1E2230",
  suave: "#5A6072",
  linea: "#E9ECF4",
  acento: "#3B5BDB",
  acentoSuave: "#E8ECFD",
  lavanda: "#EEF1FE",
  coral: "#FF7A59",
  ok: "#2E9B6A",
  okSuave: "#E7F6EE",
  aviso: "#A8670A",
  avisoSuave: "#FFF4E0",
  mal: "#D0493B",
  malSuave: "#FDEEEC",
};
const TONOS = { acento: [C.acentoSuave, C.acento], aviso: [C.avisoSuave, C.aviso], mal: [C.malSuave, C.mal], ok: [C.okSuave, C.ok] } as const;
const ESTADOS: Record<string, { texto: string; tono: keyof typeof TONOS }> = {
  nuevo: { texto: "Nuevo", tono: "ok" },
  excelente: { texto: "Excelente estado", tono: "ok" },
  bueno: { texto: "Buen estado", tono: "acento" },
  con_detalles: { texto: "Con detalles", tono: "aviso" },
};
const EMOJI_CATEGORIA: Record<string, string> = { mic: "🎤", iem: "🎧", antena: "📡", coord: "📶", consola: "🎛️", pa: "🔊", monitor: "🔈", intercom: "🎙️" };

export type Correo = { asunto: string; html: string; texto: string };

export function armarCorreo(evento: Evento, para: Para, d: Datos, ahora: number): Correo {
  const c = contenido(evento, para, d, ahora);
  const r = d.reserva;
  const paso = PASO_DE[evento];
  const url = c.boton && SITIO ? `${SITIO}${c.boton.ruta}` : "";
  const donde = para === "cliente" ? "Mis solicitudes" : "tu Panel";

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(c.asunto)}</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>body{margin:0;padding:0}img{border:0;outline:none;text-decoration:none}a{color:${C.acento}}@media (max-width:540px){.px{padding-left:20px!important;padding-right:20px!important}.titulo{font-size:23px!important}.paso{font-size:10.5px!important;letter-spacing:-.1px}.oculto-movil{display:none!important}}</style>
</head>
<body style="margin:0;padding:0;background:${C.fondo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(c.previa)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.fondo}" style="background:${C.fondo};">
<tr><td align="center" style="padding:28px 12px 36px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td style="padding:0 6px 18px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle">${marca(22)}</td>
<td valign="middle" align="right"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${C.superficie};border:1px solid ${C.linea};font-family:${F};font-size:12.5px;font-weight:600;color:${C.suave};letter-spacing:.4px;">${esc(r.codigo)}</span></td>
</tr></table>
</td></tr>
<tr><td style="background:${C.superficie};border-radius:24px;border:1px solid #ECEFF6;box-shadow:0 12px 32px -14px rgba(16,24,40,.18);">
${hero(c, paso, evento === "devuelta")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="px" style="padding:26px 32px 32px;">
${url ? boton(c.boton!.texto, url) : `<p style="margin:0 0 4px;font-family:${F};font-size:14px;line-height:1.5;color:${C.suave};">Sigue tu renta en la app de ENRENTA → <b style="color:${C.tinta};">${donde}</b>.</p>`}
${seccion("Equipos", d.items.map((i, k) => filaEquipo(i, k === 0)).join(""))}
${seccion("Detalles de la renta", detalles(evento, para, d))}
${total(d)}
</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:26px 24px 0;font-family:${F};font-size:12.5px;line-height:1.6;color:${C.suave};">
${marca(15)}<br><br>
Equipos para shows en toda Colombia.<br>
${para === "cliente" ? "Te escribimos porque tienes una solicitud de renta en ENRENTA." : `Te escribimos porque ${esc(d.compania.nombre)} recibe solicitudes de renta en ENRENTA.`}<br>
ENRENTA BETA conecta clientes y compañías: el valor final y el pago se acuerdan directamente.
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;

  return { asunto: c.asunto, html: html.replace(/\n+/g, "\n"), texto: textoPlano(c, d, url, donde) };
}

function marca(tam: number) {
  if (LOGO) return `<img src="${esc(LOGO)}" alt="ENRENTA SHOW" width="${Math.round(tam * 6.4)}" style="display:inline-block;height:auto;border:0;">`;
  return (
    `<span style="font-family:${F};font-size:${tam}px;line-height:1;font-weight:700;letter-spacing:${(tam * 0.06).toFixed(1)}px;color:${C.tinta};white-space:nowrap;">EN<span style="color:${C.acento};">R</span>ENTA</span>` +
    `<span style="display:inline-block;margin-left:${Math.round(tam * 0.3)}px;padding:${Math.round(tam * 0.14)}px ${Math.round(tam * 0.3)}px;border-radius:${Math.round(tam * 0.28)}px;background:${C.tinta};color:#FFFFFF;font-family:${F};font-size:${Math.round(tam * 0.46)}px;line-height:1;font-weight:700;font-style:italic;letter-spacing:1px;vertical-align:${Math.round(tam * 0.16)}px;">SHOW</span>`
  );
}

function hero(c: Contenido, paso: number | undefined, terminado: boolean) {
  const aviso = c.aviso
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;"><tr><td style="padding:13px 16px;border-radius:16px;background:${TONOS[c.aviso.tono][0]};font-family:${F};font-size:14px;line-height:1.5;font-weight:500;color:${TONOS[c.aviso.tono][1]};">${esc(c.aviso.texto)}</td></tr></table>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="px" style="padding:32px 32px 28px;background:${C.lavanda};border-radius:23px 23px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="56" height="56" align="center" valign="middle" style="width:56px;height:56px;border-radius:28px;background:${C.superficie};font-size:28px;line-height:56px;box-shadow:0 6px 16px -8px rgba(59,91,219,.45);">${c.emoji}</td>
<td style="padding-left:14px;"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${C.superficie};font-family:${F};font-size:11.5px;line-height:1;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:${C.acento};">${esc(c.chip)}</span></td>
</tr></table>
<h1 class="titulo" style="margin:20px 0 10px;font-family:${F};font-size:27px;line-height:1.22;font-weight:600;letter-spacing:-.4px;color:${C.tinta};">${esc(c.titulo)}</h1>
${c.texto.map((t) => `<p style="margin:0 0 8px;font-family:${F};font-size:15.5px;line-height:1.55;color:${C.suave};">${esc(t)}</p>`).join("")}
${aviso}
${paso === undefined ? "" : `<div style="height:22px;line-height:22px;font-size:0;">&nbsp;</div>${seguimiento(paso, terminado)}`}
</td></tr></table>`;
}

// La barra de avance de los 4 pasos (como el seguimiento de un pedido).
function seguimiento(paso: number, terminado: boolean) {
  const celdas = PASOS.map((t, i) => {
    const hecho = i < paso || (terminado && i === paso);
    const actual = i === paso && !terminado;
    const barra = hecho || actual ? C.acento : "#D3DAF7";
    const tono = actual ? C.acento : hecho ? C.tinta : "#8A90A2";
    return `<td width="25%" valign="top" style="padding:0 3px;"><div style="height:6px;line-height:6px;font-size:0;border-radius:99px;background:${barra};">&nbsp;</div><div class="paso" style="padding-top:9px;font-family:${F};font-size:12px;line-height:1.3;font-weight:${actual ? 700 : 500};color:${tono};">${hecho ? "✓&nbsp;" : ""}${t}</div></td>`;
  }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 -3px;"><tr>${celdas}</tr></table>`;
}

function boton(texto: string, url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background:${C.acento};box-shadow:0 8px 18px -10px rgba(59,91,219,.8);"><a href="${esc(url)}" target="_blank" style="display:inline-block;padding:15px 28px;font-family:${F};font-size:15.5px;line-height:1;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;">${esc(texto)}&nbsp;&nbsp;→</a></td></tr></table>`;
}

function seccion(titulo: string, cuerpo: string) {
  return `<p style="margin:30px 0 4px;font-family:${F};font-size:11.5px;line-height:1;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.suave};">${esc(titulo)}</p>${cuerpo}`;
}

function chip(texto: string, fondo: string = C.superficie2, tinta: string = C.tinta) {
  return `<span style="display:inline-block;margin:6px 6px 0 0;padding:5px 10px;border-radius:999px;background:${fondo};font-family:${F};font-size:12px;line-height:1;font-weight:500;color:${tinta};white-space:nowrap;">${esc(texto)}</span>`;
}

// Un equipo con su foto y su ficha.
function filaEquipo(i: Item, primera: boolean) {
  const foto = i.foto
    ? `<img src="${esc(urlFoto(i.foto))}" width="88" alt="${esc(i.nombre)}" style="display:block;width:88px;height:auto;border-radius:16px;border:0;background:${C.superficie2};">`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="88" height="88" align="center" valign="middle" style="width:88px;height:88px;border-radius:16px;background:${C.acentoSuave};font-size:34px;line-height:88px;">${EMOJI_CATEGORIA[i.categoria_id ?? ""] ?? "🎚️"}</td></tr></table>`;
  const est = i.estado ? ESTADOS[i.estado] : undefined;
  const banda =
    i.banda_nombre || (i.banda_min_mhz && i.banda_max_mhz)
      ? `Banda ${[i.banda_nombre, i.banda_min_mhz && i.banda_max_mhz ? `${numero(i.banda_min_mhz)}–${numero(i.banda_max_mhz)} MHz` : ""].filter(Boolean).join(" · ")}`
      : "";
  const chips = [
    est ? chip(est.texto, TONOS[est.tono][0], TONOS[est.tono][1]) : "",
    i.dimensiones ? chip(`📐 ${i.dimensiones}`) : "",
    i.peso_kg ? chip(`⚖️ ${numero(Number(i.peso_kg))} kg`) : "",
    banda ? chip(`📶 ${banda}`) : "",
  ].join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${primera ? "" : `border-top:1px solid ${C.linea};`}"><tr>
<td width="88" valign="top" style="padding:16px 0;">${foto}</td>
<td valign="top" style="padding:14px 0 16px 16px;font-family:${F};">
<p style="margin:0;font-size:16px;line-height:1.35;font-weight:600;color:${C.tinta};"><span style="color:${C.acento};">${i.cantidad}×</span> ${esc(i.nombre)}</p>
${i.categoria ? `<p style="margin:3px 0 0;font-size:13px;line-height:1.4;color:${C.suave};">${esc(i.categoria)}</p>` : ""}
${chips ? `<div style="margin-top:2px;">${chips}</div>` : ""}
${i.incluye ? `<p style="margin:9px 0 0;font-size:13px;line-height:1.5;color:${C.suave};"><b style="color:${C.tinta};font-weight:600;">Incluye:</b> ${esc(i.incluye)}</p>` : ""}
<p style="margin:9px 0 0;font-size:13.5px;line-height:1.4;font-weight:600;color:${C.tinta};">${pesos(i.precio_dia)} <span style="font-weight:400;color:${C.suave};">por día${i.cantidad > 1 ? " cada uno" : ""}</span></p>
</td></tr></table>`;
}

function detalles(evento: Evento, para: Para, d: Datos) {
  const r = d.reserva;
  const filas: [string, string, string?][] = [];
  if (para === "compania") {
    filas.push(["Cliente", d.cliente.nombre || "Cliente"]);
    // El WhatsApp del cliente, desde que la compañía acepta (igual que en el Panel).
    if (!["solicitud", "cancelada"].includes(evento) && d.cliente.whatsapp) filas.push(["WhatsApp", whatsapp(d.cliente.whatsapp)]);
  } else {
    filas.push(["Compañía", d.compania.nombre, [d.compania.zona, d.compania.ciudad].filter(Boolean).join(", ")]);
  }
  filas.push(["Show", r.lugar_nombre, r.lugar_direccion ?? undefined]);
  if (r.modalidad === "retiro") {
    filas.push(["Retiro en bodega", cuando(r.entrega), [d.compania.direccion_bodega, d.compania.horario_bodega].filter(Boolean).join(" · ")]);
    filas.push(["Devolución", cuando(r.recogida)]);
  } else {
    filas.push(["Entrega en el show", cuando(r.entrega)]);
    filas.push(["Recogida", cuando(r.recogida)]);
  }
  filas.push(["Duración", plural(r.dias, "día", "días")]);
  if (r.con_tecnico) filas.push(["Técnico", "Incluido"]);
  if (r.nota?.trim()) filas.push([para === "cliente" ? "Tu nota" : "Nota del cliente", `“${r.nota.trim()}”`]);

  const cuerpo = filas
    .map(
      ([etq, valor, sub], k) =>
        `<tr><td valign="top" style="padding:11px 12px 11px 0;${k ? `border-top:1px solid ${C.linea};` : ""}font-family:${F};font-size:13px;line-height:1.45;color:${C.suave};width:38%;">${esc(etq)}</td><td valign="top" style="padding:11px 0;${k ? `border-top:1px solid ${C.linea};` : ""}font-family:${F};font-size:14.5px;line-height:1.45;font-weight:500;color:${C.tinta};">${esc(valor)}${sub ? `<br><span style="font-size:12.5px;font-weight:400;color:${C.suave};">${esc(sub)}</span>` : ""}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;background:${C.superficie2};border-radius:18px;"><tr><td style="padding:6px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${cuerpo}</table></td></tr></table>`;
}

function total(d: Datos) {
  const r = d.reserva;
  const ref = Number(r.alquiler) + Number(r.transporte) + Number(r.tecnico);
  const fila = (a: string, b: string) =>
    `<tr><td style="padding:4px 0;font-family:${F};font-size:13.5px;color:${C.suave};">${a}</td><td align="right" style="padding:4px 0;font-family:${F};font-size:13.5px;font-weight:500;color:${C.tinta};">${b}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;border-top:1px solid ${C.linea};"><tr><td style="padding-top:20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" style="font-family:${F};"><p style="margin:0;font-size:16px;font-weight:600;color:${C.tinta};">Total de referencia</p><p style="margin:2px 0 0;font-size:13px;color:${C.suave};">${plural(r.dias, "día", "días")} · sin comisión de ENRENTA</p></td>
<td valign="middle" align="right" style="font-family:${F};font-size:26px;line-height:1;font-weight:700;letter-spacing:-.5px;color:${C.tinta};white-space:nowrap;">${pesos(ref)}</td>
</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;">
${fila(`Alquiler (${plural(r.dias, "día", "días")})`, pesos(r.alquiler))}
${fila("Transporte", r.modalidad === "retiro" ? "Retiro en bodega" : pesos(r.transporte))}
${Number(r.tecnico) > 0 ? fila("Técnico", pesos(r.tecnico)) : ""}
</table>
<p style="margin:14px 0 0;padding:12px 14px;border-radius:14px;background:${C.lavanda};font-family:${F};font-size:13px;line-height:1.5;color:${C.suave};">💬 El valor final lo acuerdan el cliente y la compañía por WhatsApp.</p>
</td></tr></table>`;
}

function textoPlano(c: Contenido, d: Datos, url: string, donde: string) {
  const r = d.reserva;
  const lineas = [
    `ENRENTA · ${r.codigo}`,
    "",
    c.titulo,
    ...c.texto,
    ...(c.aviso ? ["", c.aviso.texto] : []),
    "",
    url ? `${c.boton!.texto}: ${url}` : `Sigue tu renta en la app de ENRENTA → ${donde}.`,
    "",
    "EQUIPOS",
    ...d.items.map((i) => `· ${i.cantidad}× ${i.nombre} — ${pesos(i.precio_dia)} por día`),
    "",
    "DETALLES",
    `Show: ${r.lugar_nombre}`,
    `${r.modalidad === "retiro" ? "Retiro en bodega" : "Entrega"}: ${cuando(r.entrega)}`,
    `${r.modalidad === "retiro" ? "Devolución" : "Recogida"}: ${cuando(r.recogida)}`,
    `Total de referencia: ${pesos(Number(r.alquiler) + Number(r.transporte) + Number(r.tecnico))} (${plural(r.dias, "día", "días")})`,
    "",
    "ENRENTA · Equipos para shows en toda Colombia.",
  ];
  return lineas.join("\n");
}
