"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { diaCO } from "@/lib/medellin";
import { plural, promedioCorto, textoProblema, type CalificacionRecibida } from "@/lib/perfil";
import { createClient } from "@/lib/supabase/client";

// Lo que las compañías dijeron de mí (en mi perfil de cliente), con mi respuesta a cada una,
// igual que en la app (mobile/src/componentes/calificar-cliente.tsx · MisCalificaciones). SQL 0011.
export function MisCalificaciones({ lista }: { lista: CalificacionRecibida[] }) {
  const promedio = lista.length ? lista.reduce((a, c) => a + c.estrellas, 0) / lista.length : null;
  const problemas = lista.filter((c) => c.problema).length;

  return (
    <section className="perfil-previa">
      <span className="lbl">Lo que dicen las compañías</span>
      <div className="card">
        {lista.length ? (
          <>
            <div className="perfil-c-resumen grande">
              <b>★ {promedioCorto(promedio)}</b>
              <span className="fine">{plural(lista.length, "calificación", "calificaciones")}</span>
              {problemas > 0 && <span className="tag sm mal">⚠ {plural(problemas, "reporte", "reportes")}</span>}
            </div>
            <p className="fine">Las ven las compañías a las que les pidas equipo. Si algo no fue así, responde con tu versión: también la verán.</p>
            <ul className="resenas">
              {lista.map((c, i) => (
                <Fila key={c.id ?? i} c={c} />
              ))}
            </ul>
          </>
        ) : (
          <p className="fine">
            Cuando rentes con una compañía, podrá calificarte. Tus calificaciones solo las ven las compañías a las que les pidas equipo.
          </p>
        )}
      </div>
    </section>
  );
}

function Fila({ c }: { c: CalificacionRecibida }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState(c.respuesta ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!c.id) return;
    setOcupado(true);
    setError("");
    const { error: err } = await createClient().rpc("responder_calificacion", { p_id: c.id, p_texto: texto.trim() || null });
    setOcupado(false);
    if (err) return setError(err.code === "P0001" && err.message ? err.message : "No pudimos guardar tu respuesta. Intenta de nuevo.");
    setAbierto(false);
    router.refresh();
  }

  return (
    <li>
      <div className="resena-hd">
        <b>{c.compania_nombre || "Una compañía"}</b>
        <span className="estrellas" role="img" aria-label={`${c.estrellas} de 5 estrellas`}>
          {"★★★★★".slice(0, c.estrellas)}
          <span className="vacias">{"★★★★★".slice(c.estrellas)}</span>
        </span>
        <span className="fine">{diaCO(c.creado)}</span>
      </div>
      {c.problema && <span className="tag sm mal perfil-c-problema">⚠ {textoProblema(c.problema)}</span>}
      {c.comentario && <p>{c.comentario}</p>}
      {abierto ? (
        <form className="form" onSubmit={guardar}>
          <div className="field">
            <label htmlFor={`resp-${c.id}`}>Tu respuesta (la ven las compañías)</label>
            <textarea
              id={`resp-${c.id}`}
              rows={3}
              placeholder="Cuenta tu versión con respeto."
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 1000))}
            />
          </div>
          {error && (
            <p className="form-err" role="alert">
              {error}
            </p>
          )}
          <div className="row-actions">
            <button type="submit" className="btn primary sm" disabled={ocupado}>
              {ocupado ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" className="link-btn" onClick={() => setAbierto(false)} disabled={ocupado}>
              Cancelar
            </button>
          </div>
        </form>
      ) : c.respuesta ? (
        <p className="respuesta">
          <b>Tu respuesta:</b> {c.respuesta}{" "}
          <button type="button" className="link-btn" onClick={() => setAbierto(true)}>
            Editar
          </button>
        </p>
      ) : (
        c.id && (
          <button type="button" className="btn sm" onClick={() => setAbierto(true)}>
            Responder
          </button>
        )
      )}
    </li>
  );
}
