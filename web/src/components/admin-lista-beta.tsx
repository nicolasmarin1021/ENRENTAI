"use client";

import { useState } from "react";
import s from "./admin-lista-beta.module.css";

// Vista del admin de la lista de espera (app/admin/lista-beta): cuántos se inscribieron, de qué red
// llegaron, la lista para filtrar, y botones para copiar los correos o bajarlos a Excel.

export type FilaBeta = {
  id: number;
  correo: string;
  perfil: "compania" | "cliente";
  origen: string | null;
  creado: string;
  fecha: string; // ya formateada en el servidor
};

type Filtro = "todos" | "compania" | "cliente";

const PERFIL: Record<FilaBeta["perfil"], string> = { compania: "Tiene equipos", cliente: "Necesita equipos" };

// Excel en Colombia separa columnas con «;». Cada valor va entre comillas por si trae caracteres raros.
function armarCsv(filas: FilaBeta[]) {
  const celda = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lineas = [
    ["Correo", "Perfil", "Origen", "Fecha"].map(celda).join(";"),
    ...filas.map((f) => [f.correo, PERFIL[f.perfil], f.origen ?? "directo", f.creado.slice(0, 16).replace("T", " ")].map(celda).join(";")),
  ];
  return "﻿" + lineas.join("\r\n"); // la marca del inicio hace que Excel lea bien las tildes
}

export function AdminListaBeta({ filas }: { filas: FilaBeta[] }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [aviso, setAviso] = useState("");

  const vista = filtro === "todos" ? filas : filas.filter((f) => f.perfil === filtro);
  const companias = filas.filter((f) => f.perfil === "compania").length;
  const origenes = Object.entries(
    filas.reduce<Record<string, number>>((a, f) => {
      const o = f.origen ?? "directo";
      a[o] = (a[o] ?? 0) + 1;
      return a;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(vista.map((f) => f.correo).join(", "));
      setAviso(`${vista.length} correo${vista.length === 1 ? "" : "s"} copiado${vista.length === 1 ? "" : "s"}.`);
    } catch {
      setAviso("No se pudo copiar. Usa «Descargar para Excel».");
    }
  }

  function descargar() {
    const url = URL.createObjectURL(new Blob([armarCsv(vista)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `lista-espera-enrenta-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const FILTROS: { valor: Filtro; texto: string; n: number }[] = [
    { valor: "todos", texto: "Todos", n: filas.length },
    { valor: "compania", texto: "Tienen equipos", n: companias },
    { valor: "cliente", texto: "Necesitan equipos", n: filas.length - companias },
  ];

  return (
    <div className={s.lista}>
      <div className="page-hd">
        <div>
          <h1 className="title-lg">Lista de espera</h1>
          <p className="muted">Los correos que dejaron en enrentashow.com/beta. Solo los admins ven esta página.</p>
        </div>
      </div>

      <div className={s.cifras}>
        <div className={s.cifra}>
          <b>{filas.length}</b>
          <span>Inscritos</span>
        </div>
        <div className={s.cifra}>
          <b>{companias}</b>
          <span>Tienen equipos</span>
        </div>
        <div className={s.cifra}>
          <b>{filas.length - companias}</b>
          <span>Necesitan equipos</span>
        </div>
      </div>

      {origenes.length > 0 && (
        <p className={s.origenes}>
          <span>De dónde llegaron:</span>
          {origenes.map(([o, n]) => (
            <span key={o} className={s.origen}>
              {o} <b>{n}</b>
            </span>
          ))}
        </p>
      )}

      {filas.length === 0 ? (
        <div className="card">
          <p>Todavía no hay correos. Comparte enrentashow.com/beta en tus redes (por ejemplo enrentashow.com/beta?de=instagram).</p>
        </div>
      ) : (
        <div className="card">
          <div className={s.barra}>
            <div className="chips">
              {FILTROS.map((f) => (
                <button key={f.valor} type="button" className="chip" aria-pressed={filtro === f.valor} onClick={() => setFiltro(f.valor)}>
                  {f.texto} <span className="chip-sub">{f.n}</span>
                </button>
              ))}
            </div>
            <div className={s.acciones}>
              <button type="button" className="btn sm" onClick={copiar} disabled={vista.length === 0}>
                Copiar correos
              </button>
              <button type="button" className="btn sm primary" onClick={descargar} disabled={vista.length === 0}>
                Descargar para Excel
              </button>
            </div>
          </div>
          {aviso && (
            <p className="form-ok" role="status">
              {aviso}
            </p>
          )}

          <div className={s.tablaCaja}>
            <table className={s.tabla}>
              <thead>
                <tr>
                  <th>Correo</th>
                  <th>Perfil</th>
                  <th>Origen</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {vista.map((f) => (
                  <tr key={f.id}>
                    <td className={s.correo}>{f.correo}</td>
                    <td>
                      <span className={f.perfil === "compania" ? s.tiene : s.necesita}>{PERFIL[f.perfil]}</span>
                    </td>
                    <td className="muted">{f.origen ?? "directo"}</td>
                    <td className="muted">{f.fecha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
