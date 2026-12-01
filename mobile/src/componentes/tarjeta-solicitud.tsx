import { useEffect, useState, type ReactNode } from "react";
import { Alert, Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { aceptarSolicitud, cerrarNegociacion, clienteConfirmar, escribirAlCliente, marcarDevuelta, rechazarSolicitud } from "@/lib/flujo";
import { diaCO, fechaCO, pesos, plural, rangoDiasCO } from "@/lib/formato";
import { perfilDeSolicitud, type PerfilCliente } from "@/lib/perfil";
import { ESTADOS_RESERVA, pasoDe, porVolver, RENTADA, referencia, type Paso, type ReservaFila } from "@/lib/reservas";
import { mensajeError, supabase } from "@/lib/supabase";
import { usePreguntar } from "@/lib/chat";
import { compartirCotizacion, cotizacionDeSolicitud } from "@/lib/cotizacion";
import { Aviso, Boton, Campo, Etiqueta, Fila, Texto } from "@/ui/base";
import { Estrellas, Icono, IconoWhatsApp } from "@/ui/iconos";
import { Aparece, usePresion } from "@/ui/movimiento";
import { Ventana } from "@/ui/ventana";
import { color, fuente, radio, sombra } from "@/tema";
import { CalificarCliente } from "./calificar-cliente";
import { LineaRenta } from "./flujo-renta";
import { TarjetaPerfil } from "./perfil-cliente";

export type MiResena = { estrellas: number; comentario: string | null };

// Lo que pasó después de una acción: a qué paso avanzó la solicitud, un aviso para mostrar y si
// la ventana del detalle debe seguir abierta (p. ej. para calificar después de «Hubo una novedad»).
export type Cambio = { paso?: Paso; aviso?: string; seguir?: boolean };

// Pregunta antes de algo que no se puede deshacer (en la web del computador usa confirm).
function confirmar(titulo: string, texto: string, accion: string, si: () => void) {
  if (Platform.OS === "web") {
    if (window.confirm(`${titulo}\n\n${texto}`)) si();
    return;
  }
  Alert.alert(titulo, texto, [
    { text: "No", style: "cancel" },
    { text: accion, style: "destructive", onPress: si },
  ]);
}

// Una solicitud vista por el cliente (tarjeta en Mis solicitudes) o por la compañía (dentro de la
// ventana que se abre desde el Panel). BETA: precio de referencia, sin cobros de ENRENTA.
export function TarjetaSolicitud({
  r,
  vista,
  resena = null,
  ahora,
  novedad = false,
  onCambio,
}: {
  r: ReservaFila;
  vista: "cliente" | "compania";
  resena?: MiResena | null;
  ahora: number;
  novedad?: boolean; // la compañía llega desde «Hubo una novedad»: abre la calificación en «Algo pasó»
  onCambio: (c?: Cambio) => void; // recargar la lista después de una acción
}) {
  return vista === "cliente" ? (
    <SolicitudCliente r={r} resena={resena} ahora={ahora} onCambio={onCambio} />
  ) : (
    <SolicitudCompania r={r} ahora={ahora} novedad={novedad} onCambio={onCambio} />
  );
}

// La cotización formal en PDF (la misma que en la web), siempre disponible en la solicitud.
async function bajarCotizacion(r: ReservaFila) {
  return compartirCotizacion(cotizacionDeSolicitud(r));
}

// ---------------------------------------------------------------- Vista del cliente
// En la tarjeta, solo lo importante: compañía, precio, fechas, show, equipos, en qué paso va y la
// acción que toca (decir si se concretó o calificar). Al tocarla se abre el detalle con lo demás:
// los 4 pasos con fechas, logística, desglose, conversar, cotización en PDF y cancelar.
function SolicitudCliente({ r, resena, ahora, onCambio }: { r: ReservaFila; resena: MiResena | null; ahora: number; onCambio: (c?: Cambio) => void }) {
  const [abierta, setAbierta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const chat = usePreguntar();
  const { escala, onPressIn, onPressOut } = usePresion(0.98);

  const compania = r.companias?.nombre ?? "Compañía";
  const { cortada } = pasoDe(r);
  const futura = Date.parse(r.entrega) > ahora;
  const enCurso = ["pendiente", "aceptada", "confirmada"].includes(r.estado);
  const puedeCalificar = !futura && RENTADA.includes(r.estado);
  const motivo = ["rechazada", "no_concretada"].includes(r.estado) ? r.motivo_rechazo : null;

  async function bajarPDF() {
    setOcupado(true);
    setError(await bajarCotizacion(r));
    setOcupado(false);
  }

  // Conversar con la compañía por el chat interno: se cierra el detalle para que se vea la conversación.
  function conversar() {
    setAbierta(false);
    void chat.preguntar(r.compania_id, compania, `Hola, te escribo por la solicitud ${r.codigo}: `);
  }

  function cancelar() {
    confirmar("¿Cancelar la solicitud?", `Se quitará de las solicitudes activas de ${compania} y quedará en tu historial como cancelada (${r.codigo}).`, "Cancelar solicitud", async () => {
      setOcupado(true);
      const { error: e } = await supabase.rpc("cancelar_reserva", { p_id: r.id });
      setOcupado(false);
      if (e) return setError(mensajeError(e, "No pudimos cancelar. Intenta de nuevo."));
      setAbierta(false);
      onCambio();
    });
  }

  // La acción que toca, al pie de la tarjeta. La calificación se pide en la tarjeta cuando el equipo ya
  // volvió (o ya debía volver); mientras está en el show se puede calificar desde el detalle.
  const pie =
    r.estado === "aceptada" && !r.cliente_confirma ? (
      <View style={[estilos.pie, estilos.pieAccion]}>
        <ConfirmarCliente r={r} onListo={() => onCambio()} />
      </View>
    ) : puedeCalificar && (r.estado === "completada" || Date.parse(r.recogida) <= ahora || resena) ? (
      <View style={[estilos.pie, !resena && estilos.pieAccion]}>
        <Calificar reservaId={r.id} compania={compania} inicial={resena} onListo={onCambio} />
      </View>
    ) : null;

  return (
    <>
      <Aparece>
        <Animated.View style={[estilos.tarjeta, { transform: [{ scale: escala }] }]}>
          <Pressable
            onPress={() => setAbierta(true)}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            style={estilos.cuerpo}
            accessibilityRole="button"
            accessibilityLabel={`Ver el detalle de la solicitud a ${compania}`}
          >
            <View style={estilos.fila}>
              <Texto peso={600} numberOfLines={1} style={{ flex: 1, fontSize: 17 }}>
                {compania}
              </Texto>
              <Texto peso={700} tono={cortada ? color.suave : color.tinta} style={{ fontSize: 17 }}>
                {pesos(referencia(r))}
              </Texto>
            </View>
            <View style={estilos.fila}>
              <Texto v="fino" numberOfLines={1} style={{ flex: 1 }}>
                {rangoDiasCO(r.entrega, r.recogida)} · {r.lugar_nombre}
              </Texto>
              <Texto v="fino" style={{ fontSize: 12 }}>
                referencia
              </Texto>
            </View>
            <View style={{ marginTop: 6 }}>
              <ListaEquipos r={r} lineas={2} />
            </View>
            {motivo ? (
              <Texto v="fino" numberOfLines={2} style={estilos.nota}>
                «{motivo}»
              </Texto>
            ) : null}
            <View style={[estilos.fila, { marginTop: 6 }]}>
              <View style={{ flex: 1 }}>
                <LineaRenta r={r} ahora={ahora} texto={estadoCliente(r, ahora)} />
              </View>
              <View style={estilos.ver}>
                <Texto v="fino" peso={600} tono={color.acento}>
                  Detalle
                </Texto>
                <Icono n="flecha" tam={14} tinta={color.acento} grosor={2.2} />
              </View>
            </View>
          </Pressable>
          {chat.error && !abierta ? (
            <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
              <Aviso tono="mal" texto={chat.error} />
            </View>
          ) : null}
          {pie}
        </Animated.View>
      </Aparece>

      {abierta ? (
        <Ventana visible onCerrar={() => setAbierta(false)} titulo={compania} sub={`${r.codigo} · enviada el ${diaCO(r.creado)}`}>
          {/* En qué paso va y qué sigue */}
          <View style={{ gap: 10 }}>
            <LineaRenta r={r} ahora={ahora} detalle />
            <View style={estilos.sigue}>
              <Texto v="fino" tono={color.tinta}>
                {queSigueCliente(r, ahora)}
              </Texto>
            </View>
          </View>
          {r.estado === "aceptada" ? (
            <View style={[estilos.caja, r.cliente_confirma ? { backgroundColor: color.okSuave } : null]}>
              <ConfirmarCliente r={r} onListo={() => onCambio()} />
            </View>
          ) : null}
          {puedeCalificar ? (
            <View style={estilos.caja}>
              <Calificar reservaId={r.id} compania={compania} inicial={resena} onListo={onCambio} />
            </View>
          ) : null}

          <View style={estilos.sep} />
          <Seccion titulo="Equipos">
            <ListaEquipos r={r} />
          </Seccion>

          <View style={estilos.sep} />
          <Seccion titulo="Cuándo y dónde">
            {r.modalidad === "entrega" ? (
              <>
                <Dato icono="camion" texto={`Te lo llevan el ${fechaCO(r.entrega)}`} />
                <Dato icono="reloj" texto={`Lo recogen el ${fechaCO(r.recogida)}`} />
                <Dato icono="lugar" texto={r.lugar_nombre} sub={r.lugar_direccion} />
              </>
            ) : (
              <>
                <Dato icono="bodega" texto={`Lo retiras el ${fechaCO(r.entrega)}`} sub={[r.companias?.direccion_bodega, r.companias?.horario_bodega].filter(Boolean).join(" · ")} />
                <Dato icono="reloj" texto={`Lo devuelves el ${fechaCO(r.recogida)}`} />
                <Dato icono="lugar" texto={`Show en ${r.lugar_nombre}`} />
              </>
            )}
            {r.con_tecnico ? <Dato icono="persona" texto="Con técnico" /> : null}
            {r.nota ? <Texto style={estilos.nota}>“{r.nota}”</Texto> : null}
            {motivo ? <Texto style={estilos.nota}>Motivo: {motivo}</Texto> : null}
          </Seccion>

          <View style={estilos.sep} />
          <View style={{ gap: 6 }}>
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}>
                <Texto peso={600}>Total de referencia</Texto>
                <Texto v="fino">El valor final lo acuerdas con la compañía</Texto>
              </View>
              <Texto peso={700} style={{ fontSize: 20 }}>
                {pesos(referencia(r))}
              </Texto>
            </View>
            <View>
              <Fila izq={`Alquiler (${plural(r.dias, "día", "días")})`} der={pesos(r.alquiler)} />
              <Fila izq="Transporte" der={r.modalidad === "retiro" ? "Retiro en bodega" : pesos(r.transporte)} />
              {Number(r.tecnico) > 0 ? <Fila izq="Técnico" der={pesos(r.tecnico)} /> : null}
            </View>
          </View>

          <View style={estilos.sep} />
          {error ? <Aviso tono="mal" texto={error} /> : null}
          <View style={{ gap: 8 }}>
            {enCurso ? (
              <Boton titulo="Conversar con la compañía" bloque icono={<Icono n="chat" tam={18} tinta="#FFFFFF" grosor={2} />} onPress={conversar} />
            ) : null}
            <Boton
              titulo="Cotización en PDF"
              tipo="secundario"
              bloque
              icono={<Icono n="compartir" tam={18} tinta={color.tinta} grosor={2} />}
              cargando={ocupado}
              onPress={bajarPDF}
            />
            {futura && enCurso ? <Boton titulo="Cancelar solicitud" tipo="peligro" bloque deshabilitado={ocupado} onPress={cancelar} /> : null}
          </View>
        </Ventana>
      ) : null}
    </>
  );
}

// Los equipos de la solicitud: «2× Micrófono · 1× Consola».
function ListaEquipos({ r, lineas }: { r: ReservaFila; lineas?: number }) {
  return (
    <Texto numberOfLines={lineas} style={{ fontSize: 14.5, lineHeight: 21 }}>
      {r.reserva_items.map((i, k) => (
        <Text key={k}>
          {k ? <Text style={{ color: color.lineaFuerte }}>{"  ·  "}</Text> : null}
          <Text style={{ fontFamily: fuente[600], color: color.acento }}>{i.cantidad}×</Text> {i.nombre}
        </Text>
      ))}
    </Texto>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Texto v="etiqueta">{titulo}</Texto>
      {children}
    </View>
  );
}

function Dato({ icono, texto, sub }: { icono: "camion" | "reloj" | "lugar" | "bodega" | "persona"; texto: string; sub?: string | null }) {
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <View style={{ paddingTop: 1 }}>
        <Icono n={icono} tam={18} tinta={color.suave} />
      </View>
      <View style={{ flex: 1 }}>
        <Texto style={{ fontSize: 14.5, lineHeight: 20 }}>{texto}</Texto>
        {sub ? <Texto v="fino">{sub}</Texto> : null}
      </View>
    </View>
  );
}

