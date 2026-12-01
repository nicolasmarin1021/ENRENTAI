import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Avatar } from "@/componentes/perfil-cliente";
import { AccesoMensajes } from "@/componentes/acceso-mensajes";
import { LineaRenta, MapaFlujo } from "@/componentes/flujo-renta";
import { ConCompania } from "@/componentes/sin-compania";
import { TarjetaSolicitud } from "@/componentes/tarjeta-solicitud";
import { hoyCO, ocupacionDia, sumarDias } from "@/lib/agenda";
import { esRentada, movimientos, useDatosCompania, type DatosCompania } from "@/lib/datos-compania";
import { aceptarSolicitud, cerrarNegociacion, escribirAlCliente, marcarDevuelta } from "@/lib/flujo";
import { diaCO, fechaCO, iniciales, pesos, rangoCO, tituloDiaCO } from "@/lib/formato";
import { promedioTexto, useCalificadas } from "@/lib/calificaciones";
import { DIAS_PARA_CALIFICAR, lineaTrabajo, usePerfilesDeSolicitudes, type PerfilCliente } from "@/lib/perfil";
import { negociacionDemorada, PASOS, porVolver, referencia, type Paso, type ReservaFila } from "@/lib/reservas";
import { useSesion, type MiCompania } from "@/lib/sesion";
import { mensajeError, supabase } from "@/lib/supabase";
import { Aviso, Boton, Campo, Cargando, Encabezado, Etiqueta, Pantalla, Texto } from "@/ui/base";
import { Estrellas, Icono, IconoWhatsApp } from "@/ui/iconos";
import { Ventana } from "@/ui/ventana";
import { color, fuente, radio } from "@/tema";

const DIA = 86400000;

export default function Panel() {
  return <ConCompania titulo="Panel">{(cid) => <PanelCompania cid={cid} />}</ConCompania>;
}

// Panel de la compañía: la próxima salida, tres indicadores y el seguimiento de cada renta en
// 4 pasos conectados (Solicitudes → Negociación → Rentado → Reseñas), uno a la vez, con las
// acciones de cada paso a la mano. Tocar una solicitud abre su detalle.
function PanelCompania({ cid }: { cid: string }) {
  const { compania } = useSesion();
  const datos = useDatosCompania(cid);
  // Qué solicitudes ya calificó la compañía (para marcar las que están por calificar).
  const { calificadas, recargarCalificadas } = useCalificadas(cid);
  const [version, setVersion] = useState(0);
  // Foto, nombre, dónde trabaja y calificaciones de quien pide cada solicitud (de su perfil).
  const perfiles = usePerfilesDeSolicitudes(datos.reservas, datos.ahora, version);
  return (
    <PanelVista
      compania={compania}
      perfiles={perfiles}
      calificadas={calificadas}
      {...datos}
      recargar={() => {
        recargarCalificadas();
        setVersion((v) => v + 1);
        return datos.recargar();
      }}
    />
  );
}

type PropsVista = DatosCompania & {
  compania: MiCompania | null;
  perfiles: Record<string, PerfilCliente>; // por id de solicitud
  calificadas: string[] | null; // null = falta el SQL 0011
  cargando: boolean;
  error: string;
  faltaSql?: string; // aviso si falta el SQL 0015 o 0016
  recargar: () => void | Promise<void>;
  ahora: number;
};

// Una solicitud que acaba de pasar al siguiente paso (para mostrar el aviso «pasó a …»).
type Movida = { codigo: string; paso: Paso; aviso?: string };

