# Correos de ENRENTA (plantillas de Supabase)

Se pegan a mano en Supabase: **Authentication → Emails → Templates**. En cada una, cambiar el asunto
(«Subject») y reemplazar todo el «Message body» por el contenido del archivo.

| Plantilla en Supabase | Asunto | Archivo |
|---|---|---|
| Confirm signup | Confirma tu cuenta en ENRENTA | `confirmar-cuenta.html` |
| Reset password | Tu código para cambiar la contraseña de ENRENTA | `cambiar-contrasena.html` |

- `{{ .ConfirmationURL }}` es el enlace y `{{ .Token }}` el código de 6 dígitos: no se deben borrar.
- La app usa sobre todo el código, porque en el iPhone el enlace no siempre abre la app.
- En la web el enlace solo sirve en el mismo navegador donde se pidió; si no, se usa el código.
- Si se cambian aquí, hay que volver a pegarlas en Supabase.