// En qué va la solicitud, dicho corto para el cliente (en la tarjeta, junto a la línea de 4 pasos).
// Si se cortó (rechazada, no se concretó, cancelada) se usa el texto de la línea.
function estadoCliente(r: ReservaFila, ahora: number) {
  switch (r.estado) {
    case "pendiente":
      return "Esperando respuesta";
    case "aceptada":
      return r.cliente_confirma ? "Falta que confirme" : "En negociación";
    case "confirmada":
    case "en_curso":
      return Date.parse(r.entrega) > ahora ? "Equipo apartado" : Date.parse(r.recogida) > ahora ? "Equipo en tu show" : "Por devolver";
    case "completada":
      return "Equipo devuelto";
    default:
      return undefined;
  }
}

// ---------------------------------------------------------------- Vista de la compañía
function SolicitudCompania({ r, ahora, novedad, onCambio }: { r: ReservaFila; ahora: number; novedad: boolean; onCambio: (c?: Cambio) => void }) {
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [perfil, setPerfil] = useState<PerfilCliente | null>(null);

  // La compañía ve el perfil de quien le hizo la solicitud (si falta el SQL 0010, solo el nombre).
  useEffect(() => {
    let vivo = true;
    void perfilDeSolicitud(r.id).then((p) => {
      if (vivo) setPerfil(p);
    });
    return () => {
      vivo = false;
    };
  }, [r.id]);

  async function bajarPDF() {
    setOcupado(true);
    setError(await bajarCotizacion(r));
    setOcupado(false);
  }

  const logistica =
    (r.modalidad === "entrega"
      ? `Entrega en ${r.lugar_nombre} el ${fechaCO(r.entrega)} · recogida ${fechaCO(r.recogida)}`
      : `Retiro en bodega${r.companias?.direccion_bodega ? ` (${r.companias.direccion_bodega})` : ""} el ${fechaCO(r.entrega)} · devolución ${fechaCO(r.recogida)}`) +
    (r.con_tecnico ? " · con técnico" : "");

  return <DetalleCompania r={r} perfil={perfil} ahora={ahora} novedad={novedad} logistica={logistica} ocupado={ocupado} error={error} bajarPDF={bajarPDF} onCambio={onCambio} />;
}

