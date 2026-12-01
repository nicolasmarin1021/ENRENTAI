"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import s from "./beta.module.css";

// Formulario de la lista de espera: correo + si tiene equipos o los necesita.
// Guarda con la función inscribir_beta (SQL 0018). No lleva a la web ni a la app:
// al terminar solo agradece y deja invitar a otra compañía con el enlace de esta misma página.

type Perfil = "compania" | "cliente";
type Estado = "listo" | "enviando" | "hecho";

const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

const PERFILES: { valor: Perfil; texto: string }[] = [
  { valor: "compania", texto: "Tengo equipos" },
  { valor: "cliente", texto: "Necesito equipos" },
];

export function FormBeta() {
  const [perfil, setPerfil] = useState<Perfil>("compania");
  const [correo, setCorreo] = useState("");
  const [estado, setEstado] = useState<Estado>("listo");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Trampa para robots: un campo que las personas no ven. Si viene lleno, se finge que salió bien.
    if (new FormData(e.currentTarget).get("sitio_web")) return setEstado("hecho");

    const limpio = correo.trim().toLowerCase();
    if (!CORREO.test(limpio)) return setError("Revisa tu correo: parece que le falta algo.");
    setError(null);
    setEstado("enviando");

    // De dónde llegó: enrentashow.com/beta?de=instagram
    const q = new URLSearchParams(window.location.search);
    const origen = q.get("de") ?? q.get("utm_source");

    const { error: err } = await createClient().rpc("inscribir_beta", { p_correo: limpio, p_perfil: perfil, p_origen: origen });
    if (err) {
      setEstado("listo");
      if (err.code === "PGRST202") return setError("Falta ejecutar el SQL 0018_lista_beta.sql en Supabase.");
      if (err.message.includes("correo_invalido")) return setError("Revisa tu correo: parece que le falta algo.");
      return setError("No pudimos inscribirte. Revisa tu conexión e intenta de nuevo.");
    }
    setCorreo(limpio);
    setEstado("hecho");
  }

  async function invitar() {
    const url = `${window.location.origin}/beta`;
    const texto = "Se viene ENRENTA SHOW: renta de equipos para shows en toda Colombia. Inscríbete a la BETA:";
    if (navigator.share) {
      try {
        await navigator.share({ title: "ENRENTA SHOW · BETA", text: texto, url });
      } catch {
        // la persona cerró el menú de compartir
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setAviso("Enlace copiado. Pégalo donde quieras.");
    } catch {
      setAviso(url);
    }
  }

  function otroCorreo() {
    setCorreo("");
    setAviso(null);
    setEstado("listo");
  }

  if (estado === "hecho") {
    return (
      <div className={s.hecho} role="status">
        <span className={s.check} aria-hidden="true">
          <svg viewBox="0 0 52 52" width={52} height={52}>
            <circle cx="26" cy="26" r="24" />
            <path d="m15 27 7.5 7.5L37.5 19" />
          </svg>
          <i />
          <i />
        </span>
        <div className={s.hechoTxt}>
          <b>¡Estás en la lista!</b>
          <p>
            {correo ? (
              <>
                Te escribiremos a <strong>{correo}</strong> apenas salga la BETA.
              </>
            ) : (
              "Te escribiremos apenas salga la BETA."
            )}
          </p>
        </div>
        <div className={s.hechoAcciones}>
          <button type="button" className="btn primary" onClick={invitar}>
            {perfil === "compania" ? "Invitar a otra compañía" : "Compartir con un colega"}
          </button>
          <button type="button" className="link-btn" onClick={otroCorreo}>
            Inscribir otro correo
          </button>
        </div>
        {aviso && <p className={s.aviso}>{aviso}</p>}
      </div>
    );
  }

  return (
    <form className={s.form} onSubmit={enviar} noValidate>
      <fieldset className={s.perfiles} data-perfil={perfil}>
        <legend className={s.oculto}>¿Qué te trae a ENRENTA?</legend>
        <span className={s.deslizador} aria-hidden="true" />
        {PERFILES.map((p) => (
          <label key={p.valor}>
            <input type="radio" name="perfil" value={p.valor} checked={perfil === p.valor} onChange={() => setPerfil(p.valor)} />
            {p.texto}
          </label>
        ))}
      </fieldset>

      <div className={s.fila}>
        <label htmlFor="beta-correo" className={s.oculto}>
          Tu correo
        </label>
        <input
          id="beta-correo"
          type="email"
          name="correo"
          inputMode="email"
          autoComplete="email"
          placeholder="tucorreo@ejemplo.com"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "beta-error" : "beta-nota"}
          required
        />
        <button type="submit" className="btn primary lg" disabled={estado === "enviando"}>
          {estado === "enviando" ? "Inscribiendo…" : "Quiero entrar"}
        </button>
      </div>

      {/* Trampa para robots (las personas no la ven). */}
      <input type="text" name="sitio_web" className={s.trampa} tabIndex={-1} autoComplete="off" aria-hidden="true" />

      {error ? (
        <p id="beta-error" className="form-err" role="alert">
          {error}
        </p>
      ) : (
        <p id="beta-nota" className={s.nota}>
          Te avisamos cuando salga. Sin spam.
        </p>
      )}
    </form>
  );
}
