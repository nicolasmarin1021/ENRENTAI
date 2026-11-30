// Marca de ENRENTA (dirección «Conector»): la R es un cable que rodea un conector XLR
// y, en el logo completo, sigue por debajo de «ENTA» hasta un plug.
// Los mismos dibujos, listos para descargar, están en /public/marca.

// Recorrido del cable de la R: el aro alrededor del conector y el palo doblado en U.
const ARO_Y_PALO = "M5.1 26 A26.9 26.9 0 1 1 58.9 26 A26.9 26.9 0 1 1 5.1 26 M5.1 26 V91.5 A4.2 4.2 0 0 0 13.5 91.5 V45";
// Pata que se vuelve cable bajo «EN» (logo) o que termina en la base (símbolo).
const PATA_CABLE = " M49.3 46.6 L64 88 Q73.9 116 90 116 H188";
const PATA_CORTA = " M49.3 46.6 L66.5 95.1";

// Etiqueta «SHOW» donde entra el plug: se dibuja derecha y se inclina con skewX (cursiva).
// Coordenadas locales: la línea base del texto en y = 0 y las letras de y = -30 a 0.
const SHOW_POS = "translate(373.5 144) skewX(-12)";
// La S va como trazo; H, O (con hueco) y W, como relleno.
const SHOW_S = "M38 -26.25 H23.5 Q17.75 -26.25 17.75 -20.625 Q17.75 -15 23.5 -15 H28.5 Q34.25 -15 34.25 -9.375 Q34.25 -3.75 28.5 -3.75 H14";
const SHOW_LETRAS =
  "M42 -30 h7.5 v11.25 h9 V-30 h7.5 V0 h-7.5 v-11.25 h-9 V0 H42 Z " +
  "M79 -30 H87 Q96 -30 96 -21 V-9 Q96 0 87 0 H79 Q70 0 70 -9 V-21 Q70 -30 79 -30 Z " +
  "M80 -22.5 Q77.5 -22.5 77.5 -20 V-10 Q77.5 -7.5 80 -7.5 H86 Q88.5 -7.5 88.5 -10 V-20 Q88.5 -22.5 86 -22.5 Z " +
  "M100 -30 H108 L111 -17.143 L114 -30 H122 L125 -17.143 L128 -30 H136 L129 0 H121 L118 -12.857 L115 0 H107 Z";

// Letras E N · E N T A dibujadas a medida (la R va aparte).
function Letras() {
  return (
    <g className="l-letras">
      <rect x="0" y="0" width="13" height="100" />
      <rect x="0" y="0" width="54" height="13" />
      <rect x="0" y="43.5" width="48" height="13" />
      <rect x="0" y="87" width="54" height="13" />
      <rect x="66" y="0" width="13" height="100" />
      <rect x="119" y="0" width="13" height="100" />
      <polygon points="66,0 81,0 132,100 117,100" />
      <rect x="228" y="0" width="13" height="100" />
      <rect x="228" y="0" width="54" height="13" />
      <rect x="228" y="43.5" width="48" height="13" />
      <rect x="228" y="87" width="54" height="13" />
      <rect x="294" y="0" width="13" height="100" />
      <rect x="347" y="0" width="13" height="100" />
      <polygon points="294,0 309,0 360,100 345,100" />
      <rect x="372" y="0" width="62" height="13" />
      <rect x="396.5" y="0" width="13" height="100" />
      <polygon points="432,100 446.5,100 476.5,0 462,0" />
      <polygon points="461.5,0 476,0 506,100 491.5,100" />
      <rect x="452" y="62" width="34" height="13" />
    </g>
  );
}

// Logo completo en versión simple (sin contornos), pensado para tamaños de encabezado.
// Toma los colores del tema: letras y conector en tinta, cable en el acento.
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg className={`logo ${className}`} viewBox="-2 -16 536 172" aria-hidden="true" focusable="false">
      <Letras />
      <g transform="translate(144 0)">
        <path className="l-cable" d={ARO_Y_PALO + PATA_CABLE} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        <circle className="l-cara" cx="32" cy="26" r="21.5" />
        <circle className="l-hueco" cx="24.5" cy="21.8" r="3.6" />
        <circle className="l-hueco" cx="39.5" cy="21.8" r="3.6" />
        <circle className="l-hueco" cx="32" cy="35.2" r="3.6" />
        <polygon className="l-cara" points="182,111.5 196,109.5 196,122.5 182,120.5" />
        <rect className="l-cara" x="196" y="107.5" width="28" height="17" rx="3.5" />
        <rect className="l-funda" x="224" y="109" width="15" height="14" rx="2" />
      </g>
      <g transform={SHOW_POS}>
        <rect className="l-cara" x="0" y="-38" width="150" height="46" rx="10" />
        <path className="l-show-s" d={SHOW_S} strokeWidth={7.5} />
        <path className="l-hueco" d={SHOW_LETRAS} fillRule="evenodd" />
      </g>
    </svg>
  );
}

// Etiqueta «SHOW» sola (la misma del logo), para ir al lado de «ENRENTA» en los títulos.
// Mide 0,66 del tamaño de la letra y se apoya en la línea del texto; toma el color del título.
// `oscuro`: para títulos claros sobre fondo oscuro (las letras van en tinta).
export function Show({ oscuro = false }: { oscuro?: boolean }) {
  return (
    <svg className={`show-tag${oscuro ? " oscuro" : ""}`} viewBox="-2 -38 161 46" role="img" aria-label="SHOW">
      <g transform="skewX(-12)">
        <rect className="st-pill" x="0" y="-38" width="150" height="46" rx="10" />
        <path className="st-s" d={SHOW_S} strokeWidth={7.5} />
        <path className="st-letra" d={SHOW_LETRAS} fillRule="evenodd" />
      </g>
    </svg>
  );
}

// Símbolo: la R sola, con todos sus detalles (contorno, conector y seguro).
export function Simbolo({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`simbolo ${className}`} viewBox="-29 -18 124 124" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={ARO_Y_PALO + PATA_CORTA} fill="none" stroke="#1E2230" strokeWidth={9.8} strokeLinecap="round" strokeLinejoin="round" />
      <path className="l-cable" d={ARO_Y_PALO + PATA_CORTA} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="26" r="22" fill="#4A4D57" stroke="#1E2230" strokeWidth={1.4} />
      <circle cx="32" cy="26" r="18.5" fill="none" stroke="#3B3E47" strokeWidth={1.2} />
      <circle cx="24.5" cy="21.8" r="3.3" fill="#121318" />
      <circle cx="39.5" cy="21.8" r="3.3" fill="#121318" />
      <circle cx="32" cy="35.2" r="3.3" fill="#121318" />
      <rect x="22.5" y="-13" width="19" height="11.5" rx="3" fill="#C9CCD3" stroke="#1E2230" strokeWidth={1.4} />
      <rect x="27.5" y="-9.5" width="9" height="3" rx="1.2" fill="#8A8F9A" />
    </svg>
  );
}