// La solicitud vista por la compañía (dentro de la ventana que se abre desde el Panel): sin cajas dentro
// de cajas, solo secciones separadas por líneas: en qué paso va, cliente, pedido, total y lo que puede hacer.
function DetalleCompania({
  r,
  perfil,
  ahora,
  novedad,
  logistica,
  ocupado,
  error,
  bajarPDF,
  onCambio,
}: {
  r: ReservaFila;
  perfil: PerfilCliente | null;
  ahora: number;
  novedad: boolean;
  logistica: string;
  ocupado: boolean;
  error: string;
  bajarPDF: () => void;
  onCambio: (c?: Cambio) => void;
}) {
  const [detalle, setDetalle] = useState(false);
  const est = ESTADOS_RESERVA[r.estado] ?? { texto: r.estado, tono: "" as const };
  const km = r.distancia_km !== null ? ` · a ${String(Math.round(Number(r.distancia_km) * 10) / 10).replace(".", ",")} km de tu bodega` : "";
  const atrasada = porVolver(r, ahora);
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Etiqueta texto={est.texto} tono={est.tono} />
        <Texto v="fino" style={{ flex: 1 }} numberOfLines={1}>
          Enviada el {fechaCO(r.creado)}
        </Texto>
      </View>

      {/* En qué paso va y qué sigue */}
      <View style={{ gap: 10 }}>
        <LineaRenta r={r} ahora={ahora} detalle />
        <View style={[estilos.sigue, atrasada && { backgroundColor: color.malSuave }]}>
          <Texto v="fino" tono={atrasada ? color.mal : color.tinta}>
            {queSigueCompania(r, ahora)}
          </Texto>
        </View>
      </View>

      {perfil ? (
        <TarjetaPerfil p={perfil} />
      ) : (
        <Texto peso={600} style={{ fontSize: 17 }}>
          {r.cliente_nombre || "Cliente"}
        </Texto>
      )}

      <View style={estilos.sep} />

      <View style={{ gap: 6 }}>
        <Texto v="etiqueta">Pedido</Texto>
        {r.reserva_items.map((i, k) => (
          <Texto key={k}>
            <Texto peso={600} tono={color.acento}>
              {i.cantidad}×
            </Texto>{" "}
            {i.nombre}
          </Texto>
        ))}
        <Texto v="fino" style={{ marginTop: 2 }}>
          {r.lugar_nombre}
          {km}
        </Texto>
        <Texto v="fino">{logistica}</Texto>
        {r.nota ? <Texto style={estilos.nota}>“{r.nota}”</Texto> : null}
        {["rechazada", "no_concretada"].includes(r.estado) && r.motivo_rechazo ? <Texto style={estilos.nota}>Motivo: {r.motivo_rechazo}</Texto> : null}
      </View>

      <View style={estilos.sep} />

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Texto peso={600}>Total de referencia</Texto>
            <Texto v="fino">{plural(r.dias, "día", "días")} · sin comisión de ENRENTA</Texto>
          </View>
          <Texto peso={700} style={{ fontSize: 20 }}>
            {pesos(referencia(r))}
          </Texto>
        </View>
        <Pressable onPress={() => setDetalle(!detalle)} accessibilityRole="button" style={{ paddingVertical: 2 }}>
          <Texto v="fino" peso={600} tono={color.acento}>
            {detalle ? "Ocultar desglose" : "Ver desglose"}
          </Texto>
        </Pressable>
        {detalle ? (
          <View style={{ gap: 2 }}>
            <Fila izq={`Alquiler (${plural(r.dias, "día", "días")})`} der={pesos(r.alquiler)} />
            <Fila izq="Transporte" der={r.modalidad === "retiro" ? "Retiro en bodega" : pesos(r.transporte)} />
            {Number(r.tecnico) > 0 ? <Fila izq="Técnico" der={pesos(r.tecnico)} /> : null}
          </View>
        ) : null}
      </View>

      <View style={estilos.sep} />

      {error ? <Aviso tono="mal" texto={error} /> : null}
      <View style={{ gap: 8 }}>
        {r.estado === "pendiente" ? (
          <PasoSolicitud r={r} onCambio={onCambio} />
        ) : r.estado === "aceptada" ? (
          <PasoNegociacion r={r} onCambio={onCambio} />
        ) : r.estado === "confirmada" || r.estado === "en_curso" ? (
          <PasoRentado r={r} ahora={ahora} onCambio={onCambio} />
        ) : r.estado === "completada" ? (
          <CalificarCliente reservaId={r.id} nombre={perfil?.nombre || r.cliente_nombre || ""} conNovedad={novedad} onListo={() => onCambio()} />
        ) : null}
        <Boton
          titulo="Descargar cotización en PDF"
          tipo={r.estado === "pendiente" || r.estado === "completada" ? "enlace" : "secundario"}
          bloque
          deshabilitado={ocupado}
          onPress={bajarPDF}
        />
      </View>
    </View>
  );
}

