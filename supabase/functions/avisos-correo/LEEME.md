# Correos de seguimiento de cada renta

Como el seguimiento de un pedido en Amazon o eBay: cada vez que una renta avanza, el cliente y la
compañía reciben un correo con el diseño de ENRENTA, el paso en el que va (barra de 4 pasos), las
**fotos y fichas de los equipos** (estado, medidas, peso, banda, qué incluye y precio por día), los
detalles de la renta y el total de referencia.

| Cuándo | Cliente (NECESITO) | Compañía (TENGO) |
|---|---|---|
| Solicitud nueva | ✅ «Recibimos tu solicitud» | ✅ «Tienes una nueva solicitud» |
| La compañía acepta (negociación) | ✅ «¡… aceptó tu solicitud!» | ✅ «Aceptaste la solicitud de …» |
| Renta confirmada | ✅ «El equipo está apartado para ti» | ✅ «Renta confirmada: el equipo quedó apartado» |
| Próxima a recoger (desde 24 h antes, de 7 a. m. a 9 p. m.) | ✅ «Mañana se recoge el equipo» | ✅ «Mañana recoges el equipo» |
| Equipo devuelto | ✅ «¡Gracias! Califica a la compañía» | ✅ «El equipo volvió. Califica al cliente» |
| Rechazada | ✅ con el motivo | — |
| Cancelada por el cliente | — | ✅ |
| No se concretó | a quien no lo marcó | a quien no lo marcó |

Los correos salen desde la dirección de ENRENTA con **Resend** (el mismo servicio que ya envía los
correos de confirmar cuenta y cambiar contraseña). Tardan menos de un minuto en llegar.

## Pasos para activarlo (una sola vez)

### 1. El SQL

Supabase → **SQL Editor** → New query → pega todo `supabase/migrations/0017_correos_seguimiento.sql` → **Run**.

Desde ese momento cada avance queda anotado en la tabla `avisos_correo` (todavía no sale ningún
correo). Los avisos de hace más de un día ya no se envían, así que no importa si los otros pasos se
hacen después.

### 2. Una clave de Resend

En **resend.com → API Keys → Create API Key** (permiso «Sending access»). Cópiala: solo se ve una vez.
No la pegues en ningún otro lado que no sea el paso 3.

Para el remitente usa una dirección del dominio que ya está verificado en Resend (la misma que está en
Supabase → Authentication → Emails → SMTP Settings → «Sender email»), por ejemplo `avisos@tudominio.com`.

### 3. La función en Supabase → Edge Functions

- **Deploy a new function** → **Via Editor** → nombre `avisos-correo` → borra lo que trae y pega todo
  el contenido de `supabase/functions/avisos-correo/index.ts` → **Deploy**.
- En los ajustes de la función (**Details**), **apaga «Verify JWT with legacy secret»** («Enforce JWT
  verification»): la función revisa su propia clave (`AVISOS_SECRETO`).
- En **Edge Functions → Secrets**, agrega:

  | Nombre | Valor |
  |---|---|
  | `RESEND_API_KEY` | la clave del paso 2 |
  | `CORREO_REMITENTE` | `ENRENTA <avisos@tudominio.com>` (con tu dominio) |
  | `AVISOS_SECRETO` | una palabra larga que inventes (se usa en el paso 4) |
  | `SITIO_URL` | *(opcional)* la dirección de la web de ENRENTA, p. ej. `https://www.tudominio.com`. Con ella, los correos traen el botón «Ver mi solicitud» / «Ir a mi Panel». Sin ella, el correo dice «Sigue tu renta en la app de ENRENTA». |
  | `CORREO_RESPONDER_A` | *(opcional)* a qué correo llegan las respuestas, p. ej. `hola@tudominio.com` |
  | `LOGO_URL` | *(opcional)* la dirección de una imagen del logo (PNG). Sin ella, el logo va en letras. |

### 4. Supabase Cron (revisa la cola cada minuto)

En **Database → Extensions** activa **pg_cron** y **pg_net** (si no lo están). Luego, en el
**SQL Editor**, cambia `<tu-proyecto>` y `<AVISOS_SECRETO>` y ejecuta:

```sql
select cron.schedule(
  'avisos-correo',
  '* * * * *', -- cada minuto (solo llama a la función si hay correos por enviar)
  $$ select public.avisos_correo_revisar(
       'https://<tu-proyecto>.supabase.co/functions/v1/avisos-correo',
       '<AVISOS_SECRETO>'
     ); $$
);
```

(`<tu-proyecto>` es lo que va antes de `.supabase.co` en Project Settings → Data API → Project URL.)

### 5. Probar

Haz una solicitud de prueba desde la app o la web. En menos de un minuto deben llegar dos correos: al
cliente y a la compañía. Para ver qué pasó con cada uno: **Table Editor → avisos_correo**
(`enviado_en` lleno = salió; `error` = por qué no salió).

## Notas

- **Correo de la compañía**: el «Correo de la compañía» que se escribió al registrarla; si no hay,
  el correo con el que el dueño entra a ENRENTA. **Correo del cliente**: el de su cuenta.
- Si un correo falla, se reintenta cada 5 minutos (máximo 5 veces).
- Para apagar los correos: `select cron.unschedule('avisos-correo');` en el SQL Editor.
- Las fotos son las del inventario de cada compañía (la primera de cada equipo). Si un equipo no tiene
  foto, sale un ícono de su categoría.
- Si se cambia `index.ts`, hay que volver a pegarlo en Supabase (Edge Functions → avisos-correo → Code).
