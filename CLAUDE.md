# ENRENTA · guía para Claude

Marketplace para rentar equipos para shows en toda Colombia (empezó en Medellín). Hoy funciona la **BETA** (modelo de conexión):
el cliente arma su pedido, ve compañías con equipo libre y cotiza por WhatsApp; ENRENTA no cobra ni pide depósito.
El modelo completo (pagos, depósitos) está guardado en la rama `modelo-full` y el tag `modelo-full-v1`.

## Cómo trabajar con la dueña del proyecto
- Responder **siempre en español**, en palabras sencillas: no programa. Mensajes cortos.
- Hacer commit y push **solo cuando lo pida**. Se trabaja en la rama `beta` (nunca en `main`).
- Para ahorrar consumo: no probar en el navegador los cambios pequeños salvo que lo pida; juntar pasos.
- Nunca pedir ni escribir contraseñas, ni imprimir las claves de `web/.env.local`. No entrar con su cuenta:
  las pantallas que necesitan sesión se prueban con una página temporal `mobile/src/app/zz-prueba.tsx`
  con datos de ejemplo, que se borra al terminar.

## Estructura
- `web/` — Next.js 16 + Supabase (la web de la BETA).
- `mobile/` — app Expo SDK 58 (iPhone con Expo Go): rutas en `src/app` (expo-router), React Compiler.
  - Pestañas cliente: `buscar` (Buscar equipos + subpanel Explorar), `guardados`, `rider`, `solicitudes`.
    Compañía: `panel`, `inventario`, `tarifas`. Siempre: `cuenta`. Selector Necesito | Tengo arriba a la derecha.
  - UI propia en `src/ui/base.tsx` (Texto, Boton, Campo, Chip, Aviso, Tarjeta, Pantalla…), colores en `src/tema.ts`.
  - Datos en `src/lib/` (catalogo, pedido, sesion, perfil, calificaciones, verificacion…). Fechas a mano (Colombia, UTC−5).
- `supabase/migrations/` — SQL 0001 a 0018. La dueña los ejecuta en el SQL Editor de Supabase (0001 a 0015 ya
  ejecutados; 0016, el cliente confirma y su WhatsApp, y 0017, correos de seguimiento, y 0018, lista de espera de la BETA, pueden estar pendientes).
  Si falta un SQL, la app muestra «Falta ejecutar el SQL 00XX…».

## Comandos (Windows)
- PowerShell bloquea `npm.ps1`: usar `npm.cmd` / `npx.cmd`. En Bash: `export PATH="/c/Program Files/nodejs:$PATH"`.
- No usar `node -e` con comillas invertidas desde Bash (ha dañado archivos): editar con Edit/Write o scripts de Python.
- Revisar la app: en `mobile/`, `npx tsc --noEmit` y `npx eslint src app.config.ts` (no `npx expo lint`).
- Servidor para el iPhone: en `mobile/`, `npx.cmd expo start --clear` en una pestaña de terminal. La IP del
  computador cambia a veces: hay que escanear el QR nuevo. Vista previa en el navegador: `.claude/launch.json`,
  configuración `enrenta-movil-web`. Las rutas tipadas nuevas aparecen cuando el servidor está corriendo.

## Detalles que ya se decidieron
- Landing para redes `enrentashow.com/beta` (`web/src/app/beta`, piezas en `components/beta/`): solo recoge correos
  (y si tiene o necesita equipos) en la tabla `lista_beta` (SQL 0018, función `inscribir_beta`); va sin cabecera, pie
  ni enlaces a la web o la app. Fecha de salida en `lib/beta.ts` (hoy 2026-12-09, con cuenta regresiva; `null` = «Muy pronto»).
  `?de=instagram` en el enlace guarda de dónde llegó. Los admins ven los correos en `/admin/lista-beta`
  (menú de la cuenta; filtros, copiar y bajar a Excel); el SQL 0018 solo deja leer la tabla a un admin.
- Seguimiento de cada renta en 4 pasos (app, SQL 0015): «Rentar» en el rider solo crea la solicitud (no abre WhatsApp).
  Panel TENGO: Solicitudes (aceptar → abre WhatsApp al cliente con el rider, o rechazar) → Negociación («Renta confirmada»
  aparta el equipo, o «No se concretó») → Rentado (hasta marcar «Volvió sin novedades»/«Con novedad»; si ya debía volver,
  sigue ocupando el equipo) → Reseñas (calificar al cliente). Estados: pendiente → aceptada → confirmada → completada
  (o rechazada / no_concretada / cancelada). Gráfico en `componentes/flujo-renta.tsx`, acciones en `lib/flujo.ts`.
  Bot de recordatorios por WhatsApp: `supabase/functions/recordatorio-whatsapp` (escrito pero NO implementado: la dueña
  decidió no activarlo por ahora; no contar con él).
  Correos de seguimiento (como el de un pedido): SQL 0017 + `supabase/functions/avisos-correo` (un solo `index.ts`,
  sin librerías, se pega en Supabase; envía con la API de Resend). Cada avance (solicitud, aceptada, confirmada,
  próxima a recoger, devuelta, rechazada, cancelada, no se concretó) anota un aviso por persona en `avisos_correo`;
  Supabase Cron llama cada minuto a `avisos_correo_revisar`. Diseño igual a la web (Space Grotesk, lavanda, barra de
  4 pasos, fotos y fichas de los equipos). Activación paso a paso en su LEEME.
  El cliente también responde «¿Se concretó?» en Mis solicitudes (SQL 0016, `cliente_confirmar`): «Sí» solo avisa a la
  compañía; «No» cierra como no_concretada. Su WhatsApp (perfiles.telefono) se pide al rentar si falta, en Mis solicitudes
  y en el perfil (`componentes/mi-whatsapp.tsx`); el SQL 0016 lo copia del registro al perfil.
  La web tiene el mismo flujo: `lib/flujo.ts`, `lib/flujo-servidor.ts`, `components/flujo-renta.tsx`,
  `components/tengo/panel-pasos.tsx` (mapa de los 4 pasos, `?paso=`), `components/acciones-flujo.tsx` y `components/mi-whatsapp.tsx`;
  estilos en la sección «Flujo de 4 pasos» de `globals.css`. `responder_reserva` (flujo viejo) sigue en el SQL pero ya no se usa.