// Qué sigue en esta renta, dicho para la compañía.
function queSigueCompania(r: ReservaFila, ahora: number) {
  switch (r.estado) {
    case "pendiente":
      return "Acepta o rechaza esta solicitud. Al aceptarla se abre WhatsApp con el resumen del rider para el cliente. Todavía no aparta equipo.";
    case "aceptada":
      return r.cliente_confirma
        ? "El cliente dice que la renta sí se concretó. Márcala como «Renta confirmada» para apartar el equipo en tu inventario."
        : "Cuadra los detalles por WhatsApp y marca si la renta se concretó. El equipo todavía no está apartado: se aparta cuando confirmes la renta.";
    case "confirmada":
    case "en_curso":
      if (porVolver(r, ahora)) return `Debía volver el ${diaCO(r.recogida)}. Márcalo como devuelto para que el equipo quede libre en tu inventario.`;
      return Date.parse(r.entrega) > ahora
        ? `El equipo quedó apartado en tu inventario. Sale el ${fechaCO(r.entrega)}.`
        : `El equipo está en el show. Vuelve el ${fechaCO(r.recogida)}.`;
    case "completada":
      return "El equipo volvió y quedó libre en tu inventario. Cuenta cómo te fue con el cliente y si hubo alguna novedad.";
    case "rechazada":
      return "Rechazaste esta solicitud.";
    case "no_concretada":
      return r.cliente_confirma === false ? "El cliente indicó que la renta no se concretó. El equipo sigue libre." : "Esta renta no se concretó. El equipo sigue libre.";
    case "cancelada":
      return "El cliente canceló esta solicitud.";
    default:
      return "";
  }
}

