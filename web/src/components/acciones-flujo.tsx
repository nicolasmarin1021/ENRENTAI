"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ReservaFila } from "@/components/tarjeta-reserva";
import { useFlujo } from "@/components/tengo/panel-pasos";
import { FALTA_SQL_CLIENTE, FALTA_SQL_FLUJO, mensajeAceptada } from "@/lib/flujo";
import { createClient } from "@/lib/supabase/client";
import { enlaceWhatsApp, prepararPestana } from "@/lib/whatsapp";

// Lo que se hace en cada paso de una renta (SQL 0015 y 0016), igual que en la app
// (mobile/src/lib/flujo.ts). Al terminar, la página se actualiza sola (router.refresh) y, dentro
// del Panel, se avisa a qué paso pasó la solicitud.

type ErrorBD = { code?: string; message?: string } | null;
function textoError(e: ErrorBD, porDefecto: string, falta = FALTA_SQL_FLUJO) {
  if (!e) return "";
  if (e.code === "PGRST202") return falta;
  if (e.code === "P0001" && e.message) return e.message;
  if (e.message && /network|fetch/i.test(e.message)) return "Sin conexión. Revisa tu internet e intenta de nuevo.";
  return porDefecto;
}

const SIN_WHATSAPP =
  "Este cliente todavía no ha registrado su WhatsApp. ENRENTA ya le pidió que lo agregue; mientras tanto, escríbele por Mensajes.";

// Paso 1 · Aceptar (abre WhatsApp con el resumen del rider) o rechazar con un motivo.
export function AccionesSolicitud({ r }: { r: ReservaFila }) {
  const router = useRouter();
  const { avisar } = useFlujo();
  const [rechazar, setRechazar] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function aceptar() {
    const pestana = prepararPestana(); // en el mismo clic (si no, el navegador la bloquea)
    setOcupado(true);
    setError("");
    const { data, error: e } = await createClient().rpc("responder_solicitud", { p_id: r.id, p_aceptar: true, p_motivo: null });
    setOcupado(false);
    if (e) {
      pestana.cerrar();
      return setError(textoError(e, "No pudimos aceptar la solicitud. Intenta de nuevo."));
    }
    const numero = (data as { whatsapp: string | null } | null)?.whatsapp ?? null;
    if (numero) pestana.ir(enlaceWhatsApp(numero, mensajeAceptada(r)));
    else pestana.cerrar();
    avisar({ codigo: r.codigo, paso: 1, aviso: numero ? "Le escribiste por WhatsApp con el resumen." : SIN_WHATSAPP });
    router.refresh();
  }

  async function noAceptar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    const { error: err } = await createClient().rpc("responder_solicitud", { p_id: r.id, p_aceptar: false, p_motivo: motivo.trim() || null });
    setOcupado(false);
    if (err) return setError(textoError(err, "No pudimos guardar. Intenta de nuevo."));
    router.refresh();
  }

  if (rechazar) {
    return (
      <form className="form" onSubmit={noAceptar}>
        <div className="field">
          <label htmlFor={`rechazo-${r.id}`}>Motivo (opcional, lo ve el cliente)</label>
          <input id={`rechazo-${r.id}`} maxLength={500} placeholder="Ej.: no tenemos disponibilidad ese día" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
        <div className="row-actions">
          <button type="submit" className="btn danger solid" disabled={ocupado}>
            {ocupado ? "Guardando…" : "Rechazar solicitud"}
          </button>
          <button type="button" className="link-btn" onClick={() => setRechazar(false)} disabled={ocupado}>
            Volver
          </button>
        </div>
        {error && <p className="form-err" role="alert">{error}</p>}
      </form>
    );
  }
  return (
    <>
      {error && <span className="form-err" role="alert">{error}</span>}
      <button type="button" className="btn" onClick={() => setRechazar(true)} disabled={ocupado}>
        Rechazar
      </button>
      <button type="button" className="btn primary whatsapp" onClick={aceptar} disabled={ocupado}>
        {ocupado ? "Aceptando…" : "Aceptar y escribir por WhatsApp"}
      </button>
    </>
  );
}