// Solo dibuja (los datos los trae PanelCompania).
export function PanelVista({ compania, perfiles, calificadas, equipos, reservas, bloqueos, resenas, cargando, error, faltaSql = "", recargar, ahora }: PropsVista) {
  const [elegido, setElegido] = useState<Paso | null>(null);
  const [abierta, setAbierta] = useState<{ id: string; novedad?: boolean } | null>(null);
  const [movida, setMovida] = useState<Movida | null>(null);
  const [verCerradas, setVerCerradas] = useState(false);

  const recientes = (a: ReservaFila, b: ReservaFila) => b.creado.localeCompare(a.creado);
  const porFecha = (campo: "entrega" | "recogida") => (a: ReservaFila, b: ReservaFila) => a[campo].localeCompare(b[campo]);
  const hace30 = ahora - 30 * DIA;

  // 1 · Solicitudes: por aceptar o rechazar (las que aún no pasan).
  const solicitudes = reservas.filter((r) => r.estado === "pendiente" && Date.parse(r.recogida) >= ahora).sort(recientes);
  const rechazadas = reservas.filter((r) => r.estado === "rechazada" && Date.parse(r.creado) >= hace30).sort(recientes);
  // 2 · Negociación: aceptadas, la del show más cercano primero.
  const negociacion = reservas.filter((r) => r.estado === "aceptada").sort(porFecha("entrega"));
  const demoradas = negociacion.filter((r) => negociacionDemorada(r, ahora)).length;
  const noConcretadas = reservas
    .filter((r) => (r.estado === "no_concretada" || (r.estado === "cancelada" && r.aceptada_en)) && Date.parse(r.creado) >= hace30)
    .sort(recientes);
  // 3 · Rentado: confirmadas hasta que el equipo vuelve.
  const rentado = reservas.filter(esRentada);
  const atrasadas = rentado.filter((r) => porVolver(r, ahora)).sort(porFecha("recogida"));
  const enShow = rentado.filter((r) => !porVolver(r, ahora) && Date.parse(r.entrega) <= ahora).sort(porFecha("recogida"));
  const porSalir = rentado.filter((r) => Date.parse(r.entrega) > ahora).sort(porFecha("entrega"));
  // 4 · Reseñas: devueltas en los últimos 60 días, las por calificar primero.
  const limite = ahora - DIAS_PARA_CALIFICAR * DIA;
  const devueltas = reservas
    .filter((r) => r.estado === "completada" && Date.parse(r.devuelta_en ?? r.recogida) >= limite)
    .sort((a, b) => (b.devuelta_en ?? b.recogida).localeCompare(a.devuelta_en ?? a.recogida));
  const estadoCalif = (r: ReservaFila): "por" | "hecha" | null => (calificadas === null ? null : calificadas.includes(r.id) ? "hecha" : "por");
  const porCalificar = devueltas.filter((r) => estadoCalif(r) === "por");
  const yaCalificadas = devueltas.filter((r) => estadoCalif(r) === "hecha");

  const cuentas: [number, number, number, number] = [solicitudes.length, negociacion.length, rentado.length, porCalificar.length];
  const alertas: [boolean, boolean, boolean, boolean] = [solicitudes.length > 0, demoradas > 0, atrasadas.length > 0, porCalificar.length > 0];
  // Se abre en el primer paso que tiene algo por hacer.
  const paso: Paso = elegido ?? ((alertas.findIndex(Boolean) === -1 ? 0 : alertas.findIndex(Boolean)) as Paso);

  // Indicadores
  const mes = new Date(ahora - 5 * 3600 * 1000).toISOString().slice(0, 7);
  const contactosMes = reservas.filter((r) => r.creado.slice(0, 7) === mes).length;
  const ocupacion = ocupacion14(equipos, reservas, bloqueos);
  const promedio = resenas.length ? resenas.reduce((a, r) => a + r.estrellas, 0) / resenas.length : 0;

  // La próxima salida de equipo (de una renta confirmada).
  const proxima = porSalir[0] ?? null;
  const detalle = abierta ? (reservas.find((r) => r.id === abierta.id) ?? null) : null;

  // Después de una acción: recarga y avisa a qué paso pasó la solicitud.
  const avanzo = (r: ReservaFila, a: Paso, aviso = "") => {
    setMovida({ codigo: r.codigo, paso: a, aviso });
    void recargar();
  };

  const fila = (r: ReservaFila, i: number, opciones: { calif?: "por" | "hecha" | null; extra?: ReactNode; acciones?: ReactNode } = {}) => (
    <FilaSolicitud key={r.id} r={r} perfil={perfiles[r.id]} primera={i === 0} ahora={ahora} calif={opciones.calif ?? null} extra={opciones.extra} onAbrir={() => setAbierta({ id: r.id })}>
      {opciones.acciones}
    </FilaSolicitud>
  );

  return (
    <Pantalla refrescando={cargando && reservas.length > 0} onRefrescar={recargar}>
      <Encabezado titulo="Panel" sub={compania ? `${compania.nombre}${compania.verificada ? " · verificada" : ""}` : undefined} />
      <AccesoMensajes lado="compania" />
      {error ? <Aviso tono="mal" texto={error} /> : null}
      {faltaSql ? <Aviso tono="aviso" texto={faltaSql} /> : null}

      {cargando && !reservas.length && !equipos.length ? (
        <Cargando texto="Cargando tu panel…" />
      ) : (
        <>
          {/* Próxima salida */}
          {proxima ? (
            <Pressable onPress={() => setAbierta({ id: proxima.id })} style={({ pressed }) => [estilos.proxima, pressed && { opacity: 0.9 }]} accessibilityRole="button">
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Texto v="etiqueta" tono="rgba(255,255,255,0.7)">
                  Próxima salida
                </Texto>
                <View style={{ flex: 1 }} />
                <Texto v="fino" tono="rgba(255,255,255,0.7)">
                  {proxima.codigo}
                </Texto>
              </View>
              <Texto peso={600} tono="#FFFFFF" style={{ fontSize: 22, lineHeight: 28, letterSpacing: -0.4 }}>
                {fechaCO(proxima.entrega)}
              </Texto>
              <Texto tono="rgba(255,255,255,0.85)" numberOfLines={1}>
                {proxima.reserva_items.map((i) => `${i.cantidad}× ${i.nombre}`).join(", ")}
              </Texto>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icono n={proxima.modalidad === "entrega" ? "camion" : "bodega"} tam={16} tinta="rgba(255,255,255,0.85)" />
                <Texto v="fino" tono="rgba(255,255,255,0.85)" numberOfLines={1} style={{ flex: 1 }}>
                  {proxima.modalidad === "entrega" ? `Entrega en ${proxima.lugar_nombre}` : "Lo retiran en tu bodega"}
                </Texto>
              </View>
              {/* Quién la pidió */}
              <View style={estilos.proximaCliente}>
                <Avatar nombre={perfiles[proxima.id]?.nombre || proxima.cliente_nombre || "Cliente"} foto={perfiles[proxima.id]?.foto ?? null} tam={32} />
                <View style={{ flex: 1 }}>
                  <Texto peso={600} tono="#FFFFFF" numberOfLines={1} style={{ fontSize: 14.5 }}>
                    {perfiles[proxima.id]?.nombre || proxima.cliente_nombre || "Cliente"}
                  </Texto>
                  {lineaTrabajo(perfiles[proxima.id]) ? (
                    <Texto v="fino" tono="rgba(255,255,255,0.72)" numberOfLines={1}>
                      {lineaTrabajo(perfiles[proxima.id])}
                    </Texto>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ) : (
            <View style={estilos.sinProxima}>
              <Icono n="calendario" tam={20} tinta={color.suave} />
              <Texto v="fino" style={{ flex: 1 }}>
                No tienes salidas de equipo programadas.
              </Texto>
            </View>
          )}

          {/* Tres indicadores en una sola fila */}
          <View style={estilos.indicadores}>
            <Indicador valor={String(contactosMes)} texto="Contactos este mes" />
            <View style={estilos.separador} />
            <Indicador valor={`${ocupacion}%`} texto="Ocupación 14 días" onPress={() => router.navigate("/inventario")} />
            <View style={estilos.separador} />
            <Indicador
              valor={resenas.length ? promedio.toFixed(1).replace(".", ",") : "—"}
              texto={resenas.length ? `★ ${resenas.length} ${resenas.length === 1 ? "reseña" : "reseñas"}` : "Sin reseñas"}
              onPress={() => setElegido(3)}
            />
          </View>

          {/* El flujo de cada renta: 4 pasos conectados */}
          <MapaFlujo
            activo={paso}
            cuentas={cuentas}
            alertas={alertas}
            onCambio={(p) => {
              setElegido(p);
              setVerCerradas(false);
            }}
          />

          {/* «Pasó a Negociación»: la solicitud sigue en el siguiente paso */}
          {movida ? (
            <Aviso tono="ok" texto={`✓ ${movida.codigo} pasó a ${PASOS[movida.paso].corto}.${movida.aviso ? ` ${movida.aviso}` : ""}`}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {paso !== movida.paso ? (
                  <Boton
                    titulo={`Ir a ${PASOS[movida.paso].corto}`}
                    chico
                    icono={<Icono n="flechaDerecha" tam={16} tinta="#FFFFFF" grosor={2} />}
                    onPress={() => {
                      setElegido(movida.paso);
                      setMovida(null);
                    }}
                  />
                ) : null}
                <Boton titulo="Listo" tipo="enlace" chico onPress={() => setMovida(null)} />
              </View>
            </Aviso>
          ) : null}

          {paso === 0 ? (
            <>
              {solicitudes.length ? (
                <PorDia items={solicitudes} ahora={ahora}>
                  {(r, i) =>
                    fila(r, i, {
                      acciones: <AccionesSolicitud r={r} onRechazar={() => setAbierta({ id: r.id })} onAceptada={(aviso) => avanzo(r, 1, aviso)} />,
                    })
                  }
                </PorDia>
              ) : (
                <Vacio icono="bandeja" texto="No tienes solicitudes nuevas. Cuando un cliente toque «Rentar» en su rider, la solicitud llega aquí para que la aceptes o la rechaces." />
              )}
              <Cerradas titulo="Rechazadas" items={rechazadas} ver={verCerradas} onVer={() => setVerCerradas(!verCerradas)}>
                {(r, i) => fila(r, i)}
              </Cerradas>
            </>
          ) : paso === 1 ? (
            <>
              {demoradas > 0 ? (
                <Recordatorio
                  texto={
                    demoradas === 1
                      ? "1 negociación lleva rato sin definirse. Cuéntanos si se concretó: así el equipo queda apartado (o libre) a tiempo."
                      : `${demoradas} negociaciones llevan rato sin definirse. Cuéntanos si se concretaron: así el equipo queda apartado (o libre) a tiempo.`
                  }
                />
              ) : null}
              {negociacion.length ? (
                <View style={estilos.lista}>
                  {negociacion.map((r, i) =>
                    fila(r, i, {
                      extra:
                        r.cliente_confirma || negociacionDemorada(r, ahora) ? (
                          <>
                            {r.cliente_confirma ? <Etiqueta texto="✓ El cliente dice que sí se concretó" tono="ok" /> : null}
                            {negociacionDemorada(r, ahora) ? <Etiqueta texto="⏰ Define si se concretó" tono="aviso" /> : null}
                          </>
                        ) : null,
                      acciones: <AccionesNegociacion r={r} onNoConcreto={() => setAbierta({ id: r.id })} onConfirmada={() => avanzo(r, 2)} />,
                    }),
                  )}
                </View>
              ) : (
                <Vacio icono="chat" texto="No tienes negociaciones abiertas. Cuando aceptes una solicitud, aquí defines si la renta se concretó." />
              )}
              <Cerradas titulo="No se concretaron" items={noConcretadas} ver={verCerradas} onVer={() => setVerCerradas(!verCerradas)}>
                {(r, i) => fila(r, i)}
              </Cerradas>
            </>
          ) : paso === 2 ? (
            rentado.length ? (
              <>
                <Grupo titulo="Ya debían volver" alerta items={atrasadas}>
                  {(r, i) =>
                    fila(r, i, {
                      extra: <Texto v="fino" peso={600} tono={color.mal}>⚠ Debía volver el {diaCO(r.recogida)}: sigue ocupando el equipo hasta que lo marques.</Texto>,
                      acciones: <AccionesRentado r={r} onDevuelta={() => avanzo(r, 3)} onNovedad={() => setAbierta({ id: r.id, novedad: true })} />,
                    })
                  }
                </Grupo>
                <Grupo titulo="En el show" items={enShow}>
                  {(r, i) =>
                    fila(r, i, {
                      extra: <Texto v="fino">Vuelve el {fechaCO(r.recogida)}</Texto>,
                      acciones: <AccionesRentado r={r} onDevuelta={() => avanzo(r, 3)} onNovedad={() => setAbierta({ id: r.id, novedad: true })} />,
                    })
                  }
                </Grupo>
                <Grupo titulo="Por salir" items={porSalir}>
                  {(r, i) => fila(r, i, { extra: <Texto v="fino">Sale el {fechaCO(r.entrega)} · el equipo ya está apartado</Texto> })}
                </Grupo>
              </>
            ) : (
              <Vacio icono="camion" texto="Aquí verás las rentas confirmadas: el equipo queda apartado hasta que marques que volvió." />
            )
          ) : (
            <>
              {calificadas === null ? <Aviso tono="aviso" texto="Falta ejecutar el SQL 0011_calificar_clientes.sql en Supabase para calificar a tus clientes." /> : null}
              <Grupo titulo="Por calificar" alerta items={porCalificar}>
                {(r, i) => fila(r, i, { calif: "por", extra: <Texto v="fino">Volvió el {diaCO(r.devuelta_en ?? r.recogida)}</Texto> })}
              </Grupo>
              <Grupo titulo={`Calificadas · últimos ${DIAS_PARA_CALIFICAR} días`} items={yaCalificadas}>
                {(r, i) => fila(r, i, { calif: "hecha" })}
              </Grupo>
              {!devueltas.length ? <Vacio icono="estrella" texto="Cuando el equipo de una renta vuelva, aquí cuentas cómo te fue con el cliente y si hubo alguna novedad." /> : null}

              <Texto v="etiqueta" style={{ marginTop: 6 }}>
                Lo que dicen tus clientes de ti
              </Texto>
              {resenas.length ? (
                <View style={estilos.lista}>
                  {resenas.map((r, i) => (
                    <FilaResena key={r.id} r={r} primera={i === 0} onListo={recargar} />
                  ))}
                </View>
              ) : (
                <Vacio texto="Cuando tus clientes te califiquen, sus reseñas aparecen aquí y puedes responderlas." />
              )}
            </>
          )}
        </>
      )}

      {abierta && detalle ? (
        <Ventana visible onCerrar={() => setAbierta(null)} titulo={detalle.cliente_nombre || "Cliente"} sub={`${detalle.codigo} · ${rangoCO(detalle.entrega, detalle.recogida)}`}>
          <TarjetaSolicitud
            r={detalle}
            vista="compania"
            ahora={ahora}
            novedad={abierta.novedad}
            onCambio={(a) => {
              // Si la acción la hizo avanzar, se avisa a qué paso pasó; con «Hubo una novedad» la
              // ventana sigue abierta para contar qué pasó.
              if (a?.paso !== undefined) setMovida({ codigo: detalle.codigo, paso: a.paso, aviso: a.aviso });
              if (!a?.seguir) setAbierta(null);
              void recargar();
            }}
          />
        </Ventana>
      ) : null}
    </Pantalla>
  );
}

// ---------------------------------------------------------------- Acciones de cada paso
function AccionesSolicitud({ r, onRechazar, onAceptada }: { r: ReservaFila; onRechazar: () => void; onAceptada: (aviso: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function aceptar() {
    setOcupado(true);
    setError("");
    const res = await aceptarSolicitud(r);
    setOcupado(false);
    if (res.error) return setError(res.error);
    onAceptada(res.aviso);
  }
  return (
    <>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Boton titulo="Rechazar" tipo="secundario" chico onPress={onRechazar} deshabilitado={ocupado} style={{ flex: 1 }} />
        <Boton titulo="Aceptar" tipo="whatsapp" chico cargando={ocupado} icono={<IconoWhatsApp tam={16} />} onPress={aceptar} style={{ flex: 1 }} />
      </View>
      {error ? <Aviso tono="mal" texto={error} /> : null}
    </>
  );
}

function AccionesNegociacion({ r, onNoConcreto, onConfirmada }: { r: ReservaFila; onNoConcreto: () => void; onConfirmada: () => void }) {
  const [ocupado, setOcupado] = useState<"" | "wa" | "si">("");
  const [error, setError] = useState("");
  async function whatsapp() {
    setOcupado("wa");
    setError(await escribirAlCliente(r));
    setOcupado("");
  }
  async function confirmar() {
    setOcupado("si");
    setError("");
    const e = await cerrarNegociacion(r, true);
    setOcupado("");
    if (e) return setError(e);
    onConfirmada();
  }
  return (
    <>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable
          onPress={whatsapp}
          disabled={ocupado !== ""}
          style={({ pressed }) => [estilos.botonWa, (pressed || ocupado === "wa") && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel="Escribirle al cliente por WhatsApp"
        >
          <IconoWhatsApp tam={20} />
        </Pressable>
        <Boton titulo="No se concretó" tipo="secundario" chico onPress={onNoConcreto} deshabilitado={ocupado !== ""} style={{ flex: 1 }} />
        <Boton titulo="Renta confirmada" chico cargando={ocupado === "si"} deshabilitado={ocupado === "wa"} onPress={confirmar} style={{ flex: 1.3 }} />
      </View>
      {error ? <Aviso tono="mal" texto={error} /> : null}
    </>
  );
}

function AccionesRentado({ r, onDevuelta, onNovedad }: { r: ReservaFila; onDevuelta: () => void; onNovedad: () => void }) {
  const [ocupado, setOcupado] = useState<"" | "bien" | "novedad">("");
  const [error, setError] = useState("");
  async function devuelta(conNovedad: boolean) {
    setOcupado(conNovedad ? "novedad" : "bien");
    setError("");
    const e = await marcarDevuelta(r);
    setOcupado("");
    if (e) return setError(e);
    if (conNovedad) onNovedad();
    onDevuelta();
  }
  return (
    <>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Boton titulo="Con novedad" tipo="secundario" chico cargando={ocupado === "novedad"} deshabilitado={ocupado === "bien"} onPress={() => devuelta(true)} style={{ flex: 1 }} />
        <Boton titulo="Volvió sin novedades" chico cargando={ocupado === "bien"} deshabilitado={ocupado === "novedad"} onPress={() => devuelta(false)} style={{ flex: 1.7 }} />
      </View>
      {error ? <Aviso tono="mal" texto={error} /> : null}
    </>
  );
}

// ---------------------------------------------------------------- Piezas de las listas
// Las solicitudes agrupadas día a día (Hoy, Ayer, fechas anteriores…), cada día con su título.
function PorDia({ items, ahora, children }: { items: ReservaFila[]; ahora: number; children: (r: ReservaFila, i: number) => ReactNode }) {
  const grupos: { titulo: string; filas: ReservaFila[] }[] = [];
  for (const r of items) {
    const titulo = tituloDiaCO(r.creado, ahora);
    if (grupos.at(-1)?.titulo === titulo) grupos.at(-1)!.filas.push(r);
    else grupos.push({ titulo, filas: [r] });
  }
  return (
    <>
      {grupos.map((g) => (
        <View key={g.titulo} style={{ gap: 6 }}>
          <Texto v="etiqueta">{g.titulo}</Texto>
          <View style={estilos.lista}>{g.filas.map((r, i) => children(r, i))}</View>
        </View>
      ))}
    </>
  );
}

// Un grupo con título (no se muestra si está vacío).
function Grupo({ titulo, items, alerta = false, children }: { titulo: string; items: ReservaFila[]; alerta?: boolean; children: (r: ReservaFila, i: number) => ReactNode }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Texto v="etiqueta" tono={alerta ? color.mal : undefined}>
        {titulo} · {items.length}
      </Texto>
      <View style={estilos.lista}>{items.map((r, i) => children(r, i))}</View>
    </View>
  );
}

// Las que no siguieron (rechazadas o no concretadas, últimos 30 días), plegadas.
function Cerradas({ titulo, items, ver, onVer, children }: { titulo: string; items: ReservaFila[]; ver: boolean; onVer: () => void; children: (r: ReservaFila, i: number) => ReactNode }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={onVer} style={estilos.plegar} accessibilityRole="button" accessibilityState={{ expanded: ver }}>
        <Texto v="fino" peso={600} tono={color.suave} style={{ flex: 1 }}>
          {titulo} · últimos 30 días ({items.length})
        </Texto>
        <View style={{ transform: [{ rotate: ver ? "90deg" : "0deg" }] }}>
          <Icono n="flecha" tam={14} tinta={color.suave} />
        </View>
      </Pressable>
      {ver ? <View style={estilos.lista}>{items.map((r, i) => children(r, i))}</View> : null}
    </View>
  );
}

function Recordatorio({ texto }: { texto: string }) {
  return (
    <View style={estilos.recordatorio}>
      <Icono n="reloj" tam={20} tinta={color.aviso} grosor={2} />
      <Texto v="fino" tono={color.tinta} style={{ flex: 1 }}>
        {texto}
      </Texto>
    </View>
  );
}

// % de unidades ocupadas (rentadas o bloqueadas) en los próximos 14 días.
function ocupacion14(equipos: DatosCompania["equipos"], reservas: ReservaFila[], bloqueos: DatosCompania["bloqueos"]) {
  const movs = movimientos(reservas, bloqueos);
  const hoy = hoyCO();
  const dias = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, i));
  const capacidad = equipos.reduce((a, e) => a + e.unidades * dias.length, 0);
  const ocupado = equipos.reduce(
    (a, e) =>
      a +
      dias.reduce((b, d) => {
        const o = ocupacionDia(movs, e.id, d);
        return b + Math.min(e.unidades, o.usadas + o.bloqueadas);
      }, 0),
    0,
  );
  return capacidad ? Math.round((ocupado / capacidad) * 100) : 0;
}

function Indicador({ valor, texto, onPress }: { valor: string; texto: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [estilos.indicador, pressed && { opacity: 0.6 }]} accessibilityRole={onPress ? "button" : undefined}>
      <Text style={estilos.indicadorValor}>{valor}</Text>
      <Texto v="fino" style={{ fontSize: 12, lineHeight: 15, textAlign: "center" }} numberOfLines={2}>
        {texto}
      </Texto>
    </Pressable>
  );
}

function Vacio({ texto, icono }: { texto: string; icono?: "bandeja" | "chat" | "camion" | "estrella" }) {
  return (
    <View style={estilos.vacio}>
      {icono ? <Icono n={icono} tam={26} tinta={color.lineaFuerte} /> : null}
      <Texto v="fino" style={{ textAlign: "center" }}>
        {texto}
      </Texto>
    </View>
  );
}

// Una solicitud: quién la pide, qué pide, cuándo y en qué paso va. Las acciones del paso van debajo.
function FilaSolicitud({
  r,
  perfil,
  calif = null,
  primera,
  ahora,
  extra,
  onAbrir,
  children,
}: {
  r: ReservaFila;
  perfil?: PerfilCliente;
  calif?: "por" | "hecha" | null; // si ya calificaste al cliente
  primera: boolean;
  ahora: number;
  extra?: ReactNode;
  onAbrir: () => void;
  children?: ReactNode;
}) {
  const nombre = perfil?.nombre || r.cliente_nombre || "Cliente";
  const trabajo = lineaTrabajo(perfil);
  const resumen = perfil?.calificacion;

  return (
    <View style={[estilos.solicitud, !primera && estilos.linea]}>
      <Pressable onPress={onAbrir} style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`Ver la solicitud ${r.codigo}`}>
        <Avatar nombre={nombre} foto={perfil?.foto ?? null} tam={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Texto peso={600} numberOfLines={1} style={{ flexShrink: 1 }}>
                {nombre}
              </Texto>
              {perfil?.identidad_verificada ? (
                <View accessibilityLabel="Identidad verificada">
                  <Icono n="escudo" tam={15} tinta={color.ok} grosor={2.2} />
                </View>
              ) : null}
            </View>
            <Texto peso={600} style={{ fontSize: 14 }}>
              {pesos(referencia(r))}
            </Texto>
          </View>
          {trabajo ? (
            <Texto v="fino" peso={500} tono={color.acento} numberOfLines={1}>
              {trabajo}
            </Texto>
          ) : null}
          {/* Lo que dicen otras compañías de este cliente */}
          {resumen && resumen.total > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Texto v="fino" peso={600} tono={color.tinta}>
                ★ {promedioTexto(resumen.promedio)}{" "}
                <Texto v="fino">
                  · {resumen.total} {resumen.total === 1 ? "calificación" : "calificaciones"}
                </Texto>
              </Texto>
              {resumen.problemas > 0 ? (
                <Texto v="fino" peso={600} tono={color.mal}>
                  ⚠ {resumen.problemas} {resumen.problemas === 1 ? "reporte" : "reportes"}
                </Texto>
              ) : null}
            </View>
          ) : null}
          <Texto numberOfLines={1} style={{ fontSize: 14.5 }}>
            {r.reserva_items.map((i) => `${i.cantidad}× ${i.nombre}`).join(", ")}
          </Texto>
          <Texto v="fino" numberOfLines={1}>
            {rangoCO(r.entrega, r.recogida)} · {r.modalidad === "entrega" ? r.lugar_nombre : "retiro en bodega"}
          </Texto>
          {extra ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>{extra}</View> : null}
          {calif ? (
            <View style={{ flexDirection: "row", marginTop: 4 }}>
              <Etiqueta texto={calif === "por" ? "Por calificar" : "✓ Calificado"} tono={calif === "por" ? "aviso" : "ok"} />
            </View>
          ) : null}
          <LineaRenta r={r} ahora={ahora} />
        </View>
        <Icono n="flecha" tam={16} tinta={color.suave} />
      </Pressable>
      {children}
    </View>
  );
}

