import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminListaBeta, type FilaBeta } from "@/components/admin-lista-beta";
import { fechaCO } from "@/lib/medellin";
import { getSesion } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Lista de espera" };

// Los correos que dejó la gente en la landing /beta. Solo para admins (perfiles.es_admin);
// la base de datos también lo exige: solo un admin puede leer lista_beta (SQL 0018).
export default function ListaBeta() {
  return (
    <section className="page-mid">
      <Suspense fallback={<p className="muted">Cargando la lista de espera…</p>}>
        <Contenido />
      </Suspense>
    </section>
  );
}

async function Contenido() {
  const s = await getSesion();
  if (!s?.admin) {
    return (
      <div className="card">
        <p>Esta página es solo para los administradores de ENRENTA.</p>
        <Link href="/explorar" className="btn primary">
          Ir a Buscar equipos
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lista_beta")
    .select("id, correo, perfil, origen, creado")
    .order("creado", { ascending: false })
    .limit(5000);

  if (error) {
    const falta = ["PGRST205", "42P01", "42501"].includes(error.code ?? "");
    return (
      <div className="card">
        <h1 className="title-lg">Lista de espera</h1>
        <p className="form-err">
          {falta ? "Falta ejecutar el SQL 0018_lista_beta.sql en Supabase." : "No pudimos leer la lista. Recarga la página."}
        </p>
      </div>
    );
  }

  // La fecha se arma aquí (en el servidor) para que el navegador muestre exactamente lo mismo.
  const filas: FilaBeta[] = (data ?? []).map((f) => ({
    id: f.id as number,
    correo: f.correo as string,
    perfil: f.perfil === "cliente" ? "cliente" : "compania",
    origen: (f.origen as string | null) ?? null,
    creado: f.creado as string,
    fecha: fechaCO(f.creado as string),
  }));
  return <AdminListaBeta filas={filas} />;
}
