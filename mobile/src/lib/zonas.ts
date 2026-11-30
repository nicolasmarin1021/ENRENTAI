import { distanciaKm, type Punto } from "./geo";

// Sectores de Medellín para ubicar las bodegas de la ciudad (copia de web/src/lib/medellin.ts).
// Las coordenadas son el centro aproximado de cada sector. Fuera de Medellín la zona es el municipio.
export type Zona = { id: string; nombre: string; municipio: string; lat: number; lng: number };

export const ZONAS: Zona[] = [
  { id: "poblado", nombre: "El Poblado", municipio: "Medellín", lat: 6.2088, lng: -75.568 },
  { id: "laureles", nombre: "Laureles – Estadio", municipio: "Medellín", lat: 6.245, lng: -75.59 },
  { id: "belen", nombre: "Belén", municipio: "Medellín", lat: 6.23, lng: -75.602 },
  { id: "guayabal", nombre: "Guayabal", municipio: "Medellín", lat: 6.215, lng: -75.585 },
  { id: "centro", nombre: "La Candelaria (Centro)", municipio: "Medellín", lat: 6.2476, lng: -75.5658 },
  { id: "america", nombre: "La América", municipio: "Medellín", lat: 6.256, lng: -75.605 },
  { id: "robledo", nombre: "Robledo", municipio: "Medellín", lat: 6.278, lng: -75.595 },
  { id: "castilla", nombre: "Castilla", municipio: "Medellín", lat: 6.295, lng: -75.573 },
  { id: "aranjuez", nombre: "Aranjuez", municipio: "Medellín", lat: 6.285, lng: -75.56 },
  { id: "buenosaires", nombre: "Buenos Aires", municipio: "Medellín", lat: 6.239, lng: -75.552 },
];

// La zona que se muestra junto a la compañía ("Bodega en El Poblado"): en Medellín, el sector más
// cercano al pin; en cualquier otra ciudad o municipio, su nombre ("Bodega en Envigado", "en Cali").
export function zonaDeBodega(ciudad: { ciudad: string; departamento: string }, pin: Punto): string {
  if (ciudad.ciudad !== "Medellín" || ciudad.departamento !== "Antioquia") return ciudad.ciudad;
  return ZONAS.reduce((a, z) => (distanciaKm(pin, z) < distanciaKm(pin, a) ? z : a), ZONAS[0]).nombre;
}
