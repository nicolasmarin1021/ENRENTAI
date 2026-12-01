import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSesion } from "@/lib/sesion";
import { supabase } from "@/lib/supabase";
import { Aviso, Boton, Campo, Texto } from "@/ui/base";
import { color, margen } from "@/tema";

const MIN_CLAVE = 8;
const SESION_VENCIDA = "Tu sesión venció. Pide el correo de nuevo con «¿Olvidaste tu contraseña?».";

function mensajeError(e: { code?: string; status?: number; name?: string }) {
  switch (e.code) {
    case "same_password":
      return "Esa ya es tu contraseña. Escribe una distinta.";
    case "weak_password":
      return `La contraseña es muy débil: usa al menos ${MIN_CLAVE} caracteres, con letras y números.`;
    case "reauthentication_needed":
      return "Por seguridad, sal de tu cuenta y usa «¿Olvidaste tu contraseña?» para cambiarla.";
    case "session_not_found":
    case "session_expired":
      return SESION_VENCIDA;
  }
  if (e.name === "AuthSessionMissingError") return SESION_VENCIDA;
  if (e.status === 429) return "Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.";
  return "No pudimos guardar la contraseña. Revisa tu conexión e intenta de nuevo.";
}

// Al terminar vuelve a las pestañas (y quita la ventana de Entrar si quedó debajo).
function terminar() {
  if (router.canDismiss()) router.dismissAll();
  else router.replace("/");
}

// Contraseña nueva. Llega aquí quien escribió el código de «¿Olvidaste tu contraseña?» o tocó el
// enlace del correo (lib/sesion.tsx abre la sesión), y también quien ya está adentro (Cuenta).
export default function NuevaClave() {
  const { listo, usuario, errorEnlace } = useSesion();
  const insets = useSafeAreaInsets();
  const [clave, setClave] = useState("");
  const [clave2, setClave2] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState(false);

  async function guardar() {
    if (clave.length < MIN_CLAVE || !/[a-zA-Z]/.test(clave) || !/\d/.test(clave))
      return setError(`La contraseña necesita al menos ${MIN_CLAVE} caracteres, con letras y números.`);
    if (clave !== clave2) return setError("Las contraseñas no coinciden.");
    setOcupado(true);
    setError("");
    const { error: e } = await supabase.auth.updateUser({ password: clave });
    setOcupado(false);
    if (e) return setError(mensajeError(e));
    setClave("");
    setClave2("");
    setHecho(true);
  }

  let contenido;
  if (!listo) {
    contenido = <Texto v="fino">Cargando…</Texto>;
  } else if (hecho) {
    contenido = (
      <>
        <Aviso tono="ok" texto="Listo: tu contraseña quedó cambiada. La próxima vez entra con ella." />
        <Boton titulo="Continuar" bloque onPress={terminar} />
      </>
    );
  } else if (!usuario) {
    contenido = (
      <>
        {errorEnlace ? <Aviso tono="mal" texto={errorEnlace} /> : null}
        <Texto>Para crear una contraseña nueva, ve a Entrar y toca «¿Olvidaste tu contraseña?». Te enviamos un correo con un código.</Texto>
        <Texto v="fino">Si acabas de tocar el enlace del correo, espera un momento mientras se abre tu sesión.</Texto>
        <Boton titulo="Ir a entrar" bloque onPress={() => router.replace("/entrar")} />
      </>
    );
  } else {
    contenido = (
      <>
        <Texto>Escribe la contraseña con la que vas a entrar de ahora en adelante.</Texto>
        <Texto v="fino">
          Cuenta: <Texto v="fino" peso={600}>{usuario.correo}</Texto>
        </Texto>
        <Campo
          etiqueta="Contraseña nueva"
          value={clave}
          onChangeText={setClave}
          secureTextEntry={!verClave}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          ayuda={`Mínimo ${MIN_CLAVE} caracteres, con letras y números.`}
          autoFocus
        />
        <Campo
          etiqueta="Repite la contraseña"
          value={clave2}
          onChangeText={setClave2}
          secureTextEntry={!verClave}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={guardar}
          error={clave2 && clave2.length >= clave.length && clave2 !== clave ? "No coincide con la contraseña." : undefined}
        />
        <Boton
          titulo={verClave ? "Ocultar contraseña" : "Ver contraseña"}
          tipo="enlace"
          onPress={() => setVerClave(!verClave)}
          style={{ alignSelf: "flex-end", marginTop: -8 }}
        />
        {error ? <Aviso tono="mal" texto={error} /> : null}
        <Boton titulo="Guardar contraseña" bloque cargando={ocupado} onPress={guardar} />
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.fondo }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ padding: margen, gap: 16, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
      >
        {contenido}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
