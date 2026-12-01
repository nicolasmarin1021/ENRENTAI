# Piezas comunes para escribir las escenas del video 2 (modo Tengo). Las importa gen2.py.
import html as _html

FUENTES = """
    @font-face { font-family: "Space Grotesk"; src: url("assets/fonts/SpaceGrotesk_400Regular.ttf"); font-weight: 400; }
    @font-face { font-family: "Space Grotesk"; src: url("assets/fonts/SpaceGrotesk_500Medium.ttf"); font-weight: 500; }
    @font-face { font-family: "Space Grotesk"; src: url("assets/fonts/SpaceGrotesk_600SemiBold.ttf"); font-weight: 600; }
    @font-face { font-family: "Space Grotesk"; src: url("assets/fonts/SpaceGrotesk_700Bold.ttf"); font-weight: 700; }
    @font-face { font-family: "Space Mono"; src: url("assets/fonts/SpaceMono-400.woff2"); font-weight: 400; }
    @font-face { font-family: "Space Mono"; src: url("assets/fonts/SpaceMono-700.woff2"); font-weight: 700; }"""

AYUDAS_JS = """
      const P = 1.6908; // 1 punto del iPhone = 1,6908 px del video
      const pt = (x, y) => ({ x: P * (12 + x), y: P * (12 + y) }); // punto de la pantalla -> píxel dentro de .camara
      function entran(sel, t) {
        gsap.utils.toArray(sel + " .p").forEach((p, i) => {
          tl.fromTo(p, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.15, ease: "power2.out" }, t + i * 0.07);
        });
      }
      function salen(sel, t) {
        gsap.utils.toArray(sel + " .p").forEach((p, i) => {
          tl.to(p, { opacity: 0, filter: "blur(8px)", duration: 0.14, ease: "power2.in" }, t + i * 0.03);
        });
      }
      // El dedo va de a hasta b y toca; devuelve el momento del toque.
      function tocar(sel, a, b, t, d) {
        d = d || 0.36;
        tl.fromTo(sel, { x: a.x, y: a.y, opacity: 0, scale: 1 }, { x: b.x, y: b.y, opacity: 1, duration: d, ease: "power2.inOut", immediateRender: false }, t);
        tl.to(sel, { scale: 0.78, duration: 0.07, ease: "power2.in" }, t + d + 0.03);
        tl.to(sel, { scale: 1, duration: 0.12, ease: "power2.out" }, t + d + 0.1);
        return t + d + 0.1;
      }
      function suelta(sel, t, a) {
        tl.to(sel, { x: a.x, y: a.y, opacity: 0, duration: 0.26, ease: "power2.in" }, t);
      }
      // Escribe letra por letra (cada letra es un <span class="l">).
      function escribe(sel, t, paso) {
        paso = paso || 0.045;
        const ph = document.querySelector(sel + " .ph");
        if (ph) tl.set(ph, { display: "none" }, t);
        gsap.utils.toArray(sel + " .l").forEach((s, i) => tl.set(s, { display: "inline" }, t + i * paso));
      }
      // Lo que se toca se hunde un instante.
      function hunde(sel, t) {
        tl.to(sel, { scale: 0.95, duration: 0.07, ease: "power2.in" }, t);
        tl.to(sel, { scale: 1, duration: 0.14, ease: "power2.out" }, t + 0.07);
      }
"""


def esc(t):
    return _html.escape(t, quote=False)


def letras(t):
    return "".join('<span class="l">' + (" " if c == " " else esc(c)) + "</span>" for c in t)


SENAL = '<svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>'
WIFI = '<svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M8 11.6 5.7 9.2a3.3 3.3 0 0 1 4.6 0z"/><path d="M3.3 6.8a6.7 6.7 0 0 1 9.4 0l-1.4 1.5a4.6 4.6 0 0 0-6.6 0z"/><path d="M1 4.5a9.9 9.9 0 0 1 14 0l-1.4 1.5a7.9 7.9 0 0 0-11.2 0z"/></svg>'
BATERIA = '<svg width="27" height="13" viewBox="0 0 27 13" fill="currentColor"><rect x=".5" y=".5" width="23" height="12" rx="3.6" fill="none" stroke="currentColor" opacity=".4"/><rect x="2.2" y="2.2" width="19.6" height="8.6" rx="2.2"/><path d="M25 4.4v4.2c.8-.3 1.3-1.1 1.3-2.1s-.5-1.8-1.3-2.1z" opacity=".45"/></svg>'