// Paso 2 · Volver a escribirle al cliente, «Renta confirmada» (aparta el equipo) o «No se concretó».
export function AccionesNegociacion({ r }: { r: ReservaFila }) {
  const router = useRouter();
  const { avisar } = useFlujo();
  const [noConcreto, setNoConcreto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState<"" | "wa" | "si" | "no">("");
  const [error, setError] = useState("");

  async function whatsapp() {
    const pestana = prepararPestana();
    setOcupado("wa");
    setError("");
    const { data, error: e } = await createClient().rpc("whatsapp_cliente", { p_id: r.id });
    setOcupado("");
    if (e || typeof data !== "string" || !data) {
      pestana.cerrar();
      return setError(e ? textoError(e, "No pudimos abrir WhatsApp. Intenta de nuevo.") : SIN_WHATSAPP);
    }
    pestana.ir(enlaceWhatsApp(data, mensajeAceptada(r)));
  }

  async function cerrar(rentada: boolean) {
    setOcupado(rentada ? "si" : "no");
    setError("");
    const { error: e } = await createClient().rpc("cerrar_negociacion", { p_id: r.id, p_rentada: rentada, p_motivo: rentada ? null : motivo.trim() || null });
    setOcupado("");
    if (e) return setError(textoError(e, "No pudimos guardar. Intenta de nuevo."));
    if (rentada) avisar({ codigo: r.codigo, paso: 2, aviso: "El equipo quedó apartado en tu inventario." });
    router.refresh();
  }

  if (noConcreto) {
    return (
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void cerrar(false);
        }}
      >
        <div className="field">
          <label htmlFor={`noconcreto-${r.id}`}>Motivo (opcional, lo ve el cliente)</label>
          <input id={`noconcreto-${r.id}`} maxLength={500} placeholder="Ej.: el cliente consiguió otro proveedor" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
        <div className="row-actions">
          <button type="submit" className="btn danger solid" disabled={ocupado !== ""}>
            {ocupado === "no" ? "Guardando…" : "Marcar como no concretada"}
          </button>
          <button type="button" className="link-btn" onClick={() => setNoConcreto(false)} disabled={ocupado !== ""}>
            Volver
          </button>
        </div>
        {error && <p className="form-err" role="alert">{error}</p>}
      </form>
    );
  }
  return (
    <>
      {error && <span className="form-err" role="alert">{error}</span>}
      <button type="button" className="btn whatsapp" onClick={whatsapp} disabled={ocupado !== ""}>
        {ocupado === "wa" ? "Abriendo…" : "WhatsApp"}
      </button>
      <button type="button" className="btn" onClick={() => setNoConcreto(true)} disabled={ocupado !== ""}>
        No se concretó
      </button>
      <button type="button" className="btn primary" onClick={() => cerrar(true)} disabled={ocupado !== ""}>
        {ocupado === "si" ? "Guardando…" : "Renta confirmada"}
      </button>
    </>
  );
}

// Paso 3 · El equipo volvió: sin novedades, o con una novedad (pasa a Reseñas para contar qué pasó).
export function AccionesRentado({ r }: { r: ReservaFila }) {
  const router = useRouter();
  const { avisar } = useFlujo();
  const [ocupado, setOcupado] = useState<"" | "bien" | "novedad">("");
  const [error, setError] = useState("");

  async function devuelta(conNovedad: boolean) {
    setOcupado(conNovedad ? "novedad" : "bien");
    setError("");
    const { error: e } = await createClient().rpc("marcar_devuelta", { p_id: r.id });
    setOcupado("");
    if (e) return setError(textoError(e, "No pudimos guardar. Intenta de nuevo."));
    avisar(
      conNovedad
        ? { codigo: r.codigo, paso: 3, aviso: "Cuenta qué pasó con el equipo.", novedad: r.id }
        : { codigo: r.codigo, paso: 3, aviso: "El equipo quedó libre en tu inventario." },
    );
    router.refresh();
  }

  return (
    <>
      {error && <span className="form-err" role="alert">{error}</span>}
      <button type="button" className="btn" onClick={() => devuelta(true)} disabled={ocupado !== ""}>
        {ocupado === "novedad" ? "Guardando…" : "Volvió con una novedad"}
      </button>
      <button type="button" className="btn primary" onClick={() => devuelta(false)} disabled={ocupado !== ""}>
        {ocupado === "bien" ? "Guardando…" : "Volvió sin novedades"}
      </button>
    </>
  );
}

