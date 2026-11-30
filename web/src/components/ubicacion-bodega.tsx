"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ElegirCiudad } from "@/components/elegir-ciudad";
import { Mapa } from "@/components/mapa";
import { CIUDAD_INICIAL, ubicarCiudad, type Ciudad } from "@/lib/colombia";
import { distanciaKm, type Punto } from "@/lib/geo";
import { zonaDeBodega } from "@/lib/medellin";
import { createClient } from "@/lib/supabase/client";

// La compañía elige su ciudad y arrastra el pin hasta la puerta de su bodega. Con eso las
// distancias y el costo de entrega que ven los clientes son exactos (igual que Generalidades en la app).
export function UbicacionBodega({
  companiaId,
  inicial,
  ciudad: ciudadGuardada,
}: {
  companiaId: string;
  inicial: Punto | null;
  ciudad: string | null;
}) {
  const router = useRouter();
  const [ciudad, setCiudad] = useState<Ciudad>(() => ubicarCiudad(ciudadGuardada, null, inicial) ?? CIUDAD_INICIAL);
  const [pin, setPin] = useState<Punto>(inicial ?? ciudad);
  const [enfoque, setEnfoque] = useState<(Punto & { zoom: number }) | null>(null);
  const [cambiado, setCambiado] = useState(false);
  const [estado, setEstado] = useState<"" | "guardando" | "ok" | "error">("");

  function cambiarCiudad(c: Ciudad) {
    setCiudad(c);
    setCambiado(true);
    setEstado("");
    // Si el pin quedó en otra ciudad, se pone en el centro de la nueva para ajustarlo.
    if (distanciaKm(pin, c) > 25) {
      const centro = { lat: c.lat, lng: c.lng };
      setPin(centro);
      setEnfoque({ ...centro, zoom: 14 });
    }
  }

  async function guardar() {
    setEstado("guardando");
    const lat = Math.round(pin.lat * 1e6) / 1e6;
    const lng = Math.round(pin.lng * 1e6) / 1e6;
    const { error } = await createClient()
      .from("companias")
      .update({ lat, lng, ciudad: ciudad.ciudad, zona: zonaDeBodega(ciudad, pin) })
      .eq("id", companiaId);
    if (error) {
      setEstado("error");
      return;
    }
    setEstado("ok");
    setCambiado(false);
    router.refresh();
  }

  return (
    <>
      <div className="form-grid" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
        <ElegirCiudad id="bodega" valor={ciudad} onCambio={cambiarCiudad} />
      </div>
      <div className="mapa-mini">
        <Mapa
          etiqueta={`Mapa de ${ciudad.ciudad} para ubicar tu bodega`}
          pin={pin}
          onPin={(p) => {
            setPin(p);
            setCambiado(true);
            setEstado("");
          }}
          pinConClic
          centro={pin}
          enfoque={enfoque}
          zoom={15}
        />
      </div>
      <div className="row-actions">
        <button type="button" className="btn primary" onClick={guardar} disabled={!cambiado || estado === "guardando"}>
          {estado === "guardando" ? "Guardando…" : "Guardar ubicación"}
        </button>
        {estado === "ok" && <span className="tag ok" role="status">Ubicación guardada</span>}
        {estado === "error" && (
          <span className="tag warn" role="alert">No se pudo guardar. Intenta de nuevo.</span>
        )}
        {!cambiado && estado === "" && <span className="fine">Toca el mapa o arrastra el pin para moverlo.</span>}
      </div>
    </>
  );
}
