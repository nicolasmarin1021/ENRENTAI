import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormNuevaClave } from "@/components/entrar";
import { getSesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Nueva contraseña" };

// Si el enlace del correo no sirvió (ver /auth/confirmar).
const AVISOS: Record<string, string> = {
  vencido: "Ese enlace ya venció o ya se usó. Pide un correo nuevo.",
  otro: "Por seguridad, abre el enlace en el mismo navegador donde lo pediste, o escribe el código que trae el correo.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Contraseña nueva: aquí llega el enlace de «¿Olvidaste tu contraseña?» (y su código), y también
// «Cambiar contraseña» para quien ya está adentro. ?modo= dice a dónde seguir al terminar.
export default function NuevaClave({ searchParams }: Props) {
  return (
    <section className="page-narrow">
      <Link href="/" className="back-link">← Volver</Link>
      <h1 className="title-xl">
        Nueva <em>contraseña</em>
      </h1>
      <Suspense fallback={null}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Contenido({ searchParams }: Props) {
  const [s, sp] = await Promise.all([getSesion(), searchParams]);
  const modo = sp.modo === "tengo" ? "tengo" : "necesito";

  if (s) {
    return (
      <>
        <p className="lead">Escribe la contraseña con la que vas a entrar de ahora en adelante.</p>
        <FormNuevaClave uid={s.id} correo={s.correo} modo={modo} />
      </>
    );
  }

  const aviso = typeof sp.enlace === "string" ? AVISOS[sp.enlace] : undefined;
  return (
    <>
      {aviso && <p className="form-err" role="alert">{aviso}</p>}
      <div className="card">
        <p>
          Para crear una contraseña nueva, ve a entrar y toca <b>«¿Olvidaste tu contraseña?»</b>. Te enviamos un correo con un
          enlace y un código.
        </p>
        <Link href={`/${modo}`} className="btn primary lg block">Ir a entrar</Link>
      </div>
    </>
  );
}
