"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { ICONO_PASO, Trazo } from "@/components/flujo-renta";
import { PASOS, type Paso } from "@/lib/flujo";

// Los 4 subpaneles del Panel de la compañía, conectados como un solo flujo:
// Solicitudes → Negociación → Rentado → Reseñas (como en la app). Se cambia sin recargar la
// página y el paso queda en la dirección (?paso=1) para volver a él.

// Qué hace la compañía en cada paso (texto bajo el mapa).
const AYUDA: Record<Paso, string> = {
  0: "Acepta o rechaza cada solicitud. Al aceptarla le escribes al cliente por WhatsApp con su rider. Todavía no aparta equipo.",
  1: "Cuadra los detalles por WhatsApp y marca «Renta confirmada» (ahí se aparta el equipo) o «No se concretó».",
  2: "El equipo está apartado. Cuando vuelva, márcalo como devuelto y queda libre otra vez en tu inventario.",
  3: "Cuenta cómo te fue con cada cliente y si hubo alguna novedad o daño con el equipo.",
};

// Una solicitud que acaba de pasar a otro paso (para el aviso «pasó a …»).
export type Movida = { codigo: string; paso: Paso; aviso?: string; novedad?: string };
type Flujo = { avisar: (m: Movida) => void; novedad: string | null };
const Contexto = createContext<Flujo | null>(null);

// Las acciones de cada solicitud avisan aquí cuando la solicitud avanza (fuera del Panel no hace nada).
export const useFlujo = (): Flujo => use(Contexto) ?? { avisar: () => {}, novedad: null };

export function PanelPasos({
  cuentas,
  alertas,
  inicial,
  paneles,
}: {
  cuentas: number[]; // cuántas hay en cada paso
  alertas: boolean[]; // pasos con algo por hacer ya
  inicial: Paso;
  paneles: ReactNode[]; // lo de cada paso (lo arma el servidor)
}) {
  const [activo, setActivo] = useState<Paso>(inicial);
  const [movida, setMovida] = useState<Movida | null>(null);
  const [novedad, setNovedad] = useState<string | null>(null);

  function cambiar(p: Paso) {
    setActivo(p);
    window.history.replaceState(null, "", `?paso=${p}`);
  }

  function avisar(m: Movida) {
    setMovida(m);
    // «Volvió con una novedad»: pasa directo a Reseñas con el formulario abierto en «Algo pasó».
    if (m.novedad) {
      setNovedad(m.novedad);
      cambiar(m.paso);
    }
  }

  return (
    <Contexto value={{ avisar, novedad }}>
      <section className="card flujo" aria-label="Seguimiento de tus rentas">
        <div className="flujo-mapa" role="tablist">
          {PASOS.map((p, i) => {
            const es = activo === i;
            return (
              <button
                key={p.corto}
                type="button"
                role="tab"
                aria-selected={es}
                className={`fm-paso${es ? " activo" : ""}${alertas[i] && !es ? " alerta" : ""}`}
                onClick={() => cambiar(i as Paso)}
              >
                <span className="fm-nodo">
                  <Trazo n={ICONO_PASO[i]} tam={21} grosor={es ? 2.1 : 1.8} />
                  {cuentas[i] > 0 && (
                    <span key={cuentas[i]} className="fm-globo">
                      {cuentas[i]}
                    </span>
                  )}
                </span>
                <span className="fm-nombre">{p.corto}</span>
                {i < 3 && (
                  <span className="fm-tramo" aria-hidden="true">
                    <i />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p key={activo} className="flujo-ayuda">
          <b>
            Paso {activo + 1} de 4 · {PASOS[activo].titulo}
          </b>
          <span>{AYUDA[activo]}</span>
        </p>
      </section>

      {movida && (
        <p className="form-ok flujo-movida" role="status">
          ✓ {movida.codigo} pasó a {PASOS[movida.paso].corto}.{movida.aviso ? ` ${movida.aviso}` : ""}{" "}
          {activo !== movida.paso && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                cambiar(movida.paso);
                setMovida(null);
              }}
            >
              Ir a {PASOS[movida.paso].corto}
            </button>
          )}
          {" · "}
          <button type="button" className="link-btn" onClick={() => setMovida(null)}>
            Listo
          </button>
        </p>
      )}

      <div role="tabpanel" className="flujo-panel" key={activo}>
        {paneles[activo]}
      </div>
    </Contexto>
  );
}