// Una reseña; la compañía puede responderla (la respuesta es pública).
function FilaResena({ r, primera, onListo }: { r: DatosCompania["resenas"][number]; primera: boolean; onListo: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState(r.respuesta ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function guardar() {
    setOcupado(true);
    setError("");
    const { error: e } = await supabase.rpc("responder_resena", { p_resena: r.id, p_texto: texto.trim() || null });
    setOcupado(false);
    if (e) return setError(mensajeError(e, "No pudimos guardar tu respuesta. Intenta de nuevo."));
    setAbierto(false);
    onListo();
  }

  return (
    <View style={[estilos.solicitud, !primera && estilos.linea]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={[estilos.avatar, { backgroundColor: color.superficie2 }]}>
          <Text style={[estilos.avatarTexto, { color: color.tinta }]}>{iniciales(r.autor_nombre)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Texto peso={600}>{r.autor_nombre}</Texto>
          <Texto v="fino">{fechaCO(r.creado).split(" · ")[0]}</Texto>
        </View>
        <Estrellas valor={r.estrellas} tam={12} />
      </View>
      {r.comentario ? <Texto style={{ paddingLeft: 56 }}>{r.comentario}</Texto> : null}
      <View style={{ paddingLeft: 56, gap: 8 }}>
        {abierto ? (
          <>
            <Campo etiqueta="Tu respuesta (pública)" multiline value={texto} onChangeText={(v) => setTexto(v.slice(0, 600))} />
            {error ? <Aviso tono="mal" texto={error} /> : null}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Boton titulo="Publicar" chico cargando={ocupado} onPress={guardar} />
              <Boton titulo="Cancelar" tipo="enlace" onPress={() => setAbierto(false)} />
            </View>
          </>
        ) : r.respuesta ? (
          <Pressable onPress={() => setAbierto(true)} style={estilos.respuesta} accessibilityRole="button" accessibilityLabel="Editar tu respuesta">
            <Texto v="fino" peso={600} tono={color.tinta}>
              Tu respuesta
            </Texto>
            <Texto v="fino">{r.respuesta}</Texto>
          </Pressable>
        ) : (
          <Boton titulo="Responder" tipo="suave" chico onPress={() => setAbierto(true)} />
        )}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  proxima: { backgroundColor: color.tinta, borderRadius: radio.lg, padding: 18, gap: 6 },
  proximaCliente: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.14)",
  },
  sinProxima: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: radio.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.lineaFuerte,
  },
  indicadores: { flexDirection: "row", alignItems: "center", backgroundColor: color.superficie, borderRadius: radio.lg, paddingVertical: 14, borderWidth: 1, borderColor: color.linea },
  indicador: { flex: 1, alignItems: "center", gap: 4, paddingHorizontal: 4 },
  indicadorValor: { fontFamily: fuente[700], fontSize: 22, lineHeight: 28, color: color.tinta },
  separador: { width: 1, height: 34, backgroundColor: color.linea },
  lista: { backgroundColor: color.superficie, borderRadius: radio.lg, borderWidth: 1, borderColor: color.linea, overflow: "hidden" },
  solicitud: { padding: 14, gap: 10 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  fila: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center" },
  avatarTexto: { fontFamily: fuente[700], fontSize: 15, color: color.acento },
  respuesta: { backgroundColor: color.superficie2, borderRadius: radio.sm, padding: 10, gap: 2 },
  vacio: { alignItems: "center", gap: 8, padding: 20, borderRadius: radio.lg, borderWidth: 1, borderStyle: "dashed", borderColor: color.lineaFuerte },
  botonWa: { width: 44, height: 40, borderRadius: radio.pildora, backgroundColor: color.whatsapp, alignItems: "center", justifyContent: "center" },
  plegar: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 4 },
  recordatorio: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: color.avisoSuave, borderRadius: radio.lg, padding: 14 },
});
