import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { diaCO } from "@/lib/formato";
import { hace, PASOS, pasoDe, porVolver, type Paso, type ReservaFila } from "@/lib/reservas";
import { Texto } from "@/ui/base";
import { Icono } from "@/ui/iconos";
import { NATIVO, tramo, useAparecer, useBucle, useSalto } from "@/ui/movimiento";
import { color, fuente, radio } from "@/tema";

// El seguimiento de las rentas en 4 pasos, de forma gráfica:
// - MapaFlujo: arriba del Panel, los 4 subpaneles conectados como un solo flujo (se tocan para cambiar).
// - LineaRenta: en cada solicitud, en qué paso va (compacta en las listas, con fechas en el detalle).

// Qué hace la compañía en cada paso (texto bajo el mapa del Panel).
const AYUDA: Record<Paso, string> = {
  0: "Acepta o rechaza cada solicitud. Al aceptarla le escribes al cliente por WhatsApp con su rider. Todavía no aparta equipo.",
  1: "Cuadra los detalles por WhatsApp y marca «Renta confirmada» (ahí se aparta el equipo) o «No se concretó».",
  2: "El equipo está apartado. Cuando vuelva, márcalo como devuelto y queda libre otra vez en tu inventario.",
  3: "Cuenta cómo te fue con cada cliente y si hubo alguna novedad o daño con el equipo.",
};

// ---------------------------------------------------------------- Mapa del Panel
export function MapaFlujo({
  activo,
  cuentas,
  alertas,
  onCambio,
}: {
  activo: Paso;
  cuentas: [number, number, number, number]; // cuántas hay en cada paso
  alertas: [boolean, boolean, boolean, boolean]; // pasos con algo por hacer ya
  onCambio: (p: Paso) => void;
}) {
  const [ancho, setAncho] = useState(0);
  const t = useBucle(2400, 0.6);
  const seg = ancho / 4; // distancia entre el centro de un paso y el siguiente
  const largo = Math.max(0, seg - NODO - 8); // el tramo de línea visible entre dos círculos

  return (
    <View style={estilos.mapa}>
      <View style={estilos.nodos} accessibilityRole="tablist" onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
        {/* Las líneas que unen los pasos, con un punto que corre de uno al siguiente */}
        {ancho > 0
          ? [0, 1, 2].map((k) => (
              <View key={k} pointerEvents="none" style={[estilos.tramo, { left: seg * k + seg / 2 + NODO / 2 + 4, width: largo }]}>
                <Animated.View
                  style={[
                    estilos.chispa,
                    {
                      opacity: tramo(t, [0, 0.12, 0.85, 1], [0, 1, 1, 0]),
                      transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-3, largo - 3] }) }],
                    },
                  ]}
                />
              </View>
            ))
          : null}
        {PASOS.map((p, i) => (
          <NodoMapa
            key={p.corto}
            paso={i as Paso}
            activo={activo === i}
            cuenta={cuentas[i]}
            alerta={alertas[i]}
            onPress={() => {
              if (activo === i) return;
              if (NATIVO) Haptics.selectionAsync().catch(() => {});
              onCambio(i as Paso);
            }}
          />
        ))}
      </View>
      <AyudaPaso key={activo} paso={activo} />
    </View>
  );
}

const NODO = 46;

function NodoMapa({ paso, activo, cuenta, alerta, onPress }: { paso: Paso; activo: boolean; cuenta: number; alerta: boolean; onPress: () => void }) {
  const p = PASOS[paso];
  const salto = useSalto(activo, 0.86);
  const saltoCuenta = useSalto(cuenta, 0.6);
  const latido = useBucle(1600, 0, alerta && !activo);
  return (
    <Pressable
      onPress={onPress}
      style={estilos.columna}
      accessibilityRole="tab"
      accessibilityState={{ selected: activo }}
      accessibilityLabel={`${p.corto}: ${cuenta}${alerta ? ", con pendientes" : ""}`}
    >
      <View>
        {alerta && !activo ? (
          <Animated.View
            pointerEvents="none"
            style={[
              estilos.halo,
              { opacity: tramo(latido, [0, 0.7, 1], [0.45, 0, 0]), transform: [{ scale: tramo(latido, [0, 0.7, 1], [1, 1.45, 1.45]) }] },
            ]}
          />
        ) : null}
        <Animated.View style={[estilos.nodo, activo ? estilos.nodoActivo : null, { transform: [{ scale: salto }] }]}>
          <Icono n={p.icono} tam={21} tinta={activo ? "#FFFFFF" : color.suave} grosor={activo ? 2.1 : 1.8} />
        </Animated.View>
        {cuenta > 0 ? (
          <Animated.View style={[estilos.globo, alerta ? { backgroundColor: color.coral } : activo ? { backgroundColor: color.acento } : null, { transform: [{ scale: saltoCuenta }] }]}>
            <Text style={estilos.globoTexto}>{cuenta}</Text>
          </Animated.View>
        ) : null}
      </View>
      <Text style={[estilos.nombre, activo && estilos.nombreActivo]} numberOfLines={1}>
        {p.corto}
      </Text>
      <View style={[estilos.raya, activo && { backgroundColor: color.tinta }]} />
    </Pressable>
  );
}

