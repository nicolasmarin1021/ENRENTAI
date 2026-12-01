import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AccesoMensajes } from "@/componentes/acceso-mensajes";
import { VistaSolicitudes } from "@/componentes/mis-solicitudes";
import { type MiResena } from "@/componentes/tarjeta-solicitud";
import { leerReservas, RENTADA, type ReservaFila } from "@/lib/reservas";
import { useSesion } from "@/lib/sesion";
import { supabase } from "@/lib/supabase";
import { Boton, Encabezado, Pantalla, Tarjeta, Texto } from "@/ui/base";

// Mis solicitudes: lo que el cliente pidió desde su rider y en qué paso va cada una
// (enviada → aceptada → renta confirmada → equipo devuelto). Aquí se cargan los datos; lo que se
// ve está en componentes/mis-solicitudes.tsx.
export default function Solicitudes() {
  const { usuario, listo } = useSesion();
  const [filas, setFilas] = useState<ReservaFila[]>([]);
  const [resenas, setResenas] = useState<Map<string, MiResena>>(new Map());
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ahora, setAhora] = useState(() => Date.now());

  // silencioso: al volver a la pestaña se actualiza sin mostrar la ruedita de recarga.
  const cargar = useCallback(async (silencioso = false) => {
    if (!usuario) {
      setCargando(false);
      return;
    }
    if (!silencioso) setCargando(true);
    const { data: todas, error: e } = await leerReservas("cliente", usuario.id);
    if (e) {
      setError("No pudimos cargar tus solicitudes. Desliza hacia abajo para intentar de nuevo.");
      setCargando(false);
      return;
    }
    const rentadas = todas.filter((r) => RENTADA.includes(r.estado)).map((r) => r.id);
    const { data: rs } = rentadas.length
      ? await supabase.from("resenas").select("reserva_id, estrellas, comentario").in("reserva_id", rentadas)
      : { data: [] };
    setResenas(new Map(((rs ?? []) as ({ reserva_id: string } & MiResena)[]).map((x) => [x.reserva_id, x])));
    setFilas(todas);
    setError("");
    setAhora(Date.now());
    setCargando(false);
  }, [usuario]);

  // Se recarga cada vez que la persona entra a esta pestaña.
  useFocusEffect(
    useCallback(() => {
      void cargar(true);
    }, [cargar]),
  );

  if (listo && !usuario) {
    return (
      <Pantalla>
        <Encabezado titulo="Mis solicitudes" />
        <Tarjeta>
          <Texto>Entra o crea tu cuenta para ver tus solicitudes y cómo va cada una.</Texto>
          <Boton titulo="Entrar" onPress={() => router.push("/entrar")} />
        </Tarjeta>
      </Pantalla>
    );
  }

  return (
    <VistaSolicitudes
      filas={filas}
      resenas={resenas}
      ahora={ahora}
      cargando={cargando}
      error={error}
      mensajes={<AccesoMensajes lado="cliente" compacto />}
      onRecargar={() => void cargar()}
    />
  );
}
