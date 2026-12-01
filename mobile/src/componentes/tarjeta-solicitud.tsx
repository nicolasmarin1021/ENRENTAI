import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { aceptarSolicitud, cerrarNegociacion, clienteConfirmar, escribirAlCliente, marcarDevuelta, rechazarSolicitud } from "@/lib/flujo";
import { diaCO, fechaCO, pesos, plural, rangoCO } from "@/lib/formato";
import { perfilDeSolicitud, type PerfilCliente } from "@/lib/perfil";
import { ESTADOS_RESERVA, porVolver, RENTADA, referencia, type Paso, type ReservaFila } from "@/lib/reservas";
import { mensajeError, supabase } from "@/lib/supabase";
import { usePreguntar } from "@/lib/chat";
import { compartirCotizacion, cotizacionDeSolicitud } from "@/lib/cotizacion";
import { Aviso, Boton, Campo, Etiqueta, Fila, Tarjeta, Texto } from "@/ui/base";
import { Estrellas, Icono, IconoWhatsApp } from "@/ui/iconos";
import { color, fuente, radio } from "@/tema";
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

// Una solicitud vista por el cliente o por la compañía (BETA: precio de referencia, sin cobros de ENRENTA).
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
  const [detalle, setDetalle] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [perfil, setPerfil] = useState<PerfilCliente | null>(null);

  // La compañía ve el perfil de quien le hizo la solicitud (si falta el SQL 0010, solo el nombre).
  useEffect(() => {
    if (vista !== "compania") return;
    let vivo = true;
    void perfilDeSolicitud(r.id).then((p) => {
      if (vivo) setPerfil(p);
    });
    return () => {
      vivo = false;
    };
  }, [r.id, vista]);
  const est = ESTADOS_RESERVA[r.estado] ?? { texto: r.estado, tono: "" as const };
  const futura = Date.parse(r.entrega) > ahora;
  const puedeCalificar = vista === "cliente" && !futura && RENTADA.includes(r.estado);
  const abierta = ["pendiente", "aceptada", "confirmada"].includes(r.estado);
  const logistica =
    (r.modalidad === "entrega"
      ? `Entrega en ${r.lugar_nombre} el ${fechaCO(r.entrega)} · recogida ${fechaCO(r.recogida)}`
      : `Retiro en bodega${r.companias?.direccion_bodega ? ` (${r.companias.direccion_bodega})` : ""} el ${fechaCO(r.entrega)} · devolución ${fechaCO(r.recogida)}`) +
    (r.con_tecnico ? " · con técnico" : "");

  // La cotización formal en PDF (la misma que en la web), siempre disponible en la solicitud.
  async function bajarPDF() {
    setOcupado(true);
    setError(await compartirCotizacion(cotizacionDeSolicitud(r)));
    setOcupado(false);
  }

  // Conversar con el proveedor por el chat interno de ENRENTA.
  const chat = usePreguntar();
  const conversar = () => chat.preguntar(r.compania_id, r.companias?.nombre ?? "Compañía", `Hola, te escribo por la solicitud ${r.codigo}: `);

  function cancelar() {
    confirmar("¿Cancelar la solicitud?", `Se quitará de las solicitudes activas de la compañía y quedará en tu historial como cancelada (${r.codigo}).`, "Cancelar solicitud", async () => {
      setOcupado(true);
      const { error: e } = await supabase.rpc("cancelar_reserva", { p_id: r.id });
      setOcupado(false);
      if (e) return setError(mensajeError(e, "No pudimos cancelar. Intenta de nuevo."));
      onCambio();
    });
  }

  if (vista === "compania") {
    return <DetalleCompania r={r} perfil={perfil} ahora={ahora} novedad={novedad} logistica={logistica} ocupado={ocupado} error={error} bajarPDF={bajarPDF} onCambio={onCambio} />;
  }

  return (
    <Tarjeta>
      <View style={estilos.cabeza}>
        <Text style={estilos.codigo}>{r.codigo}</Text>
        <Etiqueta texto={est.texto} tono={est.tono} />
        <Texto v="fino" style={{ flex: 1, textAlign: "right" }} numberOfLines={1}>
          {rangoCO(r.entrega, r.recogida)}
        </Texto>
      </View>

      <View style={{ gap: 8 }}>
        <LineaRenta r={r} ahora={ahora} detalle />
        <Texto v="fino" tono={color.tinta}>
          {queSigueCliente(r, ahora)}
        </Texto>
      </View>

      <View style={{ gap: 2 }}>
        <Texto v="etiqueta">Proveedor</Texto>
        <Texto peso={600} style={{ fontSize: 16.5 }}>
          {r.companias?.nombre}
        </Texto>
        <Texto v="fino">Show en {r.lugar_nombre}</Texto>
      </View>

      <View style={{ gap: 3 }}>
        {r.reserva_items.map((i, k) => (
          <Texto key={k}>
            <Texto peso={600} tono={color.acento}>
              {i.cantidad}×
            </Texto>{" "}
            {i.nombre}
          </Texto>
        ))}
        <Texto v="fino">{logistica}</Texto>
      </View>

      <View style={estilos.precio}>
        <View style={{ flex: 1 }}>
          <Texto v="fino">Precio de referencia · {plural(r.dias, "día", "días")}</Texto>
          <Texto v="fino">El valor final lo acuerdas con la compañía</Texto>
        </View>
        <Texto peso={700} style={{ fontSize: 18 }}>
          {pesos(referencia(r))}
        </Texto>
      </View>

      {r.nota ? <Texto style={estilos.nota}>“{r.nota}”</Texto> : null}
      {["rechazada", "no_concretada"].includes(r.estado) && r.motivo_rechazo ? <Texto style={estilos.nota}>Motivo: {r.motivo_rechazo}</Texto> : null}
      <Pressable onPress={() => setDetalle(!detalle)} accessibilityRole="button" style={{ paddingVertical: 2 }}>
        <Texto v="fino" peso={600} tono={color.acento}>
          {detalle ? "Ocultar detalle" : "Ver detalle de la cotización"}
        </Texto>
      </Pressable>
      {detalle ? (
        <View style={estilos.detalle}>
          <Fila izq={`Alquiler (${plural(r.dias, "día", "días")})`} der={pesos(r.alquiler)} />
          <Fila izq="Transporte" der={r.modalidad === "retiro" ? "Retiro en bodega" : pesos(r.transporte)} />
          {Number(r.tecnico) > 0 ? <Fila izq="Técnico" der={pesos(r.tecnico)} /> : null}
          <Fila izq="Total de referencia" der={pesos(referencia(r))} fuerte />
          <Texto v="fino">Solicitud enviada el {fechaCO(r.creado)}.</Texto>
        </View>
      ) : null}

      {error ? <Aviso tono="mal" texto={error} /> : null}

      {r.estado === "aceptada" ? <ConfirmarCliente r={r} onListo={() => onCambio()} /> : null}

      <View style={{ gap: 8 }}>
        <Boton titulo="Cotización PDF" tipo="secundario" bloque deshabilitado={ocupado} onPress={bajarPDF} />
        {abierta ? (
          <Boton titulo="Conversar con proveedor" tipo="primario" bloque icono={<Icono n="chat" tam={18} tinta="#FFFFFF" grosor={2} />} cargando={chat.abriendo} onPress={conversar} />
        ) : null}
        {puedeCalificar ? <Calificar reservaId={r.id} compania={r.companias?.nombre ?? "la compañía"} inicial={resena} onListo={onCambio} /> : null}
        {futura && abierta ? (
          <Boton titulo="Cancelar solicitud" tipo="peligro" bloque deshabilitado={ocupado} onPress={cancelar} />
        ) : null}
        {chat.error ? <Aviso tono="mal" texto={chat.error} /> : null}
      </View>
    </Tarjeta>
  );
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

