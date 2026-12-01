"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { prepararAvatar } from "@/lib/fotos";
import { completitud, FALTA_SQL_PERFIL, MAX_DESCRIPCION, OCUPACIONES, type PerfilCliente } from "@/lib/perfil";
import { createClient } from "@/lib/supabase/client";
import { miVerificacion, type MiVerificacion } from "@/lib/verificacion";
import { MiWhatsApp } from "./mi-whatsapp";
import { Avatar, TarjetaPerfil } from "./perfil-cliente";

// Tu perfil (el de quien pide equipos), igual que en la app (mobile/src/app/perfil.tsx): foto, a qué te
// dedicas, dónde trabajas y una descripción breve. Es lo que ven las compañías cuando les pides una cotización.
export function PerfilEditor({
  uid,
  inicial,
  faltaSql,
  whatsapp,
}: {
  uid: string;
  inicial: PerfilCliente;
  faltaSql: boolean;
  whatsapp: string | null;
}) {
  const router = useRouter();
  const [p, setP] = useState(inicial);
  const [fotoNueva, setFotoNueva] = useState<{ blob: Blob; url: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);
  const [verif, setVerif] = useState<MiVerificacion | null>(null);

  useEffect(() => {
    let vivo = true;
    void miVerificacion(uid, "cliente").then((r) => {
      if (vivo) setVerif(r);
    });
    return () => {
      vivo = false;
    };
  }, [uid]);

  // La vista previa de la foto ocupa memoria: se libera al cambiarla o al salir.
  const fotoViva = useRef<string | null>(null);
  useEffect(() => {
    fotoViva.current = fotoNueva?.url ?? null;
  }, [fotoNueva]);
  useEffect(() => () => {
    if (fotoViva.current) URL.revokeObjectURL(fotoViva.current);
  }, []);

  const verificado = verif?.verificado ?? false;

  const cambiar = (c: Partial<PerfilCliente>) => {
    setP((x) => ({ ...x, ...c }));
    setListo(false);
    setError("");
  };

  async function elegirFoto(archivo: File | undefined) {
    if (!archivo) return;
    setError("");
    setSubiendo(true);
    try {
      const blob = await prepararAvatar(archivo);
      const url = URL.createObjectURL(blob);
      setFotoNueva((f) => {
        if (f) URL.revokeObjectURL(f.url);
        return { blob, url };
      });
      setListo(false);
    } catch {
      setError("No pudimos abrir esa foto. Intenta con otra (JPG o PNG).");
    } finally {
      setSubiendo(false);
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const nombre = p.nombre.trim().replace(/\s+/g, " ");
    if (nombre.length < 2) return setError("Escribe tu nombre.");
    setGuardando(true);
    setError("");
    const sb = createClient();
    let foto = p.foto;
    if (fotoNueva) {
      const ruta = `${uid}/${crypto.randomUUID()}.jpg`;
      const { error: e1 } = await sb.storage.from("avatares").upload(ruta, fotoNueva.blob, { contentType: "image/jpeg", upsert: false });
      if (e1) {
        setGuardando(false);
        return setError(faltaSql ? FALTA_SQL_PERFIL : "No pudimos subir tu foto. Intenta de nuevo.");
      }
      foto = ruta;
    }
    const { error: e2 } = await sb
      .from("perfiles")
      .update({
        // Con la identidad verificada, el nombre es el de la cédula y no se cambia desde aquí.
        ...(verificado ? {} : { nombre: nombre.slice(0, 120) }),
        ocupacion: p.ocupacion,
        empresa: p.empresa?.trim() || null,
        descripcion: p.descripcion?.trim() || null,
        ciudad: p.ciudad.trim() || "Medellín",
        enlace: p.enlace?.trim() || null,
        foto,
      })
      .eq("id", uid);
    if (e2) {
      // La foto nueva no quedó en el perfil: se borra para no dejarla suelta.
      if (foto && foto !== p.foto) await sb.storage.from("avatares").remove([foto]);
      setGuardando(false);
      return setError(
        e2.code === "42703" || e2.code === "PGRST204"
          ? `${FALTA_SQL_PERFIL} Sin él no se puede guardar el perfil completo.`
          : e2.code === "P0001" && e2.message
            ? e2.message
            : "No pudimos guardar tu perfil. Revisa tu conexión e intenta de nuevo.",
      );
    }
    // La foto anterior se borra solo cuando el perfil ya apunta a la nueva.
    if (p.foto && foto !== p.foto) await sb.storage.from("avatares").remove([p.foto]);
    setGuardando(false);
    setP({ ...p, nombre: verificado ? p.nombre : nombre, foto });
    if (fotoNueva) URL.revokeObjectURL(fotoNueva.url);
    setFotoNueva(null);
    setListo(true);
    // Para que el encabezado muestre la foto y el nombre nuevos.
    router.refresh();
  }

  const porcentaje = completitud({ ...p, foto: fotoNueva ? "nueva" : p.foto });
  const vista: PerfilCliente = { ...p, identidad_verificada: verificado };

  return (
    <div className="perfil-ed">
      <div>
        <h1 className="title-lg">Tu perfil</h1>
        <p className="muted">Es lo que ven las compañías cuando les pides una cotización. Un perfil completo les ayuda a confiar en ti.</p>
      </div>
      {faltaSql && <p className="note">{FALTA_SQL_PERFIL} Sin él no se puede guardar el perfil completo.</p>}

      {/* Qué tan completo va */}
      <div className="perfil-avance">
        <div className="perfil-avance-hd">
          <span className="lbl">Tu perfil</span>
          <b className={porcentaje === 100 ? "ok-txt" : "perfil-avance-n"}>{porcentaje}% completo</b>
        </div>
        <div className={`perfil-barra${porcentaje === 100 ? " ok" : ""}`} role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100} aria-label="Qué tan completo está tu perfil">
          <i style={{ width: `${porcentaje}%` }} />
        </div>
      </div>

      {/* Verificación de identidad (opcional): da la insignia que ven las compañías. */}
      {verif && !verif.faltaSql && (
        <Link href="/necesito/verificacion" className={`card perfil-verif${verif.verificado ? " ok" : ""}`}>
          <span className="perfil-verif-escudo" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M12 3 5 6v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10V6l-7-3z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <span className="perfil-verif-txt">
            <b>{verif.verificado ? "Identidad verificada" : verif.ultima?.estado === "pendiente" ? "Verificación en revisión" : "Verifica tu identidad"}</b>
            <span className="fine">
              {verif.verificado
                ? "Las compañías ven la insignia en tus solicitudes."
                : verif.ultima?.estado === "pendiente"
                  ? "Un admin de ENRENTA está revisando tus fotos."
                  : verif.ultima?.estado === "rechazada"
                    ? `No se pudo verificar: ${verif.ultima.motivo ?? "revisa las fotos"}. Envíala de nuevo.`
                    : "Opcional: con tu cédula y una selfie ganas la insignia de verificado."}
            </span>
          </span>
          <span aria-hidden="true">›</span>
        </Link>
      )}

      {/* Foto */}
      <div className="card perfil-foto">
        <Avatar nombre={p.nombre} foto={p.foto} src={fotoNueva?.url} tam={96} />
        <label className="btn sm verif-elegir">
          {subiendo ? "Preparando…" : p.foto || fotoNueva ? "Cambiar foto" : "Elegir foto"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            className="sr-only"
            disabled={subiendo || guardando}
            onChange={(e) => {
              void elegirFoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {fotoNueva && <span className="fine">Tu foto nueva se guarda al tocar «Guardar perfil».</span>}
      </div>

      {/* Su WhatsApp: ahí le escriben las compañías que aceptan sus solicitudes (se guarda aparte). */}
      <MiWhatsApp uid={uid} inicial={whatsapp} motivo="Las compañías que acepten tus solicitudes te escriben a este número." />

      <form id="form-perfil" className="card form" onSubmit={guardar} noValidate>
        <div className="field">
          <label htmlFor="pf-nombre">Tu nombre</label>
          <input
            id="pf-nombre"
            autoComplete="name"
            maxLength={120}
            value={p.nombre}
            disabled={verificado}
            onChange={(e) => cambiar({ nombre: e.target.value })}
          />
          {verificado && <span className="hint">Verificado con tu cédula. Si necesitas corregirlo, escríbenos.</span>}
        </div>

        <fieldset className="field">
          <legend>¿A qué te dedicas?</legend>
          <div className="chips">
            {OCUPACIONES.map((o) => (
              <button
                key={o}
                type="button"
                className="chip"
                aria-pressed={p.ocupacion === o}
                onClick={() => cambiar({ ocupacion: p.ocupacion === o ? null : o })}
              >
                {o}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="pf-empresa">¿Dónde trabajas?</label>
          <input
            id="pf-empresa"
            placeholder="Productora, empresa, banda o teatro"
            autoComplete="organization"
            value={p.empresa ?? ""}
            onChange={(e) => cambiar({ empresa: e.target.value.slice(0, 100) })}
          />
        </div>

        <div className="field">
          <label htmlFor="pf-ciudad">Ciudad</label>
          <input id="pf-ciudad" autoComplete="address-level2" value={p.ciudad} onChange={(e) => cambiar({ ciudad: e.target.value.slice(0, 60) })} />
        </div>

        <div className="field">
          <label htmlFor="pf-desc">Sobre ti</label>
          <textarea
            id="pf-desc"
            rows={4}
            placeholder="Ej.: Ingeniera de monitores con 8 años en festivales. Cuido el equipo como si fuera mío."
            value={p.descripcion ?? ""}
            onChange={(e) => cambiar({ descripcion: e.target.value.slice(0, MAX_DESCRIPCION) })}
          />
          <span className="hint">
            {(p.descripcion ?? "").length} / {MAX_DESCRIPCION}
          </span>
        </div>

        <div className="field">
          <label htmlFor="pf-enlace">Instagram o sitio web (opcional)</label>
          <input
            id="pf-enlace"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="@tuusuario o tusitio.com"
            value={p.enlace ?? ""}
            onChange={(e) => cambiar({ enlace: e.target.value.slice(0, 200) })}
          />
        </div>
      </form>

      {/* Vista previa */}
      <section className="perfil-previa">
        <span className="lbl">Así te ven las compañías</span>
        <div className="card">
          <TarjetaPerfil p={vista} fotoLocal={fotoNueva?.url} />
        </div>
      </section>

      {error && (
        <p className="form-err" role="alert">
          {error}
        </p>
      )}
      {listo && (
        <p className="form-ok" role="status">
          Listo: tu perfil quedó guardado.
        </p>
      )}
      <button type="submit" form="form-perfil" className="btn primary lg block" disabled={guardando || subiendo}>
        {guardando ? "Guardando…" : "Guardar perfil"}
      </button>
    </div>
  );
}
