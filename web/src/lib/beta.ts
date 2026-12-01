// Landing de la lista de espera de la BETA (app/beta, para compartir en redes).

// Día en que sale la BETA, como "AAAA-MM-DD" (hora de Colombia). Con una fecha, la landing muestra
// «Sale el …» y una cuenta regresiva; con null, muestra «Muy pronto».
export const LANZAMIENTO: string | null = "2026-12-09";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// La fecha leída a mano (sin depender de la zona horaria del navegador).
export function leerLanzamiento(fecha: string | null) {
  const m = fecha?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [a, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = Date.UTC(a, mes - 1, dia);
  return {
    // Medianoche en Colombia (UTC−5), en segundos.
    meta: Math.floor((utc + 5 * 3600 * 1000) / 1000),
    texto: `${DIAS[new Date(utc).getUTCDay()]} ${dia} de ${MESES[mes - 1]}`,
  };
}
