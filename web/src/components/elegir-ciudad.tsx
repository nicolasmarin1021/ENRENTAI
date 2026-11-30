"use client";

import { buscarDepartamento, capitalDe, ciudadDe, DEPARTAMENTOS, type Ciudad } from "@/lib/colombia";

// Departamento y ciudad (o municipio) de Colombia; la lista de ciudades depende del departamento.
// Igual que en la app (mobile/src/componentes/elegir-ciudad.tsx): al cambiar de departamento se
// elige su capital. Son dos campos `.field`: va dentro de un `.form-grid`.
export function ElegirCiudad({ valor, onCambio, id = "ciudad" }: { valor: Ciudad; onCambio: (c: Ciudad) => void; id?: string }) {
  const dep = buscarDepartamento(valor.departamento) ?? DEPARTAMENTOS[0];
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-dep`}>Departamento</label>
        <select id={`${id}-dep`} value={dep.nombre} onChange={(e) => onCambio(capitalDe(e.target.value))}>
          {DEPARTAMENTOS.map((d) => (
            <option key={d.nombre} value={d.nombre}>
              {d.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-ciudad`}>Ciudad o municipio</label>
        <select
          id={`${id}-ciudad`}
          value={valor.ciudad}
          onChange={(e) => {
            const c = ciudadDe(dep.nombre, e.target.value);
            if (c) onCambio(c);
          }}
        >
          {dep.municipios.map((m) => (
            <option key={m.nombre} value={m.nombre}>
              {m.nombre}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