// Qué sigue en esta renta, dicho para el cliente.
function queSigueCliente(r: ReservaFila, ahora: number) {
  switch (r.estado) {
    case "pendiente":
      return "La compañía está revisando tu solicitud. Si la acepta, te escribe por WhatsApp con el resumen.";
    case "aceptada":
      return r.cliente_confirma
        ? "Solo falta que la compañía confirme la renta."
        : "¡La compañía aceptó! Te escribe por WhatsApp para cuadrar los detalles. El equipo queda apartado cuando confirme la renta.";
    case "confirmada":
    case "en_curso":
      return Date.parse(r.entrega) > ahora ? "Renta confirmada: el equipo está apartado para ti." : "Renta confirmada: el equipo está contigo.";
    case "completada":
      return "El equipo volvió a la bodega. ¡Gracias por rentar! Califica a la compañía.";
    case "rechazada":
      return "La compañía no pudo atender esta solicitud. Busca otra compañía con equipo libre.";
    case "no_concretada":
      return r.cliente_confirma === false ? "Le contaste a la compañía que la renta no se concretó." : "Esta renta no se concretó.";
    case "cancelada":
      return "Cancelaste esta solicitud.";
    default:
      return "";
  }
}

// El cliente califica a la compañía (de 1 a 5 estrellas y un comentario opcional). Sin reseña, las
// estrellas se tocan de una vez; al tocar una se abre el comentario para guardar.
function Calificar({
  reservaId,
  compania,
  inicial,
  onListo,
}: {
  reservaId: string;
  compania: string;
  inicial: MiResena | null;
  onListo: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [estrellas, setEstrellas] = useState(inicial?.estrellas ?? 0);
  const [comentario, setComentario] = useState(inicial?.comentario ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function enviar() {
    if (estrellas < 1) return setError("Elige de 1 a 5 estrellas.");
    setOcupado(true);
    setError("");
    const { error: e } = await supabase.rpc("dejar_resena", {
      p_reserva: reservaId,
      p_estrellas: estrellas,
      p_comentario: comentario.trim() || null,
    });
    setOcupado(false);
    if (e) return setError(mensajeError(e, "No pudimos guardar tu reseña. Intenta de nuevo."));
    setAbierto(false);
    onListo();
  }

  if (!abierto && inicial) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Texto v="fino">Tu reseña</Texto>
        <Estrellas valor={inicial.estrellas} tam={15} />
        <View style={{ flex: 1 }} />
        <Boton titulo="Editar" tipo="enlace" onPress={() => setAbierto(true)} />
      </View>
    );
  }

  const estrellasTocables = (tam: number) => (
    <View style={{ flexDirection: "row", gap: tam > 30 ? 6 : 2 }} accessibilityRole="radiogroup">
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={() => {
            setEstrellas(n);
            setError("");
            setAbierto(true);
          }}
          accessibilityRole="radio"
          accessibilityLabel={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
          accessibilityState={{ selected: estrellas === n }}
          hitSlop={4}
        >
          <Text style={{ fontSize: tam, lineHeight: tam * 1.15, color: n <= estrellas ? "#F0A52A" : "#BAC1D4" }}>★</Text>
        </Pressable>
      ))}
    </View>
  );

  if (!abierto) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Texto peso={600}>¿Cómo te fue?</Texto>
          <Texto v="fino">Califica a la compañía</Texto>
        </View>
        {estrellasTocables(26)}
      </View>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <Texto peso={600}>¿Cómo te fue con {compania}?</Texto>
      {estrellasTocables(34)}
      <Campo etiqueta="Comentario (opcional)" multiline value={comentario} onChangeText={(v) => setComentario(v.slice(0, 600))} placeholder="¿El equipo llegó a tiempo y en buen estado?" />
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Boton titulo="Guardar reseña" chico cargando={ocupado} onPress={enviar} />
        <Boton
          titulo="Cancelar"
          tipo="enlace"
          onPress={() => {
            setAbierto(false);
            setEstrellas(inicial?.estrellas ?? 0);
            setError("");
          }}
        />
      </View>
    </View>
  );
}

