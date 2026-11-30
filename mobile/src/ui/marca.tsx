import Svg, { Circle, G, Path, Polygon, Rect } from "react-native-svg";
import { color } from "@/tema";

// Marca de ENRENTA (dirección «Conector»), los mismos dibujos de web/src/components/brand.tsx:
// la R es un cable que rodea un conector XLR y, en el logo completo, sigue bajo «ENTA» hasta un plug.

const ARO_Y_PALO = "M5.1 26 A26.9 26.9 0 1 1 58.9 26 A26.9 26.9 0 1 1 5.1 26 M5.1 26 V91.5 A4.2 4.2 0 0 0 13.5 91.5 V45";
const PATA_CABLE = " M49.3 46.6 L64 88 Q73.9 116 90 116 H188";
const PATA_CORTA = " M49.3 46.6 L66.5 95.1";

// Etiqueta «SHOW» donde entra el plug: se dibuja derecha y se inclina con skewX (cursiva).
// Coordenadas locales: línea base del texto en y = 0 y letras de y = -30 a 0.
const SHOW_POS = "translate(373.5 144) skewX(-12)";
// La S va como trazo; H, O (con hueco) y W, como relleno.
const SHOW_S = "M38 -26.25 H23.5 Q17.75 -26.25 17.75 -20.625 Q17.75 -15 23.5 -15 H28.5 Q34.25 -15 34.25 -9.375 Q34.25 -3.75 28.5 -3.75 H14";
const SHOW_LETRAS =
  "M42 -30 h7.5 v11.25 h9 V-30 h7.5 V0 h-7.5 v-11.25 h-9 V0 H42 Z " +
  "M79 -30 H87 Q96 -30 96 -21 V-9 Q96 0 87 0 H79 Q70 0 70 -9 V-21 Q70 -30 79 -30 Z " +
  "M80 -22.5 Q77.5 -22.5 77.5 -20 V-10 Q77.5 -7.5 80 -7.5 H86 Q88.5 -7.5 88.5 -10 V-20 Q88.5 -22.5 86 -22.5 Z " +
  "M100 -30 H108 L111 -17.143 L114 -30 H122 L125 -17.143 L128 -30 H136 L129 0 H121 L118 -12.857 L115 0 H107 Z";

function Letras({ tinta }: { tinta: string }) {
  return (
    <G fill={tinta}>
      <Rect x="0" y="0" width="13" height="100" />
      <Rect x="0" y="0" width="54" height="13" />
      <Rect x="0" y="43.5" width="48" height="13" />
      <Rect x="0" y="87" width="54" height="13" />
      <Rect x="66" y="0" width="13" height="100" />
      <Rect x="119" y="0" width="13" height="100" />
      <Polygon points="66,0 81,0 132,100 117,100" />
      <Rect x="228" y="0" width="13" height="100" />
      <Rect x="228" y="0" width="54" height="13" />
      <Rect x="228" y="43.5" width="48" height="13" />
      <Rect x="228" y="87" width="54" height="13" />
      <Rect x="294" y="0" width="13" height="100" />
      <Rect x="347" y="0" width="13" height="100" />
      <Polygon points="294,0 309,0 360,100 345,100" />
      <Rect x="372" y="0" width="62" height="13" />
      <Rect x="396.5" y="0" width="13" height="100" />
      <Polygon points="432,100 446.5,100 476.5,0 462,0" />
      <Polygon points="461.5,0 476,0 506,100 491.5,100" />
      <Rect x="452" y="62" width="34" height="13" />
    </G>
  );
}

// Logo completo (ENRENTA con la R de cable y la etiqueta SHOW). `alto` es la altura de las letras
// con el conector de arriba (como antes); la etiqueta SHOW suma un poco por debajo.
export function Logo({ alto = 26, tinta = color.tinta }: { alto?: number; tinta?: string }) {
  const ancho = (alto * 536) / 144;
  return (
    <Svg width={ancho} height={(alto * 172) / 144} viewBox="-2 -16 536 172" accessibilityLabel="ENRENTA SHOW">
      <Letras tinta={tinta} />
      <G transform="translate(144 0)">
        <Path d={ARO_Y_PALO + PATA_CABLE} fill="none" stroke={color.acento} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx="32" cy="26" r="21.5" fill={tinta} />
        <Circle cx="24.5" cy="21.8" r="3.6" fill={color.superficie} />
        <Circle cx="39.5" cy="21.8" r="3.6" fill={color.superficie} />
        <Circle cx="32" cy="35.2" r="3.6" fill={color.superficie} />
        <Polygon points="182,111.5 196,109.5 196,122.5 182,120.5" fill={tinta} />
        <Rect x="196" y="107.5" width="28" height="17" rx="3.5" fill={tinta} />
        <Rect x="224" y="109" width="15" height="14" rx="2" fill="#9EA3AD" />
      </G>
      <G transform={SHOW_POS}>
        <Rect x="0" y="-38" width="150" height="46" rx="10" fill={tinta} />
        <Path d={SHOW_S} fill="none" stroke={color.superficie} strokeWidth={7.5} />
        <Path d={SHOW_LETRAS} fill={color.superficie} fillRule="evenodd" />
      </G>
    </Svg>
  );
}

// Etiqueta «SHOW» sola (la misma del logo), para ir al lado de «ENRENTA» dentro de un título.
// `tam` es el tamaño de la letra del título; mide 0,66 de eso. En fondos oscuros: fondo blanco y letra tinta.
export function EtiquetaShow({ tam, fondo = color.tinta, letra = color.superficie }: { tam: number; fondo?: string; letra?: string }) {
  const alto = tam * 0.66;
  return (
    <Svg width={(alto * 161) / 46} height={alto} viewBox="-2 -38 161 46" accessibilityLabel="SHOW">
      <G transform="skewX(-12)">
        <Rect x="0" y="-38" width="150" height="46" rx="10" fill={fondo} />
        <Path d={SHOW_S} fill="none" stroke={letra} strokeWidth={7.5} />
        <Path d={SHOW_LETRAS} fill={letra} fillRule="evenodd" />
      </G>
    </Svg>
  );
}

// Símbolo: la R sola, con todos sus detalles (contorno, conector y seguro).
export function Simbolo({ tam = 64 }: { tam?: number }) {
  return (
    <Svg width={tam} height={tam} viewBox="-29 -18 124 124" accessibilityLabel="ENRENTA">
      <Path d={ARO_Y_PALO + PATA_CORTA} fill="none" stroke="#1E2230" strokeWidth={9.8} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={ARO_Y_PALO + PATA_CORTA} fill="none" stroke={color.acento} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="32" cy="26" r="22" fill="#4A4D57" stroke="#1E2230" strokeWidth={1.4} />
      <Circle cx="32" cy="26" r="18.5" fill="none" stroke="#3B3E47" strokeWidth={1.2} />
      <Circle cx="24.5" cy="21.8" r="3.3" fill="#121318" />
      <Circle cx="39.5" cy="21.8" r="3.3" fill="#121318" />
      <Circle cx="32" cy="35.2" r="3.3" fill="#121318" />
      <Rect x="22.5" y="-13" width="19" height="11.5" rx="3" fill="#C9CCD3" stroke="#1E2230" strokeWidth={1.4} />
      <Rect x="27.5" y="-9.5" width="9" height="3" rx="1.2" fill="#8A8F9A" />
    </Svg>
  );
}
