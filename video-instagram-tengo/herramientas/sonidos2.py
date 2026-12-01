# Sonidos del video 2 (modo Tengo): efectos en el pico de cada acción y la música en su pista.
import sys, re, io

ruta = sys.argv[1]
vol = sys.argv[2] if len(sys.argv) > 2 else "0.6"

# (inicio, archivo, duración que suena, volumen, para qué)
S = [
    (0.407, "key-press", 0.3, 1.0, "dia 11"), (0.557, "key-press", 0.3, 0.9, "dia 12"), (0.707, "key-press", 0.3, 0.9, "dia 13"),
    (0.857, "key-press", 0.3, 0.9, "dia 14"), (1.007, "key-press", 0.3, 0.9, "dia 15"), (1.157, "key-press", 0.3, 1.0, "dia 16"),
    (2.37, "whoosh-short", 0.5, 0.6, "barrido gancho"),
    (2.91, "pop", 0.35, 0.5, "publicacion en el grupo"),
    (4.13, "pop", 0.35, 0.5, "0 respuestas"),
    (4.62, "whoosh", 0.5, 0.6, "iris azul"),
    (5.16, "pop", 0.35, 0.6, "cae el icono"),
    (5.66, "click", 0.3, 0.8, "toca el icono"),
    (6.07, "whoosh", 0.5, 0.7, "entra por el icono"),
    (7.255, "click-soft", 0.3, 0.8, "toca Tengo"),
    (7.955, "click", 0.3, 0.8, "toca Registrar mi compania"),
    (7.96, "typing", 1.0, 1.0, "escribe Sonido Andino"),
    (9.795, "click-soft", 0.3, 0.8, "toca la zona"),
    (10.28, "pop", 0.35, 0.6, "cae el pin de la bodega"),
    (10.48, "typing", 0.9, 0.8, "escribe tecnico y tarifa"),
    (10.78, "pop", 0.35, 0.35, "30 km"),
    (11.54, "whoosh", 0.5, 0.6, "barrido a inventario"),
    (12.415, "click", 0.3, 0.8, "toca +"),
    (13.095, "click-soft", 0.3, 0.8, "toca Tomar foto"),
    (13.46, "click", 0.3, 1.0, "obturador"),
    (13.81, "pop", 0.35, 0.35, "foto 1"), (13.94, "pop", 0.35, 0.3, "foto 2"), (14.07, "pop", 0.35, 0.3, "foto 3"),
    (13.76, "typing", 1.0, 0.9, "escribe la marca"),
    (14.675, "click-soft", 0.3, 0.5, "categoria"),
    (15.555, "click", 0.3, 0.8, "toca Publicar equipo"),
    (15.66, "pop", 0.35, 0.4, "aparece en el inventario"),
    (15.94, "whoosh-short", 0.5, 0.6, "barrido a rentas"),
    (16.42, "notification", 1.2, 0.5, "llega una solicitud"),
    (17.735, "click", 0.3, 0.8, "toca Renta confirmada"),
    (18.19, "whoosh-short", 0.5, 0.4, "pasa al calendario"),
    (18.65, "pop", 0.35, 0.5, "sab 13 queda ocupado"), (18.83, "pop", 0.35, 0.5, "dom 14 queda ocupado"),
    (20.34, "whoosh", 0.5, 0.6, "barrido a perfil"),
    (21.235, "click", 0.3, 0.8, "toca la proxima salida"),
    (21.27, "whoosh-short", 0.5, 0.35, "sube la ventana"),
    (21.78, "pop", 0.35, 0.35, "datos del perfil"),
    (22.84, "sparkle", 1.2, 0.3, "calificaciones"),
    (23.94, "whoosh", 0.5, 0.6, "barrido a la bodega"),
    (24.58, "pop", 0.35, 0.4, "rentado 1"), (24.94, "pop", 0.35, 0.35, "rentado 2"), (25.30, "pop", 0.35, 0.35, "rentado 3"),
    (26.34, "whoosh-short", 0.5, 0.5, "barrido al cierre"),
    (26.16, "impact-bass-2", 2.59, 0.16, "sube y golpea en SHOW"),
    (27.05, "pop", 0.35, 0.5, "conector XLR"),
    (28.27, "pop", 0.35, 0.45, "muy pronto"),
]
S.sort(key=lambda x: x[0])

pistas = []
lineas = []
for k, (t, f, d, v, nota) in enumerate(S, 1):
    p = next((i for i, fin in enumerate(pistas) if fin <= t + 1e-6), None)
    if p is None:
        pistas.append(0)
        p = len(pistas) - 1
    pistas[p] = t + d
    lineas.append(
        f'      <audio id="sfx-{k:02d}" class="clip" src="assets/sfx/{f}.mp3" data-start="{t:.3f}" '
        f'data-duration="{d}" data-track-index="{2 + p}" data-volume="{v}"></audio> <!-- {nota} -->'
    )

musica = (
    f'      <audio id="musica" class="clip" src="assets/bgm/rock-himno.mp3" data-start="1.3" data-duration="28.7" '
    f'data-media-start="0" data-track-index="8" data-volume="{vol}" data-fade-in="0.3" data-fade-out="0.8"></audio> '
    "<!-- el mismo himno de rock del video 1, desde su intro de guitarra: la banda entra con la revelacion (~4,8 s) "
    "y el golpe de 26,815 s del tema cae en la etiqueta SHOW (28,115 s del video) -->"
)

with io.open(ruta, encoding="utf-8") as fh:
    html = fh.read()
# Sin música (se pidió quitarla): solo efectos. Para volver a ponerla, agrega musica + "\n" al bloque.
bloque = "<!-- SONIDOS -->\n" + "\n".join(lineas) + "\n      <!-- /SONIDOS -->"
html = re.sub(r"<!-- SONIDOS -->(.*?<!-- /SONIDOS -->)?", lambda m: bloque, html, count=1, flags=re.S)
with io.open(ruta, "w", encoding="utf-8", newline="\n") as fh:
    fh.write(html)
print(len(lineas), "sonidos en", len(pistas), "pistas")