// El cliente califica a la compañía (de 1 a 5 estrellas y un comentario opcional).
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

  if (!abierto) {
    return inicial ? (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Texto v="fino">Tu reseña:</Texto>
        <Estrellas valor={inicial.estrellas} />
        <Boton titulo="Editar" tipo="enlace" onPress={() => setAbierto(true)} />
      </View>
    ) : (
      <Boton titulo={`Calificar a ${compania}`} bloque onPress={() => setAbierto(true)} />
    );
  }

  return (
    <View style={estilos.calificar}>
      <Texto peso={600}>¿Cómo te fue con {compania}?</Texto>
      <View style={{ flexDirection: "row", gap: 6 }} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setEstrellas(n)} accessibilityRole="radio" accessibilityLabel={`${n} estrellas`} accessibilityState={{ selected: estrellas === n }} hitSlop={4}>
            <Text style={{ fontSize: 34, color: n <= estrellas ? "#F0A52A" : color.lineaFuerte }}>★</Text>
          </Pressable>
        ))}
      </View>
      <Campo etiqueta="Comentario (opcional)" multiline value={comentario} onChangeText={(v) => setComentario(v.slice(0, 600))} placeholder="¿El equipo llegó a tiempo y en buen estado?" />
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Boton titulo="Guardar reseña" cargando={ocupado} onPress={enviar} />
        <Boton titulo="Cancelar" tipo="enlace" onPress={() => setAbierto(false)} />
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
      <View style={[estilos.confirma, { backgroundColor: color.okSuave }]}>
        <Icono n="check" tam={18} tinta={color.ok} grosor={2.4} />
        <Texto v="fino" tono={color.tinta} style={{ flex: 1 }}>
          Le contaste a {compania} que la renta sí se concretó. Falta que confirme la renta para apartar el equipo.
        </Texto>
      </View>
    );
  }
  return (
    <View style={[estilos.confirma, { flexDirection: "column", alignItems: "stretch" }]}>
      <Texto peso={600}>¿Se concretó la renta con {compania}?</Texto>
      <Texto v="fino">Cuéntanos cuando se pongan de acuerdo por WhatsApp. Así tu solicitud queda al día.</Texto>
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
  cabeza: { flexDirection: "row", alignItems: "center", gap: 8 },
  codigo: { fontFamily: fuente[700], fontSize: 13, color: color.tinta, letterSpacing: 0.5 },
  precio: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: color.superficie2, borderRadius: radio.md, padding: 12 },
  sep: { height: 1, backgroundColor: color.linea },
  nota: { fontStyle: "italic", color: color.suave, fontSize: 14 },
  detalle: { gap: 2, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 8 },
  sigue: { backgroundColor: color.superficie2, borderRadius: radio.md, padding: 12 },
  confirma: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: color.acentoSuave, borderRadius: radio.md, padding: 14 },
  calificar: { gap: 10, backgroundColor: color.acentoSuave, borderRadius: radio.md, padding: 14 },
});