def estado(blanco=False):
    return ('<div class="estado' + (" blanco" if blanco else "") + '" data-layout-allow-overlap data-layout-allow-occlusion><span>9:41</span>'
            '<span style="display:flex;align-items:center;gap:6px">' + SENAL + WIFI + BATERIA + "</span></div>")


LETRAS_LOGO = ('<rect x="0" y="0" width="13" height="100"/><rect x="0" y="0" width="54" height="13"/><rect x="0" y="43.5" width="48" height="13"/>'
               '<rect x="0" y="87" width="54" height="13"/><rect x="66" y="0" width="13" height="100"/><rect x="119" y="0" width="13" height="100"/>'
               '<polygon points="66,0 81,0 132,100 117,100"/><rect x="228" y="0" width="13" height="100"/><rect x="228" y="0" width="54" height="13"/>'
               '<rect x="228" y="43.5" width="48" height="13"/><rect x="228" y="87" width="54" height="13"/><rect x="294" y="0" width="13" height="100"/>'
               '<rect x="347" y="0" width="13" height="100"/><polygon points="294,0 309,0 360,100 345,100"/><rect x="372" y="0" width="62" height="13"/>'
               '<rect x="396.5" y="0" width="13" height="100"/><polygon points="432,100 446.5,100 476.5,0 462,0"/><polygon points="461.5,0 476,0 506,100 491.5,100"/>'
               '<rect x="452" y="62" width="34" height="13"/>')
SHOW_S = "M38 -26.25 H23.5 Q17.75 -26.25 17.75 -20.625 Q17.75 -15 23.5 -15 H28.5 Q34.25 -15 34.25 -9.375 Q34.25 -3.75 28.5 -3.75 H14"
SHOW_L = ("M42 -30 h7.5 v11.25 h9 V-30 h7.5 V0 h-7.5 v-11.25 h-9 V0 H42 Z M79 -30 H87 Q96 -30 96 -21 V-9 Q96 0 87 0 H79 Q70 0 70 -9 V-21 Q70 -30 79 -30 Z "
          "M80 -22.5 Q77.5 -22.5 77.5 -20 V-10 Q77.5 -7.5 80 -7.5 H86 Q88.5 -7.5 88.5 -10 V-20 Q88.5 -22.5 86 -22.5 Z "
          "M100 -30 H108 L111 -17.143 L114 -30 H122 L125 -17.143 L128 -30 H136 L129 0 H121 L118 -12.857 L115 0 H107 Z")
CABLE = "M5.1 26 A26.9 26.9 0 1 1 58.9 26 A26.9 26.9 0 1 1 5.1 26 M5.1 26 V91.5 A4.2 4.2 0 0 0 13.5 91.5 V45 M49.3 46.6 L64 88 Q73.9 116 90 116 H188"

# Logo de la barra de las pestañas (Logo alto 18 de mobile/src/ui/marca.tsx).
LOGO_APP = ('<svg width="67" height="21.5" viewBox="-2 -16 536 172" aria-label="ENRENTA SHOW"><g fill="#1E2230">' + LETRAS_LOGO + "</g>"
            '<g transform="translate(144 0)"><path d="' + CABLE + '" fill="none" stroke="#3B5BDB" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'
            '<circle cx="32" cy="26" r="21.5" fill="#1E2230"/><circle cx="24.5" cy="21.8" r="3.6" fill="#fff"/><circle cx="39.5" cy="21.8" r="3.6" fill="#fff"/>'
            '<circle cx="32" cy="35.2" r="3.6" fill="#fff"/><polygon points="182,111.5 196,109.5 196,122.5 182,120.5" fill="#1E2230"/>'
            '<rect x="196" y="107.5" width="28" height="17" rx="3.5" fill="#1E2230"/><rect x="224" y="109" width="15" height="14" rx="2" fill="#9EA3AD"/></g>'
            '<g transform="translate(373.5 144) skewX(-12)"><rect x="0" y="-38" width="150" height="46" rx="10" fill="#1E2230"/>'
            '<path d="' + SHOW_S + '" fill="none" stroke="#fff" stroke-width="7.5"/><path d="' + SHOW_L + '" fill="#fff" fill-rule="evenodd"/></g></svg>')