// Paso 2 visto por el cliente: cuenta si la renta se concretó. «Sí» le llega a la compañía (que es la
// que confirma y aparta el equipo); «No» cierra la negociación.
function ConfirmarCliente({ r, onListo }: { r: ReservaFila; onListo: () => void }) {
  const [ocupado, setOcupado] = useState<"" | "si" | "no">("");
  const [error, setError] = useState("");
  const compania = r.companias?.nombre ?? "la compañía";

  async function responder(si: boolean) {
    setOcupado(si ? "si" : "no");
    setError("");
    const e = await clienteConfirmar(r, si);
    setOcupado("");
    if (e) return setError(e);
    onListo();
  }

  if (r.cliente_confirma) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Icono n="check" tam={18} tinta={color.ok} grosor={2.4} />
        <Texto v="fino" tono={color.tinta} style={{ flex: 1 }}>
          Le contaste a {compania} que la renta sí se concretó. Falta que la confirme para apartar el equipo.
        </Texto>
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <Texto peso={600}>¿Se concretó la renta?</Texto>
        <Texto v="fino">Cuéntanos cuando se pongan de acuerdo por WhatsApp.</Texto>
      </View>
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Boton
          titulo="No se concretó"
          tipo="secundario"
          chico
          cargando={ocupado === "no"}
          deshabilitado={ocupado === "si"}
          style={{ flex: 1 }}
          onPress={() => confirmar("¿La renta no se concretó?", `La solicitud ${r.codigo} se cerrará y ${compania} lo verá en su Panel.`, "No se concretó", () => responder(false))}
        />
        <Boton titulo="Sí, se concretó" chico cargando={ocupado === "si"} deshabilitado={ocupado === "no"} style={{ flex: 1 }} onPress={() => responder(true)} />
      </View>
    </View>
  );
}

