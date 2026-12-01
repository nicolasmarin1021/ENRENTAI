// La línea de avance de cada renta (4 pasos), igual que en la app (mobile/src/componentes/flujo-renta.tsx).
// Componente de servidor: el movimiento lo pone la sección «Flujo de 4 pasos» de globals.css.
import type { CSSProperties } from "react";
import type { ReservaFila } from "@/components/tarjeta-reserva";
import { etapas, hace, PASOS } from "@/lib/flujo";

// Trazos de 24×24 (los mismos de la app).
export const TRAZOS = {
  bandeja: "M3.5 13.5h4.5l1.5 2.5h5l1.5-2.5h4.5M3.5 13.5 6.5 5h11l3 8.5V19h-17z",
  chat: "M20 14.5a2 2 0 0 1-2 2H8.5L4 20.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2zM8 9h8M8 12.5h5",
  camion: "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  estrella: "M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z",
  check: "M5 12.5 10 17l9-10",
  cerrar: "M6 6l12 12M18 6 6 18",
  reloj: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2",
} as const;
export const ICONO_PASO = ["bandeja", "chat", "camion", "estrella"] as const;

export function Trazo({ n, tam = 18, grosor = 1.9 }: { n: keyof typeof TRAZOS; tam?: number; grosor?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRAZOS[n]} />
    </svg>
  );
}

// detalle: con el nombre y la fecha de cada paso (en la tarjeta); si no, compacta (4 puntos y el estado).
export function LineaRenta({ r, detalle = false }: { r: ReservaFila; detalle?: boolean }) {
  const ahora = new Date().getTime(); // (Date.now no se permite al dibujar)
  const { paso, cortada, volver, nombres, estadoDe } = etapas(r, ahora);
  const terminada = r.estado === "completada";
  const avance = { "--avance": paso / 3 } as CSSProperties;

  if (!detalle) {
    const texto = cortada ? nombres[paso].corte : terminada ? "Devuelto" : nombres[paso].ahora;
    return (
      <span className={`linea-renta${cortada ? " cortada" : ""}`} aria-label={`Paso ${paso + 1} de 4: ${texto}`}>
        <span className="lr-pista" style={avance}>
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={`lr-punto ${estadoDe(i)}${volver && estadoDe(i) === "ahora" ? " alarma" : ""}`} />
          ))}
        </span>
        <span className={`lr-texto${cortada || volver ? " mal" : ""}`}>
          {texto}
          {r.estado === "aceptada" && r.aceptada_en && <span className="fine"> · aceptada {hace(r.aceptada_en, ahora)}</span>}
        </span>
      </span>
    );
  }

  return (
    <ol className={`flujo-linea${cortada ? " cortada" : ""}`} style={avance} aria-label={`Paso ${paso + 1} de 4`}>
      {PASOS.map((p, i) => {
        const e = estadoDe(i);
        const n = nombres[i];
        const titulo = e === "hecho" ? n.hecho : e === "ahora" ? n.ahora : e === "corte" ? n.corte : p.titulo;
        const conFecha = e === "hecho" || e === "corte" || (e === "ahora" && i === 0);
        return (
          <li key={p.titulo} className={`fl-paso ${e}${e === "ahora" && volver ? " alarma" : ""}`} aria-current={e === "ahora" ? "step" : undefined}>
            <span className="fl-punto">
              <Trazo n={e === "hecho" ? "check" : e === "corte" ? "cerrar" : ICONO_PASO[i]} tam={15} grosor={e === "hecho" || e === "corte" ? 2.6 : 2} />
            </span>
            <b>{titulo}</b>
            <span className="fine">{conFecha && n.fecha ? n.fecha : " "}</span>
          </li>
        );
      })}
    </ol>
  );
}
