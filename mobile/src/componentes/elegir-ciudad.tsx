import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { buscarDepartamento, capitalDe, ciudadDe, coincideNombre, DEPARTAMENTOS, type Ciudad } from "@/lib/colombia";
import { Campo, estilos as base, Texto } from "@/ui/base";
import { Icono } from "@/ui/iconos";
import { Ventana } from "@/ui/ventana";
import { color, radio } from "@/tema";

// Departamento y ciudad (o municipio) de Colombia; la lista de ciudades depende del departamento.
// Igual que en la web (web/src/components/elegir-ciudad.tsx). Al cambiar de departamento se elige
// su capital y se abre de una vez la lista de sus ciudades.
export function ElegirCiudad({ valor, onCambio }: { valor: Ciudad; onCambio: (c: Ciudad) => void }) {
  const [lista, setLista] = useState<"departamento" | "ciudad" | null>(null);
  const [texto, setTexto] = useState("");
  const dep = buscarDepartamento(valor.departamento) ?? DEPARTAMENTOS[0];

  function abrir(l: "departamento" | "ciudad") {
    setTexto("");
    setLista(l);
  }

  const opciones =
    lista === "departamento"
      ? DEPARTAMENTOS.map((d) => d.nombre).filter((n) => coincideNombre(n, texto))
      : dep.municipios.map((m) => m.nombre).filter((n) => coincideNombre(n, texto));
  const elegido = lista === "departamento" ? dep.nombre : valor.ciudad;

  function elegir(nombre: string) {
    if (lista === "departamento") {
      if (nombre !== dep.nombre) onCambio(capitalDe(nombre));
      abrir("ciudad");
      return;
    }
    const c = ciudadDe(dep.nombre, nombre);
    if (c) onCambio(c);
    setLista(null);
  }

  return (
    <View style={estilos.fila}>
      <Caja etiqueta="Departamento" valor={dep.nombre} onPress={() => abrir("departamento")} />
      <Caja etiqueta="Ciudad o municipio" valor={valor.ciudad} onPress={() => abrir("ciudad")} />
      <Ventana
        visible={lista !== null}
        onCerrar={() => setLista(null)}
        titulo={lista === "departamento" ? "Elige el departamento" : `Ciudad o municipio`}
        sub={lista === "departamento" ? "Los 32 departamentos y Bogotá" : `${dep.nombre} · ${dep.municipios.length} municipios`}
      >
        {lista === "ciudad" && dep.municipios.length > 1 ? (
          <Pressable onPress={() => abrir("departamento")} accessibilityRole="button" style={estilos.otroDep}>
            <Icono n="atras" tam={15} tinta={color.acento} grosor={2} />
            <Texto v="fino" peso={600} tono={color.acento}>
              Cambiar de departamento
            </Texto>
          </Pressable>
        ) : null}
        {(lista === "departamento" ? DEPARTAMENTOS.length : dep.municipios.length) > 8 ? (
          <Campo
            etiqueta="Buscar"
            placeholder={lista === "departamento" ? "Ej.: Valle" : "Escribe el nombre"}
            value={texto}
            onChangeText={setTexto}
            autoCorrect={false}
            returnKeyType="search"
          />
        ) : null}
        <View accessibilityRole="radiogroup">
          {opciones.map((n) => {
            const activo = n === elegido;
            return (
              <Pressable
                key={n}
                onPress={() => elegir(n)}
                accessibilityRole="radio"
                accessibilityState={{ selected: activo }}
                style={({ pressed }) => [estilos.opcion, pressed && { backgroundColor: color.superficie2 }]}
              >
                <Texto peso={activo ? 600 : 400} tono={activo ? color.acento : undefined} style={{ flex: 1 }}>
                  {n}
                </Texto>
                {activo ? <Icono n="check" tam={18} tinta={color.acento} grosor={2.2} /> : null}
              </Pressable>
            );
          })}
          {!opciones.length ? <Texto v="fino">No encontramos «{texto.trim()}».</Texto> : null}
        </View>
      </Ventana>
    </View>
  );
}

// Una caja que parece un campo y abre la lista.
function Caja({ etiqueta, valor, onPress }: { etiqueta: string; valor: string; onPress: () => void }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Texto peso={500} style={{ fontSize: 14 }}>
        {etiqueta}
      </Texto>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${valor}. Cambiar`}
        style={({ pressed }) => [base.input, estilos.caja, pressed && { backgroundColor: color.superficie2 }]}
      >
        <Texto numberOfLines={1} style={{ flex: 1 }}>
          {valor}
        </Texto>
        <View style={{ transform: [{ rotate: "90deg" }] }}>
          <Icono n="flecha" tam={16} tinta={color.suave} grosor={2} />
        </View>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: "row", gap: 10 },
  caja: { flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 10 },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.linea,
    borderRadius: radio.sm,
  },
  otroDep: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingVertical: 2 },
});