def barra(idp, tengo, animado=False):
    """Barra fija de las pestañas: logo + Necesito | Tengo. Con animado=True el interruptor arranca en Necesito."""
    est = "width:90px;transform-origin:0 50%;"
    if tengo and not animado:
        est += "transform:translateX(92px) scaleX(0.7556);"
    nec_on = " on" if (not tengo or animado) else ""
    ten_on = " on" if (tengo and not animado) else ""
    return ('<div class="barra-sup" data-layout-allow-overlap data-layout-allow-occlusion>' + LOGO_APP + '<div class="selector">'
            '<i id="' + idp + '-pill" class="sel-pill" style="' + est + '"></i>'
            '<span id="' + idp + '-nec" class="sel-op' + nec_on + '" style="width:90px;justify-content:center">Necesito</span>'
            '<span id="' + idp + '-ten" class="sel-op' + ten_on + '" style="width:68px;justify-content:center">Tengo</span></div></div>')


def _svg(cuerpo, activo):
    lleno = ' fill="currentColor" fill-opacity=".16"' if activo else ' fill="none"'
    return ('<svg width="25" height="25" viewBox="0 0 24 24"' + lleno + ' stroke="currentColor" stroke-width="' + ("2" if activo else "1.7") +
            '" stroke-linecap="round" stroke-linejoin="round">' + cuerpo + "</svg>")


ICONOS_TAB = {
    "rentas": '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    "inventario": '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9M7.8 5.2l8.4 4.5" fill="none"/>',
    "generalidades": '<circle cx="12" cy="12" r="9"/><path d="M14.6 9.3c-.4-1-1.4-1.6-2.6-1.6-1.5 0-2.6.8-2.6 2 0 2.8 5.4 1.5 5.4 4.4 0 1.2-1.1 2.1-2.8 2.1-1.3 0-2.4-.6-2.8-1.7M12 6v1.7M12 16.2V18" fill="none"/>',
    "cuenta": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3" fill="none"/><path d="M6.3 18.4c1.2-2.2 3.3-3.4 5.7-3.4s4.5 1.2 5.7 3.4" fill="none"/>',
    "buscar": '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.3 15.3 20 20"/>',
    "guardados": '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>',
    "rider": '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 3h6v3H9zM8.5 10.5h.01M11 10.5h5M8.5 14h.01M11 14h5M8.5 17.5h.01M11 17.5h5" fill="none"/>',
    "solicitudes": '<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z"/>',
}
TABS_TENGO = [("rentas", "Rentas"), ("inventario", "Inventario"), ("generalidades", "Generalidades"), ("cuenta", "Cuenta")]
TABS_NECESITO = [("buscar", "Buscar"), ("guardados", "Guardados"), ("rider", "Rider"), ("solicitudes", "Solicitudes"), ("cuenta", "Cuenta")]


def tabs(lista, activa, idt=None, estilo=""):
    partes = []
    for k, nombre in lista:
        on = k == activa
        partes.append('<span class="tab' + (" on" if on else "") + '">' + _svg(ICONOS_TAB[k], on) + "<span>" + nombre + "</span></span>")
    return '<div class="tabs"' + (' id="' + idt + '"' if idt else "") + (' style="' + estilo + '"' if estilo else "") + ">" + "".join(partes) + "</div>"


def nav(titulo):
    return ('<div class="nav" data-layout-allow-overlap data-layout-allow-occlusion><span class="nav-atras"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1E2230" stroke-width="2.4" '
            'stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span><b>' + esc(titulo) + "</b></div>")


def icono(trazo, tam=20, tinta="#1E2230", grosor=1.8, extra=""):
    return ('<svg width="' + str(tam) + '" height="' + str(tam) + '" viewBox="0 0 24 24" fill="none" stroke="' + tinta + '" stroke-width="' + str(grosor) +
            '" stroke-linecap="round" stroke-linejoin="round"' + extra + '><path d="' + trazo + '"/></svg>')


