# Bot de recordatorios por WhatsApp

Le escribe a cada compañía desde el WhatsApp de ENRENTA para que no se le quede nada sin definir:

- **Negociación sin definir** (aceptada hace más de 20 h, o con el show a menos de un día):
  «¿Se concretó la renta SOL-123 con Ana?» → botones **Renta confirmada** / **No se concretó**.
- **Equipo que ya debía volver** (2 h después de la recogida):
  «¿Ya volvió el equipo de la renta SOL-123?» → botones **Volvió sin novedades** / **Aún no**.

Cuando la compañía toca un botón, la solicitud se actualiza sola en el Panel y el bot le contesta
con lo que quedó hecho. Máximo 3 recordatorios por paso, uno por día (a las 9 a. m. o a las 5 p. m.).

Mientras el bot no esté activo, la app ya muestra el recordatorio dentro del Panel
(«⏰ Define si se concretó» y «Ya debían volver»).

## Qué se necesita

1. **El SQL 0015** ejecutado en Supabase (`supabase/migrations/0015_flujo_renta.sql`).
2. **Una cuenta de WhatsApp Business de Meta** (WhatsApp Cloud API) con un número para ENRENTA.
   Meta cobra un valor pequeño por cada recordatorio (mensajes de tipo «Utilidad»).

## Pasos para activarlo

### 1. En Meta (developers.facebook.com → tu app → WhatsApp)

- Copia el **Phone number ID** del número de ENRENTA.
- Crea un **token permanente** (Configuración del negocio → Usuarios del sistema → Generar token,
  con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`).
- Copia el **App Secret** (Configuración de la app → Básica).
- En **WhatsApp Manager → Plantillas**, crea dos plantillas, categoría **Utilidad**, idioma **Español**:

  **`enrenta_negociacion`**
  > Hola {{1}} 👋 ¿Se concretó la renta {{2}} con {{3}} ({{4}})? Toca un botón y actualizamos tu Panel de ENRENTA.

  Botones de respuesta rápida: `Renta confirmada` y `No se concretó` (en ese orden).

  **`enrenta_devolucion`**
  > Hola {{1}} 👋 ¿Ya volvió el equipo de la renta {{2}} con {{3}} ({{4}})? Mientras no lo marques, sigue ocupado en tu inventario.

  Botones de respuesta rápida: `Volvió sin novedades` y `Aún no` (en ese orden).

  ({{1}} = compañía, {{2}} = código, {{3}} = cliente, {{4}} = equipos.)

### 2. En Supabase → Edge Functions

- **Deploy a new function** → nombre `recordatorio-whatsapp` → pega el contenido de `index.ts`.
- En los ajustes de la función, **apaga «Enforce JWT verification»** (WhatsApp no manda la sesión de Supabase;
  la función revisa la firma de Meta y una clave propia).
- En **Secrets**, agrega:

  | Nombre | Valor |
  |---|---|
  | `WHATSAPP_TOKEN` | el token permanente |
  | `WHATSAPP_PHONE_ID` | el Phone number ID |
  | `WHATSAPP_APP_SECRET` | el App Secret |
  | `WHATSAPP_VERIFY_TOKEN` | una palabra que inventes (se usa en el paso 3) |
  | `RECORDATORIO_SECRETO` | otra palabra larga que inventes (se usa en el paso 4) |

### 3. El webhook en Meta (WhatsApp → Configuración)

- URL de devolución de llamada: `https://<tu-proyecto>.supabase.co/functions/v1/recordatorio-whatsapp`
- Token de verificación: el mismo `WHATSAPP_VERIFY_TOKEN`.
- Suscríbete al campo **messages**.

### 4. Supabase → Integrations → Cron

Crea un trabajo que llame a la función a las 9 a. m. y a las 5 p. m. de Colombia
(en el SQL Editor, cambiando `<tu-proyecto>` y `<RECORDATORIO_SECRETO>`):

```sql
select cron.schedule(
  'recordatorio-whatsapp',
  '0 14,22 * * *', -- 9 a. m. y 5 p. m. en Colombia (14:00 y 22:00 UTC)
  $$
  select net.http_post(
    url := 'https://<tu-proyecto>.supabase.co/functions/v1/recordatorio-whatsapp?tarea=recordar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-enrenta-secreto', '<RECORDATORIO_SECRETO>'),
    body := '{}'::jsonb
  );
  $$
);
```

(Si pide activar las extensiones `pg_cron` y `pg_net`, se activan en Database → Extensions.)

## Notas

- Los recordatorios llegan al **WhatsApp de cotizaciones** que cada compañía registró (Generalidades).
- Solo cambia la solicitud si el número que responde es el de esa compañía.
- «Renta confirmada» revisa otra vez que haya unidades libres; si no hay, el bot lo explica y no la confirma.