function AyudaPaso({ paso }: { paso: Paso }) {
  const v = useAparecer(0, 320);
  return (
    <Animated.View style={[estilos.ayuda, { opacity: v }]}>
      <Texto v="fino" peso={600} tono={color.tinta}>
        Paso {paso + 1} de 4 · {PASOS[paso].titulo}
      </Texto>
      <Texto v="fino">{AYUDA[paso]}</Texto>
    </Animated.View>
  );
}

// ---------------------------------------------------------------- Línea de cada renta
// Cómo se llama cada paso ya hecho (o en el que se cortó) y su fecha.
function etapas(r: ReservaFila, ahora: number) {
  const { paso, cortada } = pasoDe(r);
  const fecha = (iso?: string | null) => (iso ? diaCO(iso) : "");
  const volver = porVolver(r, ahora);
  const nombres = [
    { hecho: "Recibida", ahora: "Por responder", corte: "Rechazada", fecha: fecha(r.creado) },
    { hecho: "Aceptada", ahora: "Negociando", corte: r.estado === "cancelada" ? "Cancelada" : "No se concretó", fecha: fecha(r.aceptada_en) },
    {
      hecho: "Confirmada",
      ahora: volver ? "Por volver" : Date.parse(r.entrega) > ahora ? "Por salir" : "En el show",
      corte: "",
      fecha: fecha(r.cerrada_en),
    },
    { hecho: "Devuelto", ahora: "Devuelto", corte: "", fecha: fecha(r.devuelta_en) },
  ];
  // Una cancelación antes de aceptar se corta en el paso 1.
  if (r.estado === "cancelada" && paso === 0) nombres[0].corte = "Cancelada";
  return { paso, cortada, volver, nombres };
}