UI = {
    "cerrar": "M6 6l12 12M18 6 6 18",
    "flecha": "M9 5l7 7-7 7",
    "check": "M5 12.5 10 17l9-10",
    "camara": "M4 8.5h3.2l1.8-2.5h6l1.8 2.5H20V19H4zM12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "foto": "M4 5h16v14H4zM4 15l4.5-4.5L13 15l2.5-2.5L20 17M15.5 9.5h.01",
    "calendario": "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
    "camion": "M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "escudo": "M12 3 19 6v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6zM9 12l2.2 2.2L15.5 10",
    "buscar": "M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5",
    "mas": "M12 5v14M5 12h14",
    "enlace": "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    "bodega": "M3.5 10 12 4.5l8.5 5.5v10h-17zM7.5 20v-6.5h9V20M7.5 16.5h9",
    "chat": "M20 14.5a2 2 0 0 1-2 2H8.5L4 20.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2zM8 9h8M8 12.5h5",
}

# Ícono de categoría «Micrófonos inalámbricos» (mobile/src/ui/iconos.tsx).
ICONO_MIC = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B5BDB" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
             '<circle cx="12" cy="6" r="3.5"/><path d="M9.6 9.2 10.8 21h2.4l1.2-11.8"/><path d="M10.2 13.5h3.6"/></svg>')

# Pin del mapa (mobile/src/ui/mapa-html.ts).
PIN = ('<svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 43s14-15.2 14-26A14 14 0 0 0 3 17c0 10.8 14 26 14 26z" fill="#3B5BDB" stroke="#FFFFFF" stroke-width="2.5"/>'
       '<circle cx="17" cy="17" r="5.5" fill="#FFFFFF"/></svg>')


def campo(etiqueta, valor="", idc=None, ph="", foco=False, escribir=False, estilo="", alto=None):
    if escribir:
        dentro = '<span class="ph">' + esc(ph) + "</span>" + letras(valor) + ('<i class="caret"></i>' if foco else "")
    elif valor:
        dentro = esc(valor)
    else:
        dentro = '<span class="ph">' + esc(ph) + "</span>"
    st = "min-height:%dpx;align-items:flex-start;padding-top:12px;white-space:normal;" % alto if alto else ""
    return ('<div class="campo"' + (' style="' + estilo + '"' if estilo else "") + "><span>" + esc(etiqueta) + "</span>"
            '<div' + (' id="' + idc + '"' if idc else "") + ' class="input' + (" foco" if foco else "") + '"' + (' style="' + st + '"' if st else "") + ">" + dentro + "</div></div>")


def chip(texto, on=False, idc=None):
    return '<span' + (' id="' + idc + '"' if idc else "") + ' class="chip' + (" on" if on else "") + '">' + esc(texto) + "</span>"


def cabeza(idc, bg, css=""):
    return ('<template>\n  <link rel="stylesheet" href="assets/comun.css" />\n  <style>' + FUENTES +
            '\n    #root { position: absolute; inset: 0; overflow: hidden; background: ' + bg + '; font-family: "Space Grotesk", sans-serif; }\n' + css +
            '\n  </style>\n  <div id="root" data-composition-id="' + idc + '" data-width="1080" data-height="1920">\n')


def cola(idc, js):
    return ('\n  </div>\n  <script>\n    (function () {\n      const tl = gsap.timeline({ paused: true });' + AYUDAS_JS + js +
            '\n      window.__timelines["' + idc + '"] = tl;\n    })();\n  </script>\n</template>\n')


def telefono(idp, dentro, blanco=False):
    return ('<div id="' + idp + '-camara" class="camara"><div class="escala"><div class="tel"><div class="pant">' + dentro +
            '<div class="isla"></div>' + estado(blanco) + '<div class="home"></div></div></div></div><div id="' + idp + '-dedo" class="dedo"></div></div>')


def titulo(idt, lineas, clase=""):
    """lineas: lista de listas de (palabra, clase)."""
    filas = []
    for fila in lineas:
        filas.append(" ".join('<span class="p' + ((" " + c) if c else "") + '">' + esc(w) + "</span>" for w, c in fila))
    return '<h1 id="' + idt + '" class="titulo' + ((" " + clase) if clase else "") + '">' + "<br />".join(filas) + "</h1>"
