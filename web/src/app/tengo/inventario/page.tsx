import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InventarioVista, type Bloqueo, type Equipo, type Reserva } from "@/components/tengo/inventario-vista";
import { esYMD, hoyCO, inicioCO } from "@/lib/agenda";
import { finOcupacion } from "@/lib/flujo";
import { getSesion } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inventario y agenda" };


export default function Inventario({ searchParams }: PageProps<"/tengo/inventario">) {
  return (
    <section className="pagina-ancha">
      <div className="page-hd">
        <div>
          <h1 className="title-lg">Inventario y agenda</h1>
          <p className="muted">
            Unidades libres por día para los próximos 14 días. Las rentas que confirmas apartan stock hasta que marcas que el equipo volvió; los
            bloqueos sirven para mantenimiento, uso propio o rentas que cerraste por fuera de ENRENTA.
          </p>
        </div>
      </div>
      <Suspense fallback={<p className="muted">Cargando tu inventario…</p>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </section>
  );
}


async function Contenido({ searchParams }: Pick<PageProps<"/tengo/inventario">, "searchParams">) {
  const [sp, s] = await Promise.all([searchParams, getSesion()]);
  if (!s?.compania) {
    return (
      <div className="card">
        <p>Primero registra tu compañía.</p>
        <Link href="/tengo/registro" className="btn primary">Registrar mi compañía</Link>
      </div>
    );
  }
  const hoy = hoyCO();
  const pedido = typeof sp.desde === "string" && esYMD(sp.desde) ? sp.desde : hoy;
  const desde = pedido < hoy ? hoy : pedido;
  const preBloqueo = typeof sp.bloquear === "string" ? sp.bloquear : null;

  const supabase = await createClient();
  const cid = s.compania.id;
  const [eqRes, resRes, bloqRes] = await Promise.all([
    supabase
      .from("equipos")
      .select("id, nombre, unidades, precio_dia, activo, banda_nombre, banda_min_mhz, banda_max_mhz, equipo_fotos(id)")
      .eq("compania_id", cid)
      .order("creado"),
    supabase
      .from("reservas")
      .select("id, codigo, estado, entrega, recogida, modalidad, lugar_nombre, reserva_items(equipo_id, nombre, cantidad)")
      .eq("compania_id", cid)
      // BETA: solo las rentas confirmadas apartan equipo, hasta que la compañía marca que volvió
      // (después de 0015, las que ya terminaron quedan «completada»).
      .in("estado", ["confirmada", "en_curso"])
      .order("entrega"),
    supabase.from("bloqueos").select("id, equipo_id, cantidad, desde, hasta, motivo").gte("hasta", new Date().toISOString()).order("desde"),
  ]);
  const equipos = (eqRes.data ?? []) as Equipo[];
  // Si ya debía volver, sigue ocupada hasta mañana a esta hora (igual que unidades_ocupadas en el SQL 0015).
  const reservas = ((resRes.data ?? []) as Reserva[])
    .map((r) => ({ ...r, recogida: finOcupacion(r) }))
    .filter((r) => Date.parse(r.recogida) >= +inicioCO(hoy));
  const bloqueos = (bloqRes.data ?? []) as Bloqueo[];
  const sinBloqueos = Boolean(bloqRes.error);

  return (
    <InventarioVista
      equipos={equipos}
      reservas={reservas}
      bloqueos={bloqueos}
      sinBloqueos={sinBloqueos}
      desde={desde}
      hoy={hoy}
      preBloqueo={preBloqueo}
    />
  );
}
