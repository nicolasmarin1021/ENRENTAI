import type { Metadata } from "next";
import { Logo, Show, Simbolo } from "@/components/brand";
import { FormBeta } from "@/components/beta/form-beta";
import { Lanzamiento } from "@/components/beta/lanzamiento";
import s from "@/components/beta/beta.module.css";
import { mono } from "@/components/inicio/fuente";
import { Marquesina } from "@/components/inicio/marquesina";
import inicio from "@/components/inicio/inicio.module.css";
import { d, v } from "@/components/inicio/piezas";
import { LANZAMIENTO, leerLanzamiento } from "@/lib/beta";

// Landing para redes (enrentashow.com/beta): solo recoge correos para la lista de espera de la BETA.
// Va sola, sin la cabecera ni el pie del sitio (globals.css, «Landing de la lista de espera») y sin
// enlaces a la web ni a la app. Fecha de salida: lib/beta.ts. Correos: tabla lista_beta (SQL 0018).

const TITULO = "ENRENTA SHOW · Inscríbete a la BETA";
const FECHA = leerLanzamiento(LANZAMIENTO);
const DESCRIPCION = `¿Tienes equipos? Réntalos. ¿Necesitas equipos? Búscalos. La BETA sale ${FECHA ? `el ${FECHA.texto}` : "muy pronto"}: inscríbete y entérate primero.`;

export const metadata: Metadata = {
  metadataBase: new URL("https://enrentashow.com"),
  title: { absolute: TITULO },
  description: DESCRIPCION,
  alternates: { canonical: "/beta" },
  openGraph: { title: TITULO, description: DESCRIPCION, url: "/beta", siteName: "ENRENTA SHOW", locale: "es_CO", type: "website" },
  twitter: { card: "summary_large_image", title: TITULO, description: DESCRIPCION },
};

// Lo que gira alrededor del símbolo: los equipos que se van a rentar.
const ORBITA = [
  { cat: "PA", nombre: "Sistemas PA" },
  { cat: "LUZ", nombre: "Luminarias" },
  { cat: "MIX", nombre: "Consolas" },
  { cat: "MIC", nombre: "Micrófonos" },
  { cat: "RACK", nombre: "Racks" },
  { cat: "IEM", nombre: "In-ears" },
];

const PUNTOS = ["Gratis durante la BETA", "Compañías verificadas", "En toda Colombia"];

export default function Beta() {
  return (
    <div className={`portada lista-beta ${inicio.inicio} ${mono.variable} ${s.pagina}`}>
      {/* El escenario: dos cabezas móviles barren el fondo y una neblina de puntos. */}
      <div className={s.escena} aria-hidden="true">
        <span className={`${s.haz} ${s.haz1}`} />
        <span className={`${s.haz} ${s.haz2}`} />
        <span className={s.neblina} />
      </div>

      <header className={`wrap ${s.cab}`}>
        <Logo className={s.logo} />
        <span className={`beta ${s.betaPill}`}>BETA</span>
      </header>

      <section className={`wrap ${s.hero}`} aria-labelledby="beta-titulo">
        <div className={s.texto}>
          <span className={`${s.pill} ${s.entra}`} style={d(0.05)}>
            <i aria-hidden="true" />
            Inscripciones abiertas
          </span>
          {/* Cuatro líneas que entran una tras otra: la pregunta y, debajo, la respuesta con brillo. */}
          <h1 id="beta-titulo" className={`title-xl ${s.titulo}`}>
            <span className={s.entra} style={d(0.1)}>¿Tienes equipos?</span> <em className={s.entra} style={d(0.18)}>Réntalos.</em>{" "}
            <span className={s.entra} style={d(0.26)}>¿Necesitas equipos?</span> <em className={s.entra} style={d(0.34)}>Búscalos.</em>
          </h1>
          <div className={s.entra} style={d(0.42)}>
            <Lanzamiento />
          </div>
          <div className={`${s.tarjeta} ${s.entra}`} style={d(0.52)}>
            <FormBeta />
          </div>
          <ul className={s.puntos} aria-label="Qué trae la BETA">
            {PUNTOS.map((p, i) => (
              <li key={p} className={s.entra} style={d(0.65 + i * 0.08)}>
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>

        {/* El símbolo emite ondas de radio y los equipos giran a su alrededor (decoración). */}
        <div className={s.visual} aria-hidden="true">
          <span className={`${s.anillo} ${s.anillo1}`} />
          <span className={`${s.anillo} ${s.anillo2}`} />
          <div className={s.orbita}>
            {ORBITA.map((o, i) => (
              <span key={o.cat} className={s.satelite} style={v({ "--a": `${(360 / ORBITA.length) * i}deg` })}>
                <span className={s.chip} style={d(0.7 + i * 0.1)}>
                  <b>{o.cat}</b>
                  {o.nombre}
                </span>
              </span>
            ))}
          </div>
          <span className={s.emisor}>
            <Simbolo size={132} className={s.simbolo} />
            <i />
            <i />
            <i />
          </span>
        </div>
      </section>

      <Marquesina />

      <footer className={`wrap ${s.pie}`}>
        <span>
          ENRENTA<Show /> · Colombia
        </span>
        <span>© 2026</span>
      </footer>
    </div>
  );
}