// Paso 1 · Aceptar (abre WhatsApp con el resumen) o rechazar con un motivo.
function PasoSolicitud({ r, onCambio }: { r: ReservaFila; onCambio: (c?: Cambio) => void }) {
  const [rechazar, setRechazar] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function aceptar() {
    setOcupado(true);
    setError("");
    const res = await aceptarSolicitud(r);
    setOcupado(false);
    if (res.error) return setError(res.error);
    onCambio({ paso: 1, aviso: res.aviso });
  }
  async function noAceptar() {
    setOcupado(true);
    setError("");
    const e = await rechazarSolicitud(r, motivo);
    setOcupado(false);
    if (e) return setError(e);
    onCambio();
  }

  if (rechazar) {
    return (
      <View style={{ gap: 10 }}>
        <Campo etiqueta="Motivo (opcional, lo ve el cliente)" value={motivo} onChangeText={setMotivo} placeholder="Ej.: No tenemos disponibilidad ese día" />
        {error ? <Aviso tono="mal" texto={error} /> : null}
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Boton titulo="Rechazar solicitud" tipo="peligro" cargando={ocupado} onPress={noAceptar} />
          <Boton titulo="Volver" tipo="enlace" onPress={() => setRechazar(false)} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <Boton titulo="Aceptar y escribir por WhatsApp" tipo="whatsapp" bloque cargando={ocupado} icono={<IconoWhatsApp tam={18} />} onPress={aceptar} />
      <Boton titulo="Rechazar" tipo="secundario" bloque deshabilitado={ocupado} onPress={() => setRechazar(true)} />
    </View>
  );
}

// Paso 2 · «Renta confirmada» (aparta el equipo) o «No se concretó», y volver a escribir por WhatsApp.
function PasoNegociacion({ r, onCambio }: { r: ReservaFila; onCambio: (c?: Cambio) => void }) {
  const [noConcreto, setNoConcreto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState<"" | "wa" | "si" | "no">("");
  const [error, setError] = useState("");

  async function cerrar(rentada: boolean) {
    setOcupado(rentada ? "si" : "no");
    setError("");
    const e = await cerrarNegociacion(r, rentada, motivo);
    setOcupado("");
    if (e) return setError(e);
    onCambio(rentada ? { paso: 2, aviso: "El equipo quedó apartado en tu inventario." } : undefined);
  }
  async function whatsapp() {
    setOcupado("wa");
    setError(await escribirAlCliente(r));
    setOcupado("");
  }

  if (noConcreto) {
    return (
      <View style={{ gap: 10 }}>
        <Campo etiqueta="Motivo (opcional, lo ve el cliente)" value={motivo} onChangeText={setMotivo} placeholder="Ej.: El cliente consiguió otro proveedor" />
        {error ? <Aviso tono="mal" texto={error} /> : null}
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Boton titulo="Marcar como no concretada" tipo="peligro" cargando={ocupado === "no"} onPress={() => cerrar(false)} />
          <Boton titulo="Volver" tipo="enlace" onPress={() => setNoConcreto(false)} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <Boton titulo="Renta confirmada" bloque cargando={ocupado === "si"} deshabilitado={ocupado === "wa"} onPress={() => cerrar(true)} />
      <Boton titulo="No se concretó" tipo="secundario" bloque deshabilitado={ocupado !== ""} onPress={() => setNoConcreto(true)} />
      <Boton titulo="Escribirle por WhatsApp" tipo="whatsapp" bloque cargando={ocupado === "wa"} icono={<IconoWhatsApp tam={18} />} onPress={whatsapp} />
    </View>
  );
}

// Paso 3 · El equipo volvió (sin novedades, o con una novedad que se cuenta en la calificación).
function PasoRentado({ r, ahora, onCambio }: { r: ReservaFila; ahora: number; onCambio: (c?: Cambio) => void }) {
  const [ocupado, setOcupado] = useState<"" | "bien" | "novedad">("");
  const [error, setError] = useState("");

  async function devuelta(conNovedad: boolean) {
    setOcupado(conNovedad ? "novedad" : "bien");
    setError("");
    const e = await marcarDevuelta(r);
    setOcupado("");
    if (e) return setError(e);
    // Con una novedad, la ventana sigue abierta para calificar al cliente y contar qué pasó.
    onCambio({ paso: 3, seguir: conNovedad, aviso: conNovedad ? "Cuenta qué pasó con el equipo." : "El equipo quedó libre en tu inventario." });
  }

  if (Date.parse(r.entrega) > ahora) return null; // todavía no ha salido
  return (
    <View style={{ gap: 8 }}>
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <Boton titulo="Volvió sin novedades" bloque cargando={ocupado === "bien"} deshabilitado={ocupado === "novedad"} onPress={() => devuelta(false)} />
      <Boton
        titulo="Volvió con una novedad o daño"
        tipo="secundario"
        bloque
        cargando={ocupado === "novedad"}
        deshabilitado={ocupado === "bien"}
        onPress={() => devuelta(true)}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  // Tarjeta del cliente (sin overflow: hidden, que en el iPhone corta la sombra)
  tarjeta: { backgroundColor: color.superficie, borderRadius: radio.lg, ...sombra },
  cuerpo: { padding: 16, gap: 4 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10 },
  ver: { flexDirection: "row", alignItems: "center", gap: 2 },
  pie: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: color.linea,
    borderBottomLeftRadius: radio.lg,
    borderBottomRightRadius: radio.lg,
  },
  pieAccion: { backgroundColor: color.acentoSuave, borderTopColor: "transparent" },
  caja: { backgroundColor: color.acentoSuave, borderRadius: radio.md, padding: 14 },
  // Comunes
  sep: { height: 1, backgroundColor: color.linea },
  nota: { fontStyle: "italic", color: color.suave, fontSize: 14 },
  sigue: { backgroundColor: color.superficie2, borderRadius: radio.md, padding: 12 },
});
