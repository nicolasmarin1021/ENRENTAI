import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, View } from "react-native";
import { useSesion, whatsappDe } from "@/lib/sesion";
import { mensajeError, supabase } from "@/lib/supabase";
import { mostrarWhatsApp } from "@/lib/whatsapp";
import { Aviso, Boton, Campo, Tarjeta, Texto } from "@/ui/base";
import { IconoWhatsApp } from "@/ui/iconos";
import { color } from "@/tema";

// El WhatsApp del cliente (perfiles.telefono). Es el número al que le escribe la compañía cuando
// acepta su solicitud. Se pide al rentar si falta, en Mis solicitudes y se cambia en el perfil.
// motivo: el texto de arriba cuando falta (cada pantalla explica para qué lo necesita).
// soloSiFalta: no se muestra si ya lo tiene (pero después de guardarlo sigue visible con el «Listo»).
export function MiWhatsApp({ motivo, soloSiFalta = false }: { motivo?: string; soloSiFalta?: boolean }) {
  const { usuario, whatsapp, recargarPerfil } = useSesion();
  const [valor, setValor] = useState("");
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  if (!usuario || (soloSiFalta && whatsapp && !listo && !editando)) return null;

  async function guardar() {
    const n = whatsappDe(valor);
    if (!n) return setError("Escribe tu celular de 10 dígitos, p. ej. 300 123 4567.");
    setOcupado(true);
    setError("");
    const { error: e } = await supabase.from("perfiles").update({ telefono: n }).eq("id", usuario!.id);
    if (e) {
      setOcupado(false);
      return setError(mensajeError(e, "No pudimos guardar tu WhatsApp. Revisa tu conexión e intenta de nuevo."));
    }
    await recargarPerfil();
    setOcupado(false);
    setEditando(false);
    setListo(true);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  // Ya lo tiene: se muestra y se puede cambiar.
  if (whatsapp && !editando) {
    return (
      <Tarjeta style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color.whatsapp, alignItems: "center", justifyContent: "center" }}>
            <IconoWhatsApp tam={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto v="fino">Tu WhatsApp</Texto>
            <Texto peso={600}>{mostrarWhatsApp(whatsapp)}</Texto>
          </View>
          <Boton
            titulo="Cambiar"
            tipo="enlace"
            onPress={() => {
              setValor(whatsapp.replace(/^57/, ""));
              setEditando(true);
              setListo(false);
            }}
          />
        </View>
        {listo ? <Aviso tono="ok" texto="Listo. Las compañías que acepten tus solicitudes te escriben a este número." /> : null}
      </Tarjeta>
    );
  }

  return (
    <Tarjeta style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color.whatsapp, alignItems: "center", justifyContent: "center" }}>
          <IconoWhatsApp tam={18} />
        </View>
        <Texto peso={600} style={{ flex: 1 }}>
          {whatsapp ? "Cambia tu WhatsApp" : "Agrega tu WhatsApp"}
        </Texto>
      </View>
      {!whatsapp && motivo ? <Texto v="fino">{motivo}</Texto> : null}
      <Campo
        etiqueta="Tu celular con WhatsApp"
        placeholder="300 123 4567"
        keyboardType="phone-pad"
        autoComplete="tel"
        value={valor}
        onChangeText={(v) => {
          setValor(v.slice(0, 20));
          setError("");
        }}
      />
      {error ? <Aviso tono="mal" texto={error} /> : null}
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Boton titulo="Guardar WhatsApp" tipo="whatsapp" chico cargando={ocupado} onPress={guardar} />
        {whatsapp ? <Boton titulo="Cancelar" tipo="enlace" onPress={() => setEditando(false)} /> : null}
      </View>
    </Tarjeta>
  );
}