// texto: lo que dice la línea compacta, si no es el de la compañía (p. ej. el cliente ve «Esperando respuesta»).
export function LineaRenta({ r, ahora, detalle = false, texto: propio }: { r: ReservaFila; ahora: number; detalle?: boolean; texto?: string }) {
  const { paso, cortada, volver: atrasada, nombres } = etapas(r, ahora);
  // Con un texto propio (el del cliente) no se marca en rojo que el equipo ya debía volver.
  const volver = atrasada && !propio;
  const terminada = r.estado === "completada";
  // La línea se llena (con movimiento) hasta el paso en el que va.
  const llenar = useAparecer(120, 700);
  const avance = paso / 3;

  const estadoDe = (i: number): "hecho" | "ahora" | "corte" | "luego" =>
    i < paso || (i === paso && terminada) ? "hecho" : i === paso ? (cortada ? "corte" : "ahora") : "luego";

  if (!detalle) {
    const actual = nombres[paso];
    const texto = propio ?? (cortada ? actual.corte : terminada ? "Devuelto" : actual.ahora);
    return (
      <View style={estilos.compacta} accessibilityLabel={`Paso ${paso + 1} de 4: ${texto}`}>
        <View style={estilos.pista}>
          <View style={estilos.pistaFondo} />
          <Animated.View
            style={[
              estilos.pistaLlena,
              { backgroundColor: cortada ? color.lineaFuerte : color.acento, transform: [{ scaleX: llenar.interpolate({ inputRange: [0, 1], outputRange: [0, avance] }) }] },
            ]}
          />
          {[0, 1, 2, 3].map((i) => {
            const e = estadoDe(i);
            return (
              <View
                key={i}
                style={[
                  estilos.punto,
                  { left: `${(i / 3) * 100}%` },
                  e === "hecho" && { backgroundColor: color.acento, borderColor: color.acento },
                  e === "ahora" && { backgroundColor: color.superficie, borderColor: volver ? color.mal : color.acento, borderWidth: 3 },
                  e === "corte" && { backgroundColor: color.mal, borderColor: color.mal },
                ]}
              />
            );
          })}
        </View>
        <Texto v="fino" peso={600} tono={cortada || volver ? color.mal : color.tinta} numberOfLines={1} style={{ flexShrink: 1 }}>
          {texto}
          {!propio && !cortada && r.estado === "aceptada" && r.aceptada_en ? <Texto v="fino"> · aceptada {hace(r.aceptada_en, ahora)}</Texto> : null}
        </Texto>
      </View>
    );
  }

  return (
    <View style={estilos.detalle} accessibilityLabel={`Paso ${paso + 1} de 4`}>
      <View style={estilos.detalleLinea}>
        <View style={estilos.detalleFondo} />
        <Animated.View
          style={[estilos.detalleLlena, { backgroundColor: cortada ? color.lineaFuerte : color.acento, transform: [{ scaleX: llenar.interpolate({ inputRange: [0, 1], outputRange: [0, avance] }) }] }]}
        />
      </View>
      {PASOS.map((p, i) => {
        const e = estadoDe(i);
        const n = nombres[i];
        const titulo = e === "hecho" ? n.hecho : e === "ahora" ? n.ahora : e === "corte" ? n.corte : p.titulo;
        return (
          <View key={p.titulo} style={estilos.detalleCol}>
            <PuntoDetalle estado={e} icono={p.icono} alarma={e === "ahora" && volver} />
            <Text style={[estilos.detalleNombre, e === "luego" && { color: color.suave }, e === "corte" && { color: color.mal }]} numberOfLines={1}>
              {titulo}
            </Text>
            <Text style={estilos.detalleFecha} numberOfLines={1}>
              {e === "hecho" || e === "corte" || (e === "ahora" && i === 0) ? n.fecha || " " : " "}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function PuntoDetalle({ estado, icono, alarma }: { estado: "hecho" | "ahora" | "corte" | "luego"; icono: (typeof PASOS)[number]["icono"]; alarma: boolean }) {
  const latido = useBucle(1600, 0, estado === "ahora");
  const fondo = estado === "hecho" ? color.acento : estado === "ahora" ? (alarma ? color.mal : color.tinta) : estado === "corte" ? color.mal : color.superficie;
  return (
    <View>
      {estado === "ahora" ? (
        <Animated.View
          pointerEvents="none"
          style={[
            estilos.detalleHalo,
            { backgroundColor: fondo, opacity: tramo(latido, [0, 0.7, 1], [0.35, 0, 0]), transform: [{ scale: tramo(latido, [0, 0.7, 1], [1, 1.6, 1.6]) }] },
          ]}
        />
      ) : null}
      <View style={[estilos.detallePunto, { backgroundColor: fondo }, estado === "luego" && { borderWidth: 1.5, borderColor: color.lineaFuerte }]}>
        <Icono
          n={estado === "hecho" ? "check" : estado === "corte" ? "cerrar" : icono}
          tam={15}
          tinta={estado === "luego" ? color.suave : "#FFFFFF"}
          grosor={estado === "hecho" || estado === "corte" ? 2.6 : 2}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  mapa: { backgroundColor: color.superficie, borderRadius: radio.lg, borderWidth: 1, borderColor: color.linea, paddingTop: 14, overflow: "hidden" },
  nodos: { flexDirection: "row" },
  columna: { flex: 1, alignItems: "center", gap: 6 },
  nodo: {
    width: NODO,
    height: NODO,
    borderRadius: NODO / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.superficie2,
    borderWidth: 1,
    borderColor: color.linea,
  },
  nodoActivo: { backgroundColor: color.tinta, borderColor: color.tinta },
  halo: { position: "absolute", left: 0, top: 0, width: NODO, height: NODO, borderRadius: NODO / 2, backgroundColor: color.coral },
  globo: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: color.suave,
    borderWidth: 2,
    borderColor: color.superficie,
    alignItems: "center",
    justifyContent: "center",
  },
  globoTexto: { fontFamily: fuente[700], fontSize: 10.5, color: "#FFFFFF" },
  nombre: { fontFamily: fuente[500], fontSize: 12.5, color: color.suave },
  nombreActivo: { fontFamily: fuente[700], color: color.tinta },
  raya: { alignSelf: "stretch", height: 2.5, marginHorizontal: 10, borderRadius: 2, backgroundColor: "transparent" },
  tramo: { position: "absolute", top: NODO / 2 - 1, height: 2, borderRadius: 1, backgroundColor: color.lineaFuerte },
  chispa: { position: "absolute", top: -2, left: 0, width: 6, height: 6, borderRadius: 3, backgroundColor: color.acento },
  ayuda: { gap: 2, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: color.superficie2, borderTopWidth: 1, borderTopColor: color.linea },

  compacta: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 },
  pista: { width: 74, height: 12, justifyContent: "center", marginHorizontal: 5 },
  pistaFondo: { position: "absolute", left: 0, right: 0, height: 2, borderRadius: 1, backgroundColor: color.linea },
  pistaLlena: { position: "absolute", left: 0, right: 0, height: 2, borderRadius: 1, transformOrigin: "left" },
  punto: {
    position: "absolute",
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    backgroundColor: color.superficie,
    borderWidth: 1.5,
    borderColor: color.lineaFuerte,
  },

  detalle: { flexDirection: "row", paddingVertical: 4 },
  detalleLinea: { position: "absolute", top: 4 + 15, left: "12.5%", right: "12.5%", height: 2 },
  detalleFondo: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 1, backgroundColor: color.linea },
  detalleLlena: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 1, transformOrigin: "left" },
  detalleCol: { flex: 1, alignItems: "center", gap: 4 },
  detallePunto: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  detalleHalo: { position: "absolute", left: 0, top: 0, width: 30, height: 30, borderRadius: 15 },
  detalleNombre: { fontFamily: fuente[600], fontSize: 12.5, color: color.tinta, marginTop: 2 },
  detalleFecha: { fontFamily: fuente[400], fontSize: 11.5, color: color.suave },
});