// Paso 2 visto por el cliente: cuenta si la renta se concretó. «Sí» le llega a la compañía (que es
// la que confirma y aparta el equipo); «No» cierra la negociación.
export function ConfirmarCliente({ r }: { r: ReservaFila }) {
  const router = useRouter();
  const [seguro, setSeguro] = useState(false);
  const [ocupado, setOcupado] = useState<"" | "si" | "no">("");
  const [error, setError] = useState("");
  const compania = r.companias?.nombre ?? "la compañía";

  async function responder(si: boolean) {
    setOcupado(si ? "si" : "no");
    setError("");
    const { error: e } = await createClient().rpc("cliente_confirmar", { p_id: r.id, p_si: si });
    setOcupado("");
    if (e) return setError(textoError(e, "No pudimos guardar tu respuesta. Intenta de nuevo.", FALTA_SQL_CLIENTE));
    router.refresh();
  }

  if (r.cliente_confirma) {
    return (
      <p className="confirma ok">
        ✓ Le contaste a {compania} que la renta sí se concretó. Falta que confirme la renta para apartar el equipo.
      </p>
    );
  }
  return (
    <div className="confirma">
      <b>¿Se concretó la renta con {compania}?</b>
      <span className="fine">Cuéntanos cuando se pongan de acuerdo por WhatsApp. Así tu solicitud queda al día.</span>
      {error && <p className="form-err" role="alert">{error}</p>}
      <div className="row-actions">
        {seguro ? (
          <>
            <button type="button" className="btn danger solid sm" onClick={() => responder(false)} disabled={ocupado !== ""}>
              {ocupado === "no" ? "Guardando…" : "Sí, no se concretó"}
            </button>
            <button type="button" className="link-btn" onClick={() => setSeguro(false)} disabled={ocupado !== ""}>
              Volver
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn sm" onClick={() => setSeguro(true)} disabled={ocupado !== ""}>
              No se concretó
            </button>
            <button type="button" className="btn primary sm" onClick={() => responder(true)} disabled={ocupado !== ""}>
              {ocupado === "si" ? "Guardando…" : "Sí, se concretó"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Paso 4 · Calificar al cliente
const PROBLEMAS = [
  { id: "dano", texto: "Daño al equipo" },
  { id: "faltante", texto: "Faltó equipo o accesorios" },
  { id: "retraso", texto: "Devolución tarde" },
  { id: "pago", texto: "Problema con el pago" },
  { id: "trato", texto: "Mal trato" },
  { id: "otro", texto: "Otro" },
] as const;
const textoProblema = (id: string | null) => PROBLEMAS.find((p) => p.id === id)?.texto ?? "Problema";

export type CalificacionInicial = { estrellas: number; comentario: string | null; problema: string | null; respuesta: string | null } | null;

// La compañía califica a quien le rentó y, si algo pasó con el equipo, cuenta qué (SQL 0011).
// Lo ven el cliente (que puede responder) y las compañías a las que ese cliente les pida equipo.
export function CalificarCliente({ r, inicial }: { r: ReservaFila; inicial: CalificacionInicial }) {
  const router = useRouter();
  const { novedad } = useFlujo();
  const conNovedad = novedad === r.id && !inicial; // llega desde «Volvió con una novedad»
  const [abierto, setAbierto] = useState(conNovedad);
  const [estrellas, setEstrellas] = useState(inicial?.estrellas ?? 0);
  const [hubo, setHubo] = useState<"bien" | "problema">(conNovedad || inicial?.problema ? "problema" : "bien");
  const [problema, setProblema] = useState<string | null>(inicial?.problema ?? null);
  const [comentario, setComentario] = useState(inicial?.comentario ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const corto = (r.cliente_nombre || "el cliente").split(" ")[0];

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (estrellas < 1) return setError("Elige de 1 a 5 estrellas.");
    if (hubo === "problema" && !problema) return setError("Elige qué pasó con el equipo.");
    if (hubo === "problema" && comentario.trim().length < 5) return setError("Cuenta qué pasó con el equipo.");
    setOcupado(true);
    setError("");
    const { error: err } = await createClient().rpc("calificar_cliente", {
      p_reserva: r.id,
      p_estrellas: estrellas,
      p_comentario: comentario.trim() || null,
      p_problema: hubo === "problema" ? problema : null,
    });
    setOcupado(false);
    if (err) return setError(err.code === "PGRST202" ? "Falta ejecutar el SQL 0011_calificar_clientes.sql en Supabase." : textoError(err, "No pudimos guardar. Intenta de nuevo."));
    setAbierto(false);
    router.refresh();
  }

  if (!abierto) {
    return inicial ? (
      <span className="mi-resena">
        Tu calificación: <span className="estrellas">{"★★★★★".slice(0, inicial.estrellas)}<span className="vacias">{"★★★★★".slice(inicial.estrellas)}</span></span>
        {inicial.problema && <span className="tag sm mal">⚠ {textoProblema(inicial.problema)}</span>}
        <button type="button" className="link-btn" onClick={() => setAbierto(true)}>
          Editar
        </button>
        {inicial.respuesta && <span className="fine bloque">Respuesta de {corto}: {inicial.respuesta}</span>}
      </span>
    ) : (
      <>
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setHubo("problema");
            setAbierto(true);
          }}
        >
          Reportar un problema con el equipo
        </button>
        <button type="button" className="btn primary" onClick={() => setAbierto(true)}>
          Calificar a {corto}
        </button>
      </>
    );
  }

  return (
    <form className="form calificar" onSubmit={guardar} noValidate>
      <fieldset className="field">
        <legend>¿Cómo te fue con {corto}?</legend>
        <div className="estrellas-input" role="radiogroup" aria-label="Calificación">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={n <= estrellas ? "on" : ""}>
              <input type="radio" name={`cal-${r.id}`} value={n} checked={estrellas === n} onChange={() => setEstrellas(n)} className="sr-only" />
              <span aria-hidden="true">★</span>
              <span className="sr-only">
                {n} {n === 1 ? "estrella" : "estrellas"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="chips" role="group" aria-label="¿Cómo volvió el equipo?">
        <button type="button" className="chip" aria-pressed={hubo === "bien"} onClick={() => setHubo("bien")}>
          Todo bien
        </button>
        <button type="button" className="chip" aria-pressed={hubo === "problema"} onClick={() => setHubo("problema")}>
          Algo pasó
        </button>
      </div>
      {hubo === "problema" && (
        <div className="chips" role="group" aria-label="Qué pasó">
          {PROBLEMAS.map((p) => (
            <button key={p.id} type="button" className="chip" aria-pressed={problema === p.id} onClick={() => setProblema(p.id)}>
              {p.texto}
            </button>
          ))}
        </div>
      )}
      <div className="field">
        <label htmlFor={`calcom-${r.id}`}>{hubo === "problema" ? "Cuenta qué pasó" : "Comentario (opcional)"}</label>
        <textarea
          id={`calcom-${r.id}`}
          rows={3}
          maxLength={1000}
          placeholder={hubo === "problema" ? "Ej.: devolvió un micrófono con la cápsula golpeada." : "Ej.: puntual y cuidadoso con el equipo."}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
        />
        <span className="hint">Lo verá {corto} (puede responder) y las compañías a las que le pida equipo en ENRENTA.</span>
      </div>
      {error && <p className="form-err" role="alert">{error}</p>}
      <div className="row-actions">
        <button type="submit" className="btn primary" disabled={ocupado}>
          {ocupado ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" className="link-btn" onClick={() => setAbierto(false)} disabled={ocupado}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
