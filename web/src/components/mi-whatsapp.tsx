"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { whatsappDe } from "@/lib/flujo";
import { createClient } from "@/lib/supabase/client";
import { mostrarWhatsApp } from "@/lib/whatsapp";

// El WhatsApp del cliente (perfiles.telefono), igual que en la app (mobile/src/componentes/mi-whatsapp.tsx).
// Es el número al que le escribe la compañía cuando acepta su solicitud.
// soloSiFalta: no se muestra si ya lo tiene (pero después de guardarlo sigue visible con el «Listo»).
export function MiWhatsApp({
  uid,
  inicial,
  motivo,
  soloSiFalta = false,
  onGuardado,
}: {
  uid: string;
  inicial: string | null; // "573001234567" o null
  motivo?: string;
  soloSiFalta?: boolean;
  onGuardado?: (numero: string) => void;
}) {
  const router = useRouter();
  const [numero, setNumero] = useState(inicial);
  const [valor, setValor] = useState("");
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  if (soloSiFalta && numero && !listo && !editando) return null;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const n = whatsappDe(valor);
    if (!n) return setError("Escribe tu celular de 10 dígitos, p. ej. 300 123 4567.");
    setOcupado(true);
    setError("");
    const { error: err } = await createClient().from("perfiles").update({ telefono: n }).eq("id", uid);
    setOcupado(false);
    if (err) return setError("No pudimos guardar tu WhatsApp. Revisa tu conexión e intenta de nuevo.");
    setNumero(n);
    setEditando(false);
    setListo(true);
    onGuardado?.(n);
    router.refresh();
  }

  if (numero && !editando) {
    return (
      <div className="card mi-wa">
        <span className="mi-wa-icono" aria-hidden="true">✆</span>
        <div>
          <span className="fine bloque">Tu WhatsApp</span>
          <b>{mostrarWhatsApp(numero)}</b>
        </div>
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setValor(numero.replace(/^57/, ""));
            setEditando(true);
            setListo(false);
          }}
        >
          Cambiar
        </button>
        {listo && (
          <p className="form-ok mi-wa-listo" role="status">
            Listo. Las compañías que acepten tus solicitudes te escriben a este número.
          </p>
        )}
      </div>
    );
  }

  return (
    <form className="card mi-wa form" onSubmit={guardar} noValidate>
      <span className="mi-wa-icono" aria-hidden="true">✆</span>
      <div className="mi-wa-cuerpo">
        <b>{numero ? "Cambia tu WhatsApp" : "Agrega tu WhatsApp"}</b>
        {!numero && motivo && <span className="fine bloque">{motivo}</span>}
        <div className="field">
          <label htmlFor="mi-wa">Tu celular con WhatsApp</label>
          <input id="mi-wa" type="tel" autoComplete="tel" inputMode="tel" placeholder="300 123 4567" maxLength={20} value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        {error && <p className="form-err" role="alert">{error}</p>}
        <div className="row-actions">
          <button type="submit" className="btn primary whatsapp" disabled={ocupado}>
            {ocupado ? "Guardando…" : "Guardar WhatsApp"}
          </button>
          {numero && (
            <button type="button" className="link-btn" onClick={() => setEditando(false)} disabled={ocupado}>
              Cancelar
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
