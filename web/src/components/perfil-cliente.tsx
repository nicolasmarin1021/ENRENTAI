/* eslint-disable @next/next/no-img-element -- fotos de perfil del bucket público "avatares" (o una vista previa blob:) */
import {
  enlaceAbrible,
  enlaceCorto,
  iniciales,
  mesAnio,
  plural,
  promedioCorto,
  textoProblema,
  urlAvatar,
  type PerfilCliente,
} from "@/lib/perfil";

// Lo que se ve del perfil de un cliente, igual que en la app (mobile/src/componentes/perfil-cliente.tsx).
// Sirve en el servidor y en el navegador (no guarda estado).

// La foto de perfil, o las iniciales si no tiene. src: una vista previa local (foto recién elegida).
export function Avatar({ nombre, foto, tam = 56, src }: { nombre: string; foto: string | null; tam?: number; src?: string }) {
  const url = src ?? (foto ? urlAvatar(foto) : null);
  return (
    <span className="avatar perfil-avatar" style={{ width: tam, height: tam, fontSize: Math.round(tam * 0.34) }} aria-hidden="true">
      {url ? <img src={url} alt="" loading="lazy" /> : iniciales(nombre || "?")}
    </span>
  );
}

// Estrellas de solo lectura: ★★★★☆
function Estrellas({ valor }: { valor: number }) {
  const llenas = Math.round(valor);
  return (
    <span className="estrellas" role="img" aria-label={`${valor} de 5 estrellas`}>
      {"★★★★★".slice(0, llenas)}
      <span className="vacias">{"★★★★★".slice(llenas)}</span>
    </span>
  );
}

// Lo que una compañía ve de quien le pide equipo.
export function TarjetaPerfil({ p, fotoLocal }: { p: PerfilCliente; fotoLocal?: string }) {
  const linea = [p.ocupacion, p.empresa].filter(Boolean).join(" · ");
  const vacio = !p.ocupacion && !p.empresa && !p.descripcion && !p.foto && !fotoLocal;
  return (
    <div className="perfil-c">
      <div className="perfil-c-cab">
        <Avatar nombre={p.nombre} foto={p.foto} src={fotoLocal} />
        <div>
          <b>{p.nombre || "Cliente"}</b>
          {linea && <span>{linea}</span>}
          <span className="fine">
            {p.ciudad}
            {p.miembro_desde ? ` · en ENRENTA desde ${mesAnio(p.miembro_desde)}` : ""}
          </span>
        </div>
      </div>

      {p.descripcion && <p className="perfil-c-desc">{p.descripcion}</p>}

      {(p.identidad_verificada || typeof p.rentas === "number" || p.enlace) && (
        <div className="perfil-c-datos">
          {p.identidad_verificada && <span className="tag ok">✓ Identidad verificada</span>}
          {typeof p.rentas === "number" && (
            <span className="tag">{p.rentas ? `${plural(p.rentas, "renta", "rentas")} en ENRENTA` : "Primera renta en ENRENTA"}</span>
          )}
          {p.enlace && (
            <a className="tag accent" href={enlaceAbrible(p.enlace)} target="_blank" rel="noopener noreferrer nofollow">
              ↗ {enlaceCorto(p.enlace)}
            </a>
          )}
        </div>
      )}

      {vacio && <p className="fine">Este cliente aún no completó su perfil.</p>}

      {p.calificacion !== undefined && <CalificacionesDeCompanias p={p} />}
    </div>
  );
}

// Lo que dicen de este cliente las compañías a las que les ha rentado (SQL 0011).
function CalificacionesDeCompanias({ p }: { p: PerfilCliente }) {
  const r = p.calificacion;
  const lista = p.calificaciones ?? [];
  if (!r || !r.total) {
    return (
      <div className="perfil-c-calif">
        <p className="fine">Todavía ninguna compañía ha calificado a este cliente.</p>
      </div>
    );
  }
  return (
    <div className="perfil-c-calif">
      <div className="perfil-c-resumen">
        <b>★ {promedioCorto(r.promedio)}</b>
        <span className="fine">{plural(r.total, "calificación", "calificaciones")} de compañías</span>
        {r.problemas > 0 && <span className="tag sm mal">⚠ {plural(r.problemas, "reporte", "reportes")}</span>}
      </div>
      <ul className="resenas">
        {lista.map((c, i) => (
          <li key={i}>
            <div className="resena-hd">
              <b>{c.compania || c.compania_nombre || "Una compañía"}</b>
              <Estrellas valor={c.estrellas} />
              <span className="fine">{mesAnio(c.creado)}</span>
            </div>
            {c.problema && <span className="tag sm mal perfil-c-problema">⚠ {textoProblema(c.problema)}</span>}
            {c.comentario && <p>{c.comentario}</p>}
            {c.respuesta && (
              <p className="respuesta">
                <b>Respuesta del cliente:</b> {c.respuesta}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
