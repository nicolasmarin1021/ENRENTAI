# Revisión del video 2 (modo Tengo · 30 s · 1080 x 1920)

## Decisiones
- Premisa pedida: «tengo equipo y no sé quién lo necesita: está quieto». Gancho con el calendario de diciembre
  todo libre («Tu equipo lleva 10→16 días quieto») y remate con el mismo calendario lleno («Días quieto: 0»).
- Pasos en el orden pedido: 1) Registra tu compañía → Ubica tu bodega → Transporte y técnico; 2) Publica tu
  inventario (Tomar foto, marca y modelo, categoría, unidades, precio, estado, Publicar equipo); 3) Responde y aparta
  (Panel: «Renta confirmada») → Calendario en tiempo real (sáb 13 y dom 14 pasan de 8 a 0 libres); 4) Conoce a quién
  le rentas (ventana con el perfil: trabajo, identidad verificada, rentas, ★ 4,8 y comentarios de otras compañías).
- Fidelidad: pantallas copiadas de mobile/src (registro.tsx, (tabs)/tarifas.tsx + entrega.tsx, equipo-editar/[id].tsx,
  (tabs)/inventario.tsx + agenda-stock.tsx, (tabs)/panel.tsx, ui/ventana.tsx + perfil-cliente.tsx), con sus textos,
  colores, radios y tamaños reales (puntos de iPhone x 1,6908). Ícono real (mobile/assets/images/icon.png), pin real
  del mapa (ui/mapa-html.ts), barra de pestañas del modo compañía (Rentas, Inventario, Generalidades, Cuenta).
- Lo dibujado a mano (no existe como pantalla de la app): el grupo de WhatsApp del comienzo, la cámara del iPhone,
  la barra de pestañas de iOS y el mapa (imitación del estilo «positron» de OpenFreeMap).
- Datos de ejemplo: Sonido Andino, Andrés Restrepo, Laura Gómez, ENR-4821, Shure SLX24/SM58 a $90.000 / 24 h.
- Música: se quitó (pedido de la dueña). Queda solo con efectos: renders/enrenta-show-tengo-equipos-sin-musica.mp4
  (−23,6 LUFS, pico −4,8 dBTP). La versión con el himno de rock sigue en renders/enrenta-show-tengo-equipos.mp4;
  para volver a ponerla, ver herramientas/sonidos2.py. Los cortes siguen en el ritmo que tenía la canción.

## Medido
- `check --safe-zone reels`: 0 errores. Mezcla: −15,1 LUFS, pico −1,4 dBTP, sin saturación. Nadie lo escuchó.
- Avisos que se dejan: texto chico dentro del celular (es la app a su tamaño real), «8 libres» tenue en el
  calendario oscuro (textura), contadores que cambian rápido, colores del chat tipo WhatsApp.

## Fotos (CC BY 2.0, hay que dar crédito al publicar)
Ver assets/img/fotos/CREDITOS.txt. Texto sugerido para la descripción del post:
«Fotos de equipo: SocialAlex, Public Domain Photos y audio-luci-store.it (CC BY 2.0)».

## Para editar
Las escenas se generaron con herramientas/gen2.py (+ gen2_piezas.py) y los sonidos con herramientas/sonidos2.py.
Se pueden editar los HTML de compositions/ directamente; si se vuelve a correr gen2.py, se sobrescriben.