- Entrada en la app: correo + contraseña (registro con nombre, celular, correo y contraseña; Supabase confirma
  por correo). La web entra igual: correo + contraseña, registro completo y el correo solo confirma la cuenta.
  «¿Olvidaste tu contraseña?» (app y web): `resetPasswordForEmail` → código (`verifyOtp` recovery) o enlace →
  pantalla `nueva-clave` (app `src/app/nueva-clave.tsx`, web `/nueva-clave` + `FormNuevaClave`), que también abre
  «Cambiar contraseña» (Cuenta en la app; /necesito y /tengo en la web). Los correos salen por SMTP propio (Resend) y
  sus plantillas en español están en `supabase/plantillas-correo/` (se pegan a mano en Supabase; deben traer `{{ .Token }}`).
- La ubicación de cada compañía (pin en Tarifas) es la misma del mapa de Buscar equipos y Explorar.
- Chat interno (app): el cliente pregunta a una compañía sin cotizar (no aparta equipos) con «Hacer una pregunta»;
  bandeja en `mensajes` (acceso en Mis solicitudes y en el Panel), conversación en `chat/[id]`. La web también lo tiene:
  botón «Preguntar» (`boton-preguntar.tsx`), `/necesito/chats` y `/tengo/mensajes`.
- Cotización en PDF (como la web): `mobile/src/lib/cotizacion.ts` (expo-print + expo-sharing). Botón en el Rider (junto a Agendar) y en cada solicitud (cliente y compañía).
- Mapa (app): MapLibre + OpenFreeMap (gratis, sin claves) dentro de una vista web, igual en iPhone y Android: `mobile/src/ui/mapa.tsx` y `mapa-html.ts`. Necesita internet.
- En el mapa no se muestran precios sino referencias de equipo (exacto o «≈» equivalente).
- Toda Colombia: en «¿Dónde?» del pedido, en el registro de compañía y en la ubicación de la bodega se elige
  departamento y ciudad/municipio (`ElegirCiudad`, web `components/elegir-ciudad.tsx`, app `componentes/elegir-ciudad.tsx`).
  La lista sale de `lib/colombia.ts` (DIVIPOLA del DANE, 33 departamentos y 1.122 municipios; si se cambia, igual en web y app).
  El mapa se limita a Colombia (`LIMITES` en `lib/geo.ts`). Las compañías a menos de `RADIO_CERCA_KM` del show van
  primero y el mapa de resultados se encuadra en ellas. Zona de la bodega: sector en Medellín (`ZONAS`), si no el municipio.
  La ciudad del show se agrega a la dirección de la solicitud (`direccionCompleta`) y al WhatsApp; no necesitó SQL.
- Movimiento: la web lo tiene en la sección «Movimiento» de `globals.css` + `components/movimiento.tsx`; la app en
  `mobile/src/ui/movimiento.tsx` (lo usan las piezas de `ui/base.tsx`). El anuncio «Lo que viene» (ENRENTA completa,
  con viñetas animadas) está en las dos: web `anuncio-full.tsx`, app `componentes/anuncio-full.tsx` (sale una vez cada 7 días).
  El inicio de la app (Bienvenida) es un abrebocas como la portada web: `mobile/src/componentes/inicio/`.
- La web ya tiene, como la app: subpaneles Buscar equipos | Explorar (`/explorar?vista=explorar`, lista o mapa),
  Guardados (♡, en el navegador, `/guardados`) y la verificación de identidad (`/necesito/verificacion`,
  `/tengo/verificacion`, revisión en `/admin/verificaciones`) y el perfil del cliente como en la app: `/necesito/perfil`
  (foto en el bucket `avatares`, mismos campos y % de avance, su WhatsApp y «Lo que dicen las compañías» con respuesta),
  acceso en `/necesito` y en el menú de la cuenta (que muestra la foto); datos en `lib/perfil.ts`, piezas en
  `components/perfil-cliente.tsx`, `perfil-editor.tsx` y `mis-calificaciones.tsx`. La compañía ve el perfil y las
  calificaciones del cliente en cada solicitud (Panel y `/reservas/[id]`). También tiene Agendar, Generalidades (antes Tarifas),
  solicitudes agrupadas por día (Hoy, Ayer…) y la cotización en PDF para cliente y compañía.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost). On this computer graphify is at `C:\Users\Maria Fernanda\AppData\Roaming\Python\Python312\Scripts\graphify.exe` (not on PATH).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
