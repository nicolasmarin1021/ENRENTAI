# Revisión del video (ENRENTA SHOW · Instagram, 30 s, 1080 x 1920)

## Decisiones creativas
- Se construyó la idea A de `STORYLINES.md` («El show es el sábado»): un mismo pedido (8× Shure ULXD4, sáb 13 – dom 14 dic,
  Laureles) va de la necesidad al «Apartado para ti». No se construyeron B («Tipo gigante») ni C («El cable»).
- Pantallas de la app con los mismos textos de la app y de la demo de la portada web (datos de ejemplo:
  «Sonido Andino», ENR-4821). Los chats del comienzo («Audio Bodega», «Luces y Sonido», «Pipe RF») son inventados.
- Cierre: «Muy pronto» + «Gratis durante la BETA» (la app todavía no está en las tiendas).
- Todo lo que se lee queda entre y 269–1248 px (zona libre de Instagram Reels), salvo instantes en los que la cámara
  todavía no ha subido.

## Qué se midió y qué no
- `check --safe-zone reels`: 0 errores.
- Sonido: 42 efectos (bundled, licencia Pixabay) puestos en el pico de cada acción con `audio --json`.
  Se midió, nadie lo escuchó.
- Música (versión `renders/enrenta-show-instagram-rock.mp4`): himno de rock del catálogo de HeyGen
  («high-energy upbeat rock anthem, driving drums, gritty electric guitar riffs, stadium crowd chants», 150,9 BPM),
  en `assets/bgm/rock-himno.mp3`. Entra a los 6,735 s del tema para que el golpe de 34,815 s (donde sube la energía)
  caiga en la etiqueta SHOW (28,08 s del video) y la canción baje justo al final. La ráfaga pasó a 0,8 s por función
  (2 golpes) y desde 20,49 s los cortes caen en el ritmo; el sello cae en un golpe (19,29 s).
  Mezcla: −14,6 LUFS, pico −2,1 dBTP, sin saturación; los golpes graves bajados para no tapar la música.
  Otros candidatos medidos y descartados: cbebf539 (rock and roll vintage, sin subida), 2459cf5d (indie, solo 28 s),
  68e164ed (garage, 128 BPM), 702f3171 (indie plano).
- Fotos revisadas: un cuadro por escena, los 9 cortes, el sello y el logo.

## Avisos que se dejaron a propósito
- `line_unread` en los contadores del rider (0→8, 0→6, 0→2): es una cuenta, no un texto para leer.
- `text_below_floor` dentro del celular: textos secundarios de la app (19–26 px); los títulos miden 104–136 px.
- `contrast_aa_failure` en WhatsApp: son los colores reales de WhatsApp.
- `outside_safe_zone` a los 11,7 s y 18,3 s: la hoja del mapa y la semana aparecen abajo y la cámara las sube enseguida.

## Lo más débil y qué haría con más tiempo
- La primera imagen (miniatura) tiene la mitad de abajo vacía: en Instagram se puede escoger como portada el cuadro
  del logo (≈ 29 s).
- La ráfaga (20,4–24 s) da 0,9 s por función: se lee la idea, no cada palabra.
- Música: un tema de 120–128 BPM con el golpe en la etiqueta SHOW (28 s).
