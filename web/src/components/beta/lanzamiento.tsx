"use client";

import { useSyncExternalStore } from "react";
import { LANZAMIENTO, leerLanzamiento } from "@/lib/beta";
import s from "./beta.module.css";

// Cuándo sale la BETA: una cuenta regresiva si ya hay fecha (lib/beta.ts) o «Muy pronto» con un
// ecualizador que baila. Los números se calculan en el navegador (el servidor no sabe la hora de quien mira).

const suscribir = (aviso: () => void) => {
  const id = window.setInterval(aviso, 1000);
  return () => window.clearInterval(id);
};
const segundoActual = () => Math.floor(Date.now() / 1000);
const enServidor = () => null;

function Ecualizador() {
  return (
    <span className={s.eq} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function Cuenta({ meta, texto }: { meta: number; texto: string }) {
  const ahora = useSyncExternalStore(suscribir, segundoActual, enServidor);
  const falta = ahora === null ? null : Math.max(0, meta - ahora);

  if (falta === 0) {
    return (
      <div className={s.lanza}>
        <Ecualizador />
        <span className={s.lanzaTxt}>
          <small>La BETA</small>
          <b>Está saliendo</b>
        </span>
      </div>
    );
  }

  const partes =
    falta === null
      ? null
      : [
          { n: Math.floor(falta / 86400), u: "días" },
          { n: Math.floor((falta % 86400) / 3600), u: "horas" },
          { n: Math.floor((falta % 3600) / 60), u: "min" },
          { n: falta % 60, u: "seg" },
        ];

  return (
    <div className={`${s.lanza} ${s.conCuenta}`}>
      <span className={s.lanzaTxt}>
        <small>La BETA sale el</small>
        <b>{texto}</b>
      </span>
      <ol className={s.cuenta} aria-label="Lo que falta para que salga">
        {(partes ?? [{ u: "días" }, { u: "horas" }, { u: "min" }, { u: "seg" }]).map((p) => (
          <li key={p.u}>
            {/* La clave cambia con el número: así cada cambio vuelve a animarse. */}
            <b key={"n" in p ? p.n : "–"}>{"n" in p ? String(p.n).padStart(2, "0") : "––"}</b>
            <span>{p.u}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Lanzamiento() {
  const fecha = leerLanzamiento(LANZAMIENTO);
  if (fecha) return <Cuenta {...fecha} />;
  return (
    <div className={s.lanza}>
      <Ecualizador />
      <span className={s.lanzaTxt}>
        <small>Lanzamiento de la BETA</small>
        <b>Muy pronto</b>
      </span>
    </div>
  );
}
