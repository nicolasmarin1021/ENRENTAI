"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { enlaceWhatsApp, prepararPestana } from "@/lib/whatsapp";

// El cliente cancela su solicitud (por confirmar, en negociación o rentada, antes de la entrega).
export function CancelarReserva({ id }: { id: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function cancelar() {
    setOcupado(true);
    const { error: e } = await createClient().rpc("cancelar_reserva", { p_id: id });
    setOcupado(false);
    if (e) {
      setError(e.message || "No pudimos cancelar la solicitud.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="row-actions">
      {confirmar ? (
        <>
          <button type="button" className="btn danger solid" onClick={cancelar} disabled={ocupado}>
            {ocupado ? "Cancelando…" : "Sí, cancelar solicitud"}
          </button>
          <button type="button" className="link-btn" onClick={() => setConfirmar(false)} disabled={ocupado}>
            No, mantenerla
          </button>
        </>
      ) : (
        <button type="button" className="btn danger" onClick={() => setConfirmar(true)}>
          Cancelar solicitud
        </button>
      )}
      {error && <span className="form-err" role="alert">{error}</span>}
    </div>
  );
}

// El cliente vuelve a escribirle a la compañía por WhatsApp sobre una solicitud.
export function EscribirWhatsApp({ id, codigo, compania }: { id: string; codigo: string; compania: string }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function abrir() {
    const pestana = prepararPestana();
    setOcupado(true);
    setError("");
    const { data, error: e } = await createClient().rpc("whatsapp_de_solicitud", { p_id: id });
    setOcupado(false);
    if (e || typeof data !== "string" || !data) {
      pestana.cerrar();
      setError(
        e?.code === "PGRST202"
          ? "Falta ejecutar el SQL 0008_beta_conexion.sql en Supabase."
          : "No encontramos el WhatsApp de la compañía.",
      );
      return;
    }
    pestana.ir(enlaceWhatsApp(data, `Hola ${compania}, te escribo por la solicitud ${codigo} de ENRENTA.`));
  }

  return (
    <>
      {error && <span className="form-err" role="alert">{error}</span>}
      <button type="button" className="btn whatsapp" onClick={abrir} disabled={ocupado}>
        {ocupado ? "Abriendo…" : "Escribir por WhatsApp"}
      </button>
    </>
  );
}
