import { router } from "expo-router";
import { Fragment, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { MiWhatsApp } from "@/componentes/mi-whatsapp";
import { TarjetaSolicitud, type MiResena } from "@/componentes/tarjeta-solicitud";
import { plural, tituloDiaCO } from "@/lib/formato";
import { esActiva, RENTADA, type ReservaFila } from "@/lib/reservas";
import { Aviso, Boton, Cargando, Encabezado, Pantalla, Segmentos, Texto } from "@/ui/base";
import { Icono } from "@/ui/iconos";
import { Aparece } from "@/ui/movimiento";
import { color, radio } from "@/tema";

// Mis solicitudes (modo NECESITO): lo que el cliente pidió y en qué paso va cada una, en dos
// pestañas: Activas e Historial. Los datos los trae la pantalla (app/(tabs)/solicitudes.tsx).
export function VistaSolicitudes({
  filas,
  resenas,
  ahora,
  cargando,
  error,
  mensajes,
  onRecargar,
}: {
  filas: ReservaFila[];
  resenas: Map<string, MiResena>;
  ahora: number;
  cargando: boolean;
  error: string;
  mensajes?: ReactNode; // el acceso al chat, junto al título
  onRecargar: () => void;
}) {
  const [ver, setVer] = useState<"activas" | "historial">("activas");

  // Por el día en que se hizo la solicitud: la más reciente primero (Hoy, Ayer, fechas anteriores…).
  const masReciente = (a: ReservaFila, b: ReservaFila) => b.creado.localeCompare(a.creado);
  const activas = filas.filter((r) => esActiva(r, ahora)).sort(masReciente);
  const pasadas = filas.filter((r) => !esActiva(r, ahora)).sort(masReciente);
  const lista = ver === "activas" ? activas : pasadas;
  const porCalificar = pasadas.filter((r) => RENTADA.includes(r.estado) && Date.parse(r.entrega) <= ahora && !resenas.has(r.id)).length;

  return (
    <Pantalla refrescando={cargando && filas.length > 0} onRefrescar={onRecargar}>
      <Encabezado titulo="Mis solicitudes" sub="Así va cada renta que pediste." derecha={mensajes} />
      {activas.length ? (
        <MiWhatsApp soloSiFalta motivo="Las compañías que acepten tus solicitudes te escriben por WhatsApp. Sin tu número no te pueden contactar." />
      ) : null}
      <Segmentos
        opciones={[
          { id: "activas", texto: `Activas · ${activas.length}` },
          { id: "historial", texto: `Historial · ${pasadas.length}` },
        ]}
        valor={ver}
        onCambio={setVer}
      />
      {porCalificar && ver === "activas" ? (
        <Aparece retraso={0} desde="arriba">
          <Pressable
            onPress={() => setVer("historial")}
            style={({ pressed }) => [estilos.calificar, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel={`${plural(porCalificar, "renta", "rentas")} por calificar. Ver historial`}
          >
            <Texto peso={600} tono={color.aviso} style={{ fontSize: 15 }}>
              ★
            </Texto>
            <Texto v="fino" peso={600} tono={color.tinta} style={{ flex: 1 }}>
              {porCalificar === 1 ? "Tienes 1 renta por calificar" : `Tienes ${porCalificar} rentas por calificar`}
            </Texto>
            <Texto v="fino" peso={600} tono={color.acento}>
              Calificar
            </Texto>
            <Icono n="flecha" tam={14} tinta={color.acento} grosor={2.2} />
          </Pressable>
        </Aparece>
      ) : null}
      {error ? <Aviso tono="mal" texto={error} /> : null}
      {cargando && !filas.length ? (
        <Cargando texto="Cargando tus solicitudes…" />
      ) : lista.length ? (
        lista.map((r, i) => (
          <Fragment key={r.id}>
            {i === 0 || tituloDiaCO(lista[i - 1].creado, ahora) !== tituloDiaCO(r.creado, ahora) ? (
              <Texto v="etiqueta" style={i ? { marginTop: 6 } : null}>
                {tituloDiaCO(r.creado, ahora)}
              </Texto>
            ) : null}
            <TarjetaSolicitud r={r} vista="cliente" resena={resenas.get(r.id) ?? null} ahora={ahora} onCambio={onRecargar} />
          </Fragment>
        ))
      ) : (
        <Aparece style={estilos.vacio}>
          <View style={estilos.vacioIcono}>
            <Icono n={ver === "activas" ? "bandeja" : "reloj"} tam={24} tinta={color.acento} />
          </View>
          <Texto peso={600} style={{ fontSize: 16.5, textAlign: "center" }}>
            {ver === "activas" ? "No tienes solicitudes activas" : "Tu historial está vacío"}
          </Texto>
          <Texto v="fino" style={{ textAlign: "center" }}>
            {ver === "activas"
              ? "Arma tu pedido y pide cotización a las compañías con equipo libre. Aquí verás cómo va cada una."
              : "Aquí quedan las rentas que terminaron (para calificar a la compañía), las que no siguieron y las que cancelaste."}
          </Texto>
          {ver === "activas" ? <Boton titulo="Buscar equipos" chico onPress={() => router.navigate("/buscar")} style={{ alignSelf: "center", marginTop: 4 }} /> : null}
        </Aparece>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  calificar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radio.md,
    backgroundColor: color.avisoSuave,
  },
  vacio: { alignItems: "center", gap: 8, paddingVertical: 28, paddingHorizontal: 20 },
  vacioIcono: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center", marginBottom: 4 },
});
