# Escribe las 9 escenas del video 2 (modo Tengo) en video-instagram-tengo/compositions.
import io, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen2_piezas import *  # noqa: F401,F403

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
COMP = os.path.join(RAIZ, "compositions")
os.makedirs(COMP, exist_ok=True)


def guardar(nombre, texto):
    with io.open(os.path.join(COMP, nombre), "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)


FONDO_APP = '<div class="fondo-app"></div><div class="halo"></div><div class="ondas"></div>'
ENTRA_TEL = 'tl.fromTo("#%s-camara", { y: 900, filter: "blur(14px)" }, { y: 0, filter: "blur(0px)", duration: 0.45, ease: "expo.out" }, 0);'
SALE_TEL = 'tl.fromTo("#%s-camara", { y: 0, filter: "blur(0px)" }, { y: -2200, filter: "blur(16px)", duration: 0.3, ease: "power3.in", immediateRender: false }, %s);'

# Calendario de diciembre de 2026 (empieza martes; semana de lunes a domingo), para el gancho y el remate.
def calendario(prefijo, marcados=None, libres_hasta=0):
    celdas = ['<span class="cal-v"></span>']
    for d in range(1, 32):
        extra = ""
        if libres_hasta and d <= libres_hasta:
            extra = '<small id="%s-l%d">8 libres</small>' % (prefijo, d)
        elif libres_hasta:
            extra = '<small id="%s-l%d" style="opacity:0">8 libres</small>' % (prefijo, d)
        celdas.append('<span id="%s-d%d" class="cal-d"><b>%d</b>%s</span>' % (prefijo, d, d, extra))
    dias = "".join("<i>%s</i>" % x for x in ["L", "M", "M", "J", "V", "S", "D"])
    return ('<div id="%s-cal" class="cal"><div class="cal-cab"><b>Diciembre 2026</b><span>Shure SLX24/SM58 · 8 u</span></div>'
            '<div class="cal-sem">%s</div><div class="cal-grid">%s<i id="%s-hoy" class="cal-hoy"></i></div></div>') % (prefijo, dias, "".join(celdas), prefijo)


CSS_CAL = """
    .cal { position: absolute; left: 96px; top: 596px; width: 888px; }
    .cal-cab { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 18px; }
    .cal-cab b { font-size: 42px; font-weight: 600; color: #fff; letter-spacing: -.02em; }
    .cal-cab span { font: 700 24px/1 "Space Mono", monospace; letter-spacing: .06em; color: rgba(255,255,255,.5); }
    .cal-sem { display: grid; grid-template-columns: repeat(7, 116px); gap: 12px; margin-bottom: 10px; }
    .cal-sem i { font: 700 24px/1 "Space Mono", monospace; font-style: normal; color: rgba(255,255,255,.4); text-align: center; }
    .cal-grid { position: relative; display: grid; grid-template-columns: repeat(7, 116px); grid-auto-rows: 84px; gap: 12px; }
    .cal-d { position: relative; border-radius: 20px; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); display: flex; flex-direction: column; justify-content: space-between; padding: 10px 14px; }
    .cal-d b { font-size: 30px; font-weight: 600; color: rgba(255,255,255,.7); }
    .cal-d small { font: 700 17px/1 "Space Mono", monospace; color: rgba(255,255,255,.32); white-space: nowrap; }
    .cal-hoy { position: absolute; left: 0; top: 0; width: 116px; height: 84px; border-radius: 20px; box-shadow: inset 0 0 0 4px #FF7A59, 0 0 0 0 rgba(255,122,89,.3); }
"""


def celda_xy(d):
    k = d  # una celda vacía al comienzo (diciembre empieza en martes)
    return ((k % 7) * 128, (k // 7) * 96)


# ---------------------------------------------------------------- 1 · Gancho (tinta)
def gancho():
    css = CSS_CAL + """
    #h-titulo { top: 352px; }
    #h-titulo .co { color: #FF7A59; }
    .num { display: inline-grid; }
    .num i { grid-area: 1 / 1; font-style: normal; opacity: 0; }
    """
    n = "".join('<i>%d</i>' % k for k in range(10, 17))
    html = cabeza("gancho", "#1E2230", css) + (
        '    <div class="fondo-tinta"></div>\n'
        '    <div id="h-todo" style="position:absolute;inset:0">\n'
        '      <p id="h-ceja" class="ceja"><i></i>Bodega · Sonido Andino</p>\n'
        '      <h1 id="h-titulo" class="titulo claro"><span class="p">Tu</span> <span class="p">equipo</span> <span class="p">lleva</span><br />'
        '<span class="p co"><span id="h-n" class="num">' + n + '</span></span> <span class="p co">días</span> <span class="p">quieto</span></h1>\n'
        '      ' + calendario("h", libres_hasta=10) + '\n'
        '    </div>')
    xy = [celda_xy(d) for d in range(0, 32)]
    js = """
      // Cuadro 0: ya dice «10 días quieto» (es la miniatura). Los días pasan y nadie renta.
      const nums = gsap.utils.toArray("#h-n i");
      tl.set(nums[0], { opacity: 1 }, 0);
      const pos = %s;
      tl.set("#h-hoy", { x: pos[10][0], y: pos[10][1] }, 0);
      for (let k = 1; k < nums.length; k++) {
        const t = 0.3 + k * 0.15;
        tl.set(nums[k - 1], { opacity: 0 }, t);
        tl.set(nums[k], { opacity: 1 }, t);
        const d = 10 + k;
        tl.to("#h-hoy", { x: pos[d][0], y: pos[d][1], duration: 0.1, ease: "power2.out" }, t - 0.04);
        tl.fromTo("#h-l" + d, { opacity: 0 }, { opacity: 1, duration: 0.12 }, t);
      }
      // Todo sigue libre: el calendario se apaga un poco.
      tl.to("#h-cal .cal-d", { opacity: 0.55, duration: 0.4, ease: "power2.inOut" }, 1.55);
      tl.to("#h-hoy", { opacity: 0.4, duration: 0.4 }, 1.55);
      // Barrido hacia arriba.
      tl.to("#h-todo", { y: -1500, filter: "blur(16px)", duration: 0.32, ease: "power3.in" }, 2.28);
""" % (str([list(p) for p in xy]))
    guardar("gancho.html", html + cola("gancho", js))


# ---------------------------------------------------------------- 2 · Grupo sin respuesta (gris)
def grupo():
    css = """
    #g-titulo { top: 294px; }
    #g-chat { position: absolute; left: 80px; top: 560px; width: 920px; border-radius: 44px; overflow: hidden; background: #fff; box-shadow: 0 30px 60px -34px rgba(16,24,40,.45); }
    .g-cab { display: flex; align-items: center; gap: 24px; padding: 26px 32px; }
    .g-av { width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; background: #D9DDE8; color: #5A6072; font-size: 30px; font-weight: 700; }
    .g-cab b { display: block; font-size: 36px; font-weight: 600; letter-spacing: -.015em; }
    .g-cab small { display: block; font-size: 28px; color: #5A6072; }
    .g-cuerpo { position: relative; height: 470px; padding: 28px 32px; background: #EFEAE2 radial-gradient(rgba(0,0,0,.05) 1.6px, transparent 2.2px) 0 0 / 22px 22px; }
    #g-burbuja { position: absolute; right: 32px; top: 28px; max-width: 720px; padding: 22px 26px 46px; border-radius: 28px; border-top-right-radius: 8px; background: #D9FDD3; color: #111B21; font-size: 38px; line-height: 1.3; }
    #g-burbuja span.h { position: absolute; right: 22px; bottom: 12px; font-size: 24px; color: #667781; }
    #g-visto { position: absolute; left: 50%; top: 300px; transform: translateX(-50%); }
    #g-visto span { display: inline-block; padding: 10px 22px; border-radius: 16px; background: rgba(255,255,255,.9); font-size: 28px; color: #5A6072; white-space: nowrap; }
    .num { display: inline-grid; } .num i { grid-area: 1 / 1; font-style: normal; opacity: 0; }
    #g-esc { position: absolute; left: 32px; top: 370px; display: flex; gap: 8px; padding: 22px 24px; border-radius: 24px; background: #fff; }
    #g-esc i { width: 14px; height: 14px; border-radius: 50%; background: #8696A0; }
    #g-cero { position: absolute; left: 50%; top: 380px; transform: translateX(-50%); padding: 14px 28px; border-radius: 999px; background: #FDEEEC; color: #D0493B; font-size: 32px; font-weight: 700; white-space: nowrap; }
    #g-iris { position: absolute; inset: 0; z-index: 10; background: #3B5BDB; clip-path: circle(0% at 540px 1000px); }
    """
    vistos = "".join("<i>%d</i>" % k for k in (3, 12, 25, 37))
    html = cabeza("grupo", "#E3E6EE", css) + (
        '    <div id="g-todo" style="position:absolute;inset:0">\n'
        '      ' + titulo("g-titulo", [[("¿Y", ""), ("quién", "")], [("lo", ""), ("necesita?", "")]]) + '\n'
        '      <div id="g-chat"><div class="g-cab"><span class="g-av">TS</span><span><b>Técnicos de sonido Medellín</b><small>128 miembros</small></span></div>\n'
        '        <div class="g-cuerpo">\n'
        '          <div id="g-burbuja">Rento 8 micrófonos inalámbricos Shure para este fin de semana. ¿A alguien le sirven?<span class="h">9:14 <b style="color:#8696A0;letter-spacing:-.2em">✓✓</b></span></div>\n'
        '          <div id="g-visto"><span>Visto por <span id="g-n" class="num">' + vistos + '</span></span></div>\n'
        '          <div id="g-esc"><i></i><i></i><i></i></div>\n'
        '          <div id="g-cero">0 respuestas</div>\n'
        '        </div></div>\n'
        '    </div>\n'
        '    <div id="g-iris"></div>')
    js = """
      tl.fromTo("#g-todo", { y: 900, filter: "blur(14px)" }, { y: 0, filter: "blur(0px)", duration: 0.42, ease: "expo.out" }, 0);
      tl.fromTo("#g-burbuja", { opacity: 0, y: 30, scale: 0.92, transformOrigin: "100% 100%" }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "expo.out" }, 0.3);
      // Lo ven… y nadie contesta.
      tl.fromTo("#g-visto", { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0.72);
      const n = gsap.utils.toArray("#g-n i");
      [0.72, 0.82, 0.92, 1.02].forEach((t, k) => {
        if (k) tl.set(n[k - 1], { opacity: 0 }, t);
        tl.set(n[k], { opacity: 1 }, t);
      });
      tl.fromTo("#g-esc", { opacity: 0, scale: 0.7, transformOrigin: "0% 50%" }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(1.6)" }, 1.0);
      gsap.utils.toArray("#g-esc i").forEach((d, i) => {
        tl.fromTo(d, { y: 0 }, { y: -6, duration: 0.12, ease: "sine.inOut", yoyo: true, repeat: 1, immediateRender: false }, 1.08 + i * 0.07);
      });
      tl.to("#g-esc", { opacity: 0, duration: 0.12 }, 1.42);
      tl.fromTo("#g-cero", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.8)" }, 1.5);
      tl.fromTo("#g-iris", { clipPath: "circle(0% at 540px 1000px)" }, { clipPath: "circle(130% at 540px 1000px)", duration: 0.4, ease: "power3.in" }, 1.8);
      entran("#g-titulo", 0.06);
"""
    guardar("grupo.html", html + cola("grupo", js))


# ---------------------------------------------------------------- 3 · Revelación (azul) con el ícono real
def icono_escena():
    css = """
    #i-titulo { top: 294px; }
    #i-show { display: inline-block; vertical-align: 4px; margin-left: 16px; }
    #i-icono { position: absolute; left: 370px; top: 680px; width: 340px; height: 340px; border-radius: 78px; overflow: hidden; opacity: 0;
      box-shadow: 0 50px 90px -34px rgba(16,24,40,.65), inset 0 0 0 2px rgba(255,255,255,.5); }
    #i-icono img { position: absolute; left: 0; top: 0; width: 340px; height: 340px; }
    #i-etiqueta { position: absolute; left: 340px; top: 1052px; width: 400px; margin: 0; text-align: center; font-size: 38px; font-weight: 500; color: #fff; }
    #i-velo { position: absolute; inset: 0; background: #F7F8FC; opacity: 0; }
    """
    show = ('<svg id="i-show" viewBox="-2 -38 161 46" width="245" height="70"><g transform="skewX(-12)"><rect x="0" y="-38" width="150" height="46" rx="10" fill="#FFFFFF"/>'
            '<path d="' + SHOW_S + '" fill="none" stroke="#1E2230" stroke-width="7.5"/><path fill="#1E2230" fill-rule="evenodd" d="' + SHOW_L + '"/></g></svg>')
    html = cabeza("icono", "#3B5BDB", css) + (
        '    <h1 id="i-titulo" class="titulo claro"><span class="p">Ponlo</span> <span class="p">a</span> <span class="p">rentar</span><br />'
        '<span class="p">en</span> <span class="p">ENRENTA</span>' + show + '</h1>\n'
        '    <div id="i-icono"><img src="assets/img/icono-app.png" alt="Ícono de ENRENTA" /></div>\n'
        '    <p id="i-etiqueta">ENRENTA</p>\n'
        '    <div id="i-dedo" class="dedo"></div>\n'
        '    <div id="i-velo"></div>')
    js = """
      entran("#i-titulo", 0.04);
      tl.fromTo("#i-show", { opacity: 0, scale: 0.6, transformOrigin: "0% 60%" }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)" }, 0.3);
      tl.fromTo("#i-icono", { scale: 0.3 }, { scale: 1, duration: 0.45, ease: "back.out(1.5)" }, 0.22);
      tl.fromTo("#i-icono", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out", immediateRender: false }, 0.22);
      tl.fromTo("#i-etiqueta", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2 }, 0.4);
      const t = tocar("#i-dedo", { x: 980, y: 1720 }, { x: 560, y: 860 }, 0.42, 0.38);
      tl.to("#i-icono", { scale: 0.93, duration: 0.07, ease: "power2.in" }, t - 0.07);
      tl.to("#i-dedo", { opacity: 0, duration: 0.12 }, t + 0.04);
      tl.to(["#i-titulo", "#i-etiqueta"], { opacity: 0, filter: "blur(10px)", duration: 0.15, ease: "power2.in" }, t + 0.02);
      tl.fromTo("#i-icono", { scale: 0.93 }, { scale: 11, duration: 0.46, ease: "power3.in", immediateRender: false }, t + 0.04);
      tl.fromTo("#i-velo", { opacity: 0 }, { opacity: 1, duration: 0.16, ease: "power2.in" }, t + 0.38);
"""
    guardar("icono.html", html + cola("icono", js))


ZONAS = ["El Poblado", "Laureles – Estadio", "Belén", "Guayabal", "La Candelaria (Centro)", "La América", "Robledo", "Castilla", "Aranjuez",
         "Buenos Aires", "Envigado", "Sabaneta", "Itagüí", "La Estrella", "Bello", "Copacabana", "Rionegro"]

MAPA = """<div class="mapa" style="position:relative;height:220px;border-radius:14px;overflow:hidden">
<svg width="326" height="220" viewBox="0 0 326 220" style="position:absolute;inset:0">
<rect width="326" height="220" fill="#F2F2EE"/>
<rect x="16" y="12" width="66" height="44" rx="6" fill="#E2ECDA"/>
<circle cx="262" cy="176" r="32" fill="#E2ECDA"/>
<path d="M304 -6 C292 60 316 116 298 226" fill="none" stroke="#CFE0EA" stroke-width="11"/>
<g stroke="#E3E3DE" stroke-width="7" fill="none" stroke-linecap="round"><circle cx="150" cy="110" r="42"/><circle cx="150" cy="110" r="84"/><circle cx="150" cy="110" r="126"/><path d="M0 110H326M150 0V220M36 0 270 220M264 0 30 220"/></g>
<g stroke="#FFFFFF" stroke-width="4.5" fill="none" stroke-linecap="round"><circle cx="150" cy="110" r="42"/><circle cx="150" cy="110" r="84"/><circle cx="150" cy="110" r="126"/><path d="M0 110H326M150 0V220M36 0 270 220M264 0 30 220"/></g>
<path d="M0 54 L326 156" stroke="#DCDCD5" stroke-width="11" fill="none"/><path d="M0 54 L326 156" stroke="#FFFFFF" stroke-width="7.5" fill="none"/>
<text x="20" y="200" font-family="Inter, sans-serif" font-size="9" font-weight="600" fill="#9C9C94" letter-spacing="1.4">LAURELES</text>
<text x="236" y="214" font-family="Inter, sans-serif" font-size="8.5" font-weight="600" fill="#9C9C94" letter-spacing="1.2">ESTADIO</text>
<text x="262" y="40" font-family="Inter, sans-serif" font-size="8" font-style="italic" fill="#8FB0C4" transform="rotate(-80 262 40)">Río Medellín</text>
</svg>
<div id="r-pinsombra" style="position:absolute;left:142px;top:104px;width:18px;height:6px;border-radius:50%;background:rgba(16,24,40,.28)"></div>
<div id="r-pin" style="position:absolute;left:134px;top:64px;width:34px;height:44px">""" + PIN + """</div>
</div>"""


def seccion(titulo_s, ayuda, dentro, linea=False):
    return ('<div style="padding:16px;display:flex;flex-direction:column;gap:12px;' + ("border-top:1px solid #E9ECF4;" if linea else "") + '">'
            '<div style="display:flex;flex-direction:column;gap:2px"><div class="t-sub">' + esc(titulo_s) + '</div><div class="t-fino">' + esc(ayuda) + "</div></div>" + dentro + "</div>")


# ---------------------------------------------------------------- 4 · Registra tu compañía (+ Generalidades)
def registro():
    zonas = "".join(chip(z, idc=("r-zona" if z.startswith("Laureles") else None)) for z in ZONAS)
    zonas_gen = "".join(chip(z, on=z.startswith("Laureles")) for z in ZONAS[:6])
    km = "".join(chip("Solo retiro en bodega" if k == 0 else "%d km" % k, on=(k == 30), idc=("r-km30" if k == 30 else None)) for k in [0, 10, 15, 20, 25, 30, 35, 40, 45])
    lab = lambda t: '<span style="font-weight:500;font-size:14px">' + esc(t) + "</span>"
    vpanel = ('<div id="r-vpanel" class="vista">' + barra("r", True, animado=True) +
              '<div id="r-panelcont" class="cont" style="opacity:0;visibility:hidden"><div class="encabezado"><h2 class="t-titulo">Panel</h2></div>'
              '<div class="tarjeta"><div class="t-sub">Registra tu compañía</div><div class="t-cuerpo">Con tu compañía registrada publicas tu inventario y recibes cotizaciones por WhatsApp. Gratis durante la BETA.</div>'
              '<div id="r-btnreg" class="btn prim" style="align-self:flex-start">Registrar mi compañía</div></div></div>' +
              tabs(TABS_NECESITO, "buscar", "r-tabsn") + tabs(TABS_TENGO, "rentas", "r-tabst", "opacity:0;visibility:hidden") + "</div>")
    vreg = ('<div id="r-vreg" class="vista" style="z-index:5">' + nav("Registrar compañía") +
            '<div id="r-regcont" class="cont pila"><div class="t-fino" style="font-size:14.5px;line-height:20px">Registra tu compañía para publicar tu inventario y recibir cotizaciones por WhatsApp. Gratis durante la BETA.</div>'
            '<div class="tarjeta"><div class="t-sub">Tu compañía</div>' +
            campo("Nombre de la compañía", "Sonido Andino", "r-nombre", foco=True, escribir=True) +
            campo("NIT (opcional)") + campo("Persona de contacto", "Andrés Restrepo") +
            campo("WhatsApp para cotizaciones", ph="300 123 4567") + campo("Correo de la compañía", "hola@sonidoandino.co") + "</div>"
            '<div class="tarjeta"><div class="t-sub">Bodega</div>' + campo("Dirección exacta", "Cra. 70 # 44-21") + lab("Zona") +
            '<div class="chips">' + zonas + "</div>" + campo("Horario (opcional)", ph="Lun a sáb, 8 a. m. – 6 p. m.") + "</div></div></div>")
    entregas = (lab("¿Hasta dónde entregas?") + '<div class="chips">' + km + "</div>"
                '<div class="seg"><i class="seg-pill" style="width:calc(50% - 4px)"></i><span class="seg-it on">Según la distancia</span><span class="seg-it">Valor fijo</span></div>'
                '<div class="fila2">' + campo("Base", "40.000", estilo="flex:1") + campo("Por km", "3.000", estilo="flex:1") + "</div>"
                '<div class="t-fino">a 5 km: $55.000 · a 15 km: $85.000 · a 30 km: $130.000</div>'
                '<div class="fila2">' + campo("Técnico (opcional)", "Técnico RF", "r-tec", ph="Técnico RF", escribir=True, estilo="flex:1.3") +
                campo("Tarifa por día", "250.000", "r-tar", ph="250.000", escribir=True, estilo="flex:1") + "</div>"
                '<div id="r-ve" class="t-fino" style="opacity:0">El cliente verá «Técnico RF: $250.000 por día».</div>')
    vgen = ('<div id="r-vgen" class="vista" style="z-index:6;opacity:0;visibility:hidden">' + barra("rg", True) +
            '<div id="r-gencont" class="cont"><div class="encabezado"><h2 class="t-titulo">Generalidades</h2><div class="t-fino">Lo básico de tu compañía: cómo te contactan, dónde estás y cómo entregas.</div></div>'
            '<div class="tarjeta" style="gap:0;padding:0">' +
            seccion("Contacto", "Aquí te escriben los clientes que piden cotización.", campo("WhatsApp", "300 123 4567")) +
            seccion("Bodega", "Es el punto que ven los clientes en el mapa; desde aquí se calcula la distancia.",
                    campo("Dirección", "Cra. 70 # 44-21") + lab("Zona") + '<div class="chips" style="flex-wrap:nowrap;overflow:hidden;margin:0 -16px;padding:0 16px">' + zonas_gen + "</div>" +
                    MAPA + '<div class="t-fino">Arrastra el pin hasta la entrada de tu bodega.</div>' + campo("Horario (opcional)", "Lun a sáb, 8 a. m. – 6 p. m."), linea=True) +
            seccion("Entregas y técnico", "El cliente ve estos valores al armar su rider; el valor final lo acuerdan contigo.", entregas, linea=True) +
            "</div></div>" + tabs(TABS_TENGO, "generalidades") + "</div>")
    html = cabeza("registro", "#F7F8FC") + "    " + FONDO_APP + "\n    " + \
        titulo("r-t1", [[("Registra", ""), ("tu", "")], [("compañía", "hl")]]) + "\n    " + \
        titulo("r-t2", [[("Ubica", ""), ("tu", "")], [("bodega", "hl")]]) + "\n    " + \
        titulo("r-t3", [[("Transporte", "")], [("y", ""), ("técnico", "hl")]]) + "\n    " + \
        telefono("r", vpanel + vreg + vgen)
    js = """
      // Llega el celular (sale del ícono que se abrió).
      tl.fromTo("#r-camara", { y: 220, scale: 1.05, opacity: 0, filter: "blur(12px)", transformOrigin: "50% 0%" }, { y: 0, scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.5, ease: "expo.out" }, 0);
      entran("#r-t1", 0.1);
      tl.set("#r-gencont", { y: -476 }, 0);
      // Necesito -> Tengo
      const tSel = tocar("#r-dedo", { x: 760, y: 760 }, pt(336, 85), 0.3, 0.38);
      tl.fromTo("#r-pill", { x: 0, scaleX: 1 }, { x: 92, scaleX: 0.7556, duration: 0.3, ease: "power3.out" }, tSel);
      tl.to("#r-nec", { color: "#5A6072", duration: 0.2 }, tSel);
      tl.to("#r-ten", { color: "#1E2230", duration: 0.2 }, tSel);
      tl.to("#r-tabsn", { autoAlpha: 0, duration: 0.15 }, tSel + 0.05);
      tl.to("#r-tabst", { autoAlpha: 1, duration: 0.2 }, tSel + 0.1);
      tl.fromTo("#r-panelcont", { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: "expo.out", immediateRender: false }, tSel + 0.1);
      // «Registrar mi compañía»
      const tReg = tocar("#r-dedo", pt(336, 85), pt(140, 323), tSel + 0.3, 0.3);
      hunde("#r-btnreg", tReg - 0.07);
      suelta("#r-dedo", tReg + 0.12, pt(330, 700));
      tl.fromTo("#r-vreg", { xPercent: 100 }, { xPercent: 0, duration: 0.38, ease: "power3.out" }, tReg + 0.06);
      tl.to("#r-vpanel", { xPercent: -30, opacity: 0.6, duration: 0.38, ease: "power3.out" }, tReg + 0.06);
      tl.set("#r-vpanel", { autoAlpha: 0 }, tReg + 0.5);
      escribe("#r-nombre", tReg + 0.42, 0.045);
      // Ubica tu bodega
      salen("#r-t1", 2.6);
      entran("#r-t2", 2.74);
      tl.to("#r-regcont", { y: -640, duration: 0.45, ease: "power2.inOut" }, 2.6);
      const tZona = tocar("#r-dedo", pt(300, 560), pt(222, 219), 2.92, 0.3);
      tl.to("#r-zona", { backgroundColor: "#E8ECFD", borderColor: "rgba(59,91,219,.45)", color: "#3B5BDB", duration: 0.12 }, tZona - 0.05);
      hunde("#r-zona", tZona - 0.07);
      suelta("#r-dedo", tZona + 0.1, pt(330, 640));
      // Generalidades: el pin de la bodega en el mapa.
      tl.fromTo("#r-vgen", { autoAlpha: 0, filter: "blur(10px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 0.2, ease: "power2.out", immediateRender: false }, 3.45);
      tl.to("#r-vreg", { autoAlpha: 0, duration: 0.15 }, 3.48);
      tl.fromTo("#r-pin", { y: -70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: "back.out(1.6)" }, 3.6);
      tl.fromTo("#r-pinsombra", { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "power2.out" }, 3.72);
      // Transporte y técnico
      salen("#r-t2", 3.95);
      entran("#r-t3", 4.08);
      tl.to("#r-gencont", { y: -950, duration: 0.42, ease: "power2.inOut" }, 3.95);
      tl.fromTo("#r-km30", { scale: 1 }, { scale: 1.12, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out", immediateRender: false }, 4.35);
      escribe("#r-tec", 4.42, 0.03);
      escribe("#r-tar", 4.6, 0.035);
      tl.fromTo("#r-ve", { opacity: 0 }, { opacity: 1, duration: 0.2, immediateRender: false }, 4.82);
      """ + SALE_TEL % ("r", "4.9")
    guardar("registro.html", html + cola("registro", js))


CATS = ["Micrófonos inalámbricos", "In-ear (IEM)", "Antenas y distribución", "Coordinación RF", "Consolas", "Sistemas PA", "Monitores de piso", "Intercom inalámbrico"]
ESTADOS = ["Nuevo", "Excelente", "Bueno", "Bueno, con marcas de uso"]


def boton_mas(idb):
    return ('<span id="' + idb + '" style="flex:none;width:44px;height:44px;border-radius:22px;background:#3B5BDB;display:grid;place-items:center">' +
            icono(UI["mas"], 22, "#FFFFFF", 2.4) + "</span>")


def fila_inventario(idf=""):
    return ('<div' + (' id="' + idf + '"' if idf else "") + ' style="display:flex;align-items:center;gap:12px;padding:10px 12px">'
            '<span style="position:relative;flex:none;width:48px;height:48px;border-radius:12px;overflow:hidden;background:#F3F5FB">'
            '<img src="assets/img/fotos/kit-estuche.jpg" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" /></span>'
            '<span style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-weight:600">Shure SLX24/SM58</b>'
            '<span class="t-fino">8 u · $90.000 / 24 h</span>'
            '<span style="display:flex;align-items:center;gap:6px"><i style="width:7px;height:7px;border-radius:4px;background:#2E9B6A"></i>'
            '<span class="t-fino" style="color:#2E9B6A;font-weight:500">8 libres hoy</span></span></span>' + icono(UI["flecha"], 16, "#5A6072") + "</div>")


def cabecera_inventario(sub, idb):
    return ('<div style="display:flex;align-items:flex-start;gap:12px"><div class="encabezado" style="flex:1"><h2 class="t-titulo">Inventario</h2>' +
            ('<div class="t-fino">' + sub + "</div>" if sub else "") + "</div>" + boton_mas(idb) + "</div>")


BUSCADOR = ('<div style="display:flex;align-items:center;gap:10px;height:46px;padding:0 16px;border-radius:23px;background:#fff;border:1px solid #E9ECF4">' +
            icono(UI["buscar"], 18, "#5A6072") + '<span style="font-size:15.5px;color:#9AA0AE">Buscar en tu inventario</span></div>')


def seg2(a, b, segunda=False):
    return ('<div class="seg"><i class="seg-pill" style="width:calc(50% - 4px);' + ("transform:translateX(calc(100% + 2px));" if segunda else "") + '"></i>'
            '<span class="seg-it' + ("" if segunda else " on") + '">' + a + '</span><span class="seg-it' + (" on" if segunda else "") + '">' + b + "</span></div>")


# ---------------------------------------------------------------- 5 · Publica tu inventario
def inventario():
    cats = "".join(chip(c, idc=("v-cat" if i == 0 else None)) for i, c in enumerate(CATS))
    ests = "".join(chip(e, idc=("v-est" if e == "Excelente" else None)) for e in ESTADOS)
    lab = lambda t: '<span style="font-weight:500;font-size:14px">' + esc(t) + "</span>"
    vacio = ('<div id="v-v0" class="vista">' + barra("v0", True) + '<div class="cont">' + cabecera_inventario("", "v-mas") +
             '<div class="tarjeta" style="align-items:center;padding:28px 16px">'
             '<span style="width:64px;height:64px;border-radius:32px;background:#E8ECFD;display:grid;place-items:center">' + icono(UI["bodega"], 30, "#3B5BDB") + "</span>"
             '<div class="t-sub">Publica tu primer equipo</div><div class="t-fino" style="text-align:center">Marca y modelo, cuántas unidades tienes, el precio por 24 horas y fotos reales: con fotos se rentan mucho más.</div>'
             '<span style="display:flex;align-items:center;gap:8px;height:44px;padding:0 20px;border-radius:22px;background:#3B5BDB;color:#fff;font-weight:600">' +
             icono(UI["mas"], 18, "#FFFFFF", 2.4) + "Agregar equipo</span></div></div>" + tabs(TABS_TENGO, "inventario") + "</div>")
    foto = lambda i, src: ('<span id="v-f%d" style="position:relative;width:96px;height:96px;border-radius:12px;overflow:hidden;background:#F3F5FB;%s">'
                           '<img src="assets/img/fotos/%s" alt="" style="position:absolute;inset:0;width:100%%;height:100%%;object-fit:cover" />'
                           '<span style="position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:12px;background:rgba(255,255,255,.92);display:grid;place-items:center">%s</span>%s</span>') % (
        i, "box-shadow:inset 0 0 0 2px #3B5BDB;" if i == 1 else "", src, icono(UI["cerrar"], 13),
        '<span style="position:absolute;left:0;right:0;bottom:0;background:rgba(59,91,219,.9);padding:2px 0;text-align:center;color:#fff;font-size:10.5px;font-weight:600">PORTADA</span>' if i == 1 else "")
    nuevo = ('<div id="v-vn" class="vista" style="z-index:5">' + nav("Nuevo equipo") + '<div id="v-ncont" class="cont pila">'
             '<div id="v-tar1" class="tarjeta"><div class="t-sub">Fotos</div><div class="t-fino">Hasta 6. La primera es la portada; toca otra para ponerla de portada.</div>'
             '<div style="display:flex;gap:8px;height:96px">' + foto(1, "kit-estuche.jpg") + foto(2, "mic-sm58.jpg") + foto(3, "rejilla.jpg") + "</div>"
             '<div id="v-botones" style="display:flex;gap:8px">'
             '<span id="v-tomar" class="btn suave chico">' + icono(UI["camara"], 17, "#3B5BDB") + "Tomar foto</span>"
             '<span class="btn suave chico">' + icono(UI["foto"], 17, "#3B5BDB") + "Elegir de la galería</span></div></div>"
             '<div id="v-resto" style="display:flex;flex-direction:column;gap:16px"><div class="tarjeta">' + campo("Marca y modelo", "Shure SLX24/SM58", "v-marca", ph="Ej.: Shure Axient Digital AD2", foco=True, escribir=True) +
             lab("Categoría") + '<div class="chips">' + cats + "</div>"
             '<div class="fila2">' + campo("Unidades", "8", "v-uni", ph=" ", escribir=True, estilo="flex:1") + campo("Precio por 24 h", "90.000", "v-pre", ph="150.000", escribir=True, estilo="flex:1.4") + "</div>" +
             lab("Estado") + '<div class="chips">' + ests + "</div>" +
             campo("Qué incluye (opcional)", "Receptor, micrófono de mano, antenas y estuche", alto=88) +
             '<div class="fila2">' + campo("Dimensiones (opcional)", ph="48 × 30 × 15 cm", estilo="flex:1.4") + campo("Peso kg", estilo="flex:1") + "</div>" +
             campo("Banda RF (opcional)", ph="Ej.: G57") +
             '<div style="display:flex;align-items:center;gap:12px;border-top:1px solid #E9ECF4;padding-top:12px"><span style="flex:1"><b style="font-weight:500">Publicado</b>'
             '<div class="t-fino">Los clientes lo ven en Explorar.</div></span><span style="width:51px;height:31px;border-radius:16px;background:#3B5BDB;position:relative">'
             '<i style="position:absolute;right:2px;top:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2)"></i></span></div>'
             '</div><div id="v-publicar" class="btn prim">Publicar equipo</div></div></div></div>')
    camara = ('<div id="v-cam" class="vista" style="z-index:8;background:#000">'
              '<div style="position:absolute;left:0;right:0;top:110px;height:520px;overflow:hidden"><img src="assets/img/fotos/kit-estuche.jpg" alt="" style="width:100%;height:100%;object-fit:cover" /></div>'
              '<div style="position:absolute;left:0;right:0;top:648px;text-align:center;font-family:Inter,sans-serif;font-size:13px;font-weight:600;letter-spacing:1px;color:#FFD60A">FOTO</div>'
              '<span id="v-obt" style="position:absolute;left:158px;top:690px;width:74px;height:74px;border-radius:50%;border:5px solid #fff;padding:4px"><i style="display:block;width:100%;height:100%;border-radius:50%;background:#fff"></i></span>'
              '<div id="v-flash" style="position:absolute;inset:0;background:#fff;opacity:0"></div></div>')
    lista = ('<div id="v-vl" class="vista" style="z-index:4;opacity:0;visibility:hidden">' + barra("vl", True) + '<div class="cont">' + cabecera_inventario("1 equipo · 8 unidades", "v-mas2") +
             seg2("Equipos", "Disponibilidad") + BUSCADOR +
             '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;align-items:center;gap:8px">' + ICONO_MIC +
             '<b style="flex:1;font-weight:600;font-size:15px">Micrófonos</b><span class="t-fino">8 unidades</span></div>'
             '<div id="v-grupo" style="background:#fff;border-radius:20px;border:1px solid #E9ECF4;overflow:hidden">' + fila_inventario("v-fila") + "</div></div></div>" +
             tabs(TABS_TENGO, "inventario") + "</div>")
    html = cabeza("inventario", "#F7F8FC") + "    " + FONDO_APP + "\n    " + \
        titulo("v-t1", [[("Publica", ""), ("tu", "")], [("inventario", "hl")]]) + "\n    " + \
        titulo("v-t2", [[("Fotos", "")], [("y", ""), ("detalles", "hl")]]) + "\n    " + \
        telefono("v", vacio + nuevo + camara + lista)
    js = ENTRA_TEL % "v" + """
      entran("#v-t1", 0.1);
      tl.set("#v-cam", { yPercent: 100 }, 0);
      tl.set(["#v-botones", "#v-resto"], { y: -108 }, 0);
      tl.set("#v-tar1", { clipPath: "inset(0px 0px 108px 0px round 20px)" }, 0);
      tl.set(["#v-f1", "#v-f2", "#v-f3"], { opacity: 0, scale: 0.6 }, 0);
      // «+» Agregar equipo
      const tMas = tocar("#v-dedo", { x: 760, y: 760 }, pt(352, 143), 0.3, 0.34);
      hunde("#v-mas", tMas - 0.07);
      tl.fromTo("#v-vn", { xPercent: 100 }, { xPercent: 0, duration: 0.36, ease: "power3.out" }, tMas + 0.05);
      tl.to("#v-v0", { xPercent: -30, opacity: 0.6, duration: 0.36, ease: "power3.out" }, tMas + 0.05);
      tl.set("#v-v0", { autoAlpha: 0 }, tMas + 0.45);
      // Tomar foto
      const tFoto = tocar("#v-dedo", pt(352, 143), pt(96, 232), tMas + 0.32, 0.26);
      hunde("#v-tomar", tFoto - 0.07);
      tl.to("#v-dedo", { opacity: 0, duration: 0.1 }, tFoto + 0.05);
      tl.to("#v-cam", { yPercent: 0, duration: 0.24, ease: "power3.out" }, tFoto + 0.06);
      hunde("#v-obt", tFoto + 0.34);
      tl.fromTo("#v-flash", { opacity: 0 }, { opacity: 0.9, duration: 0.05, yoyo: true, repeat: 1, ease: "power1.out", immediateRender: false }, tFoto + 0.36);
      tl.to("#v-cam", { yPercent: 100, duration: 0.22, ease: "power3.in" }, tFoto + 0.5);
      tl.to(["#v-botones", "#v-resto"], { y: 0, duration: 0.25, ease: "power3.out" }, tFoto + 0.62);
      tl.to("#v-tar1", { clipPath: "inset(0px 0px 0px 0px round 20px)", duration: 0.25, ease: "power3.out" }, tFoto + 0.62);
      ["#v-f1", "#v-f2", "#v-f3"].forEach((f, i) => {
        tl.to(f, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(1.7)" }, tFoto + 0.64 + i * 0.13);
      });
      // Describe lo que publicas
      salen("#v-t1", 2.08);
      entran("#v-t2", 2.2);
      tl.to("#v-ncont", { y: -270, duration: 0.4, ease: "power2.inOut" }, 2.2);
      escribe("#v-marca", 2.5, 0.035);
      tl.to("#v-cat", { backgroundColor: "#E8ECFD", borderColor: "rgba(59,91,219,.45)", color: "#3B5BDB", duration: 0.12 }, 3.0);
      hunde("#v-cat", 3.0);
      escribe("#v-uni", 3.1, 0.04);
      escribe("#v-pre", 3.16, 0.03);
      tl.to("#v-est", { backgroundColor: "#E8ECFD", borderColor: "rgba(59,91,219,.45)", color: "#3B5BDB", duration: 0.12 }, 3.2);
      tl.to("#v-ncont", { y: -980, duration: 0.36, ease: "power2.inOut" }, 3.26);
      // Publicar equipo
      const tPub = tocar("#v-dedo", pt(300, 600), pt(195, 380), 3.5, 0.28);
      hunde("#v-publicar", tPub - 0.07);
      suelta("#v-dedo", tPub + 0.08, pt(330, 700));
      tl.to("#v-vn", { xPercent: 100, duration: 0.3, ease: "power3.inOut" }, tPub + 0.06);
      tl.fromTo("#v-vl", { autoAlpha: 0, xPercent: -30 }, { autoAlpha: 1, xPercent: 0, duration: 0.3, ease: "power3.out", immediateRender: false }, tPub + 0.06);
      tl.set("#v-vn", { autoAlpha: 0 }, tPub + 0.4);
      tl.fromTo("#v-fila", { backgroundColor: "#E8ECFD" }, { backgroundColor: "#FFFFFF", duration: 0.6, ease: "power2.out", immediateRender: false }, tPub + 0.3);
      """ + SALE_TEL % ("v", "4.1")
    guardar("inventario.html", html + cola("inventario", js))


def avatar(ini, tam, estilo=""):
    return ('<span class="avatar" style="flex:none;width:%dpx;height:%dpx;font-size:%.1fpx;%s">%s</span>' % (tam, tam, tam * 0.34, estilo, ini))


def panel_cabeza(sub="Sonido Andino"):
    return ('<div class="encabezado"><h2 class="t-titulo">Panel</h2><div class="t-fino">' + sub + "</div></div>"
            '<div style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:20px;background:#fff;border:1px solid #E9ECF4">'
            '<span style="flex:none;width:42px;height:42px;border-radius:21px;background:#E8ECFD;display:grid;place-items:center">' + icono(UI["chat"], 21, "#3B5BDB") + "</span>"
            '<span style="flex:1;display:flex;flex-direction:column;gap:1px"><b style="font-weight:600;font-size:15.5px">Preguntas de clientes</b>'
            '<span class="t-fino">Responde sus dudas antes de que coticen</span></span>' + icono(UI["flecha"], 18, "#5A6072") + "</div>")


def indicadores(contactos, ocupacion, resenas="—", texto_res="Sin reseñas"):
    col = lambda v, t: ('<span style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:0 4px">'
                        '<b style="font-weight:700;font-size:22px;line-height:28px">' + v + '</b><span class="t-fino" style="font-size:12px;line-height:15px;text-align:center">' + t + "</span></span>")
    sep = '<i style="width:1px;height:34px;background:#E9ECF4"></i>'
    return ('<div style="display:flex;align-items:center;background:#fff;border-radius:20px;padding:14px 0;border:1px solid #E9ECF4">' +
            col(contactos, "Contactos este mes") + sep + col(ocupacion, "Ocupación 14 días") + sep + col(resenas, texto_res) + "</div>")


def pestanas(pend, rent, activa, idp=""):
    def p(texto, n, on, coral, idn):
        cuenta = ""
        if n:
            fondo = "#FF7A59" if coral else ("#3B5BDB" if on else "#5A6072")
            cuenta = ('<span' + (' id="' + idn + '"' if idn else "") + ' style="min-width:18px;height:18px;border-radius:9px;padding:0 5px;background:' + fondo +
                      ';color:#fff;font-weight:700;font-size:11px;display:grid;place-items:center">' + str(n) + "</span>")
        est = "background:#fff;box-shadow:0 2px 6px rgba(16,24,40,.1);" if on else ""
        return ('<span style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:999px;' + est + '">'
                '<b style="font-weight:600;font-size:13.5px;color:' + ("#1E2230" if on else "#5A6072") + '">' + texto + "</b>" + cuenta + "</span>")
    return ('<div style="display:flex;background:#F3F5FB;border-radius:999px;padding:3px;gap:2px">' +
            p("Pendientes", pend, activa == "pendientes", True, idp + "-np" if idp else "") + p("Rentadas", rent, activa == "rentadas", False, idp + "-nr" if idp else "") +
            p("Reseñas", 0, activa == "resenas", False, "") + "</div>")


def fila_solicitud(botones, idf, idb=""):
    b = ""
    if botones:
        b = ('<div style="display:flex;gap:8px"><span class="btn sec chico" style="flex:1">No se concretó</span>'
             '<span id="' + idb + '" class="btn prim chico" style="flex:1">Renta confirmada</span></div>')
    return ('<div id="' + idf + '" style="padding:14px;display:flex;flex-direction:column;gap:10px">'
            '<div style="display:flex;align-items:center;gap:12px">' + avatar("LG", 48) +
            '<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">'
            '<span style="display:flex;align-items:center;gap:8px"><span style="flex:1;display:flex;align-items:center;gap:5px"><b style="font-weight:600">Laura Gómez</b>' +
            icono(UI["escudo"], 15, "#2E9B6A", 2.2) + '</span><b style="font-weight:600;font-size:14px">$1.489.000</b></span>'
            '<span class="t-fino" style="color:#3B5BDB;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Trabaja en Producciones Andes · Ingeniero/a de sonido</span>'
            '<span class="t-fino" style="color:#1E2230;font-weight:600">★ 4,8 <span style="font-weight:400;color:#5A6072">· 6 calificaciones</span></span>'
            '<span style="font-size:14.5px">8× Shure SLX24/SM58</span>'
            '<span class="t-fino">sáb 13 dic – dom 14 dic · Laureles</span></span>' + icono(UI["flecha"], 16, "#5A6072") + "</div>" + b + "</div>")


# ---------------------------------------------------------------- 6 · Responde y aparta (Panel → Disponibilidad)
def rentas():
    vpanel = ('<div id="e-vp" class="vista">' + barra("e", True) + '<div id="e-cont" class="cont">' + panel_cabeza() +
              '<div style="display:flex;align-items:center;gap:10px;padding:14px;border-radius:20px;border:1px dashed #D9DDE8">' + icono(UI["calendario"], 20, "#5A6072") +
              '<span class="t-fino" style="flex:1">No tienes salidas de equipo programadas.</span></div>' + indicadores("1", "0%") + pestanas(1, 0, "pendientes", "e") +
              '<div style="display:flex;flex-direction:column;gap:6px"><span class="t-etq">Hoy</span>'
              '<div style="position:relative;background:#fff;border-radius:20px;border:1px solid #E9ECF4;overflow:hidden">' + fila_solicitud(True, "e-fila", "e-conf") +
              '<div id="e-vacio" style="position:absolute;inset:0;padding:20px;display:flex;align-items:center;opacity:0;visibility:hidden"><span class="t-fino" style="text-align:center">'
              "No tienes solicitudes por confirmar. Cuando un cliente te pida una cotización, aparece aquí y te escribe por WhatsApp.</span></div></div></div></div>" +
              tabs(TABS_TENGO, "rentas") + "</div>")
    dias = [("jue", 11, True, False), ("vie", 12, False, False), ("sáb", 13, False, True), ("dom", 14, False, True), ("lun", 15, False, False), ("mar", 16, False, False)]
    cab = "".join('<span style="width:48px;height:50px;display:grid;place-items:center"><span style="width:40px;padding:4px 0;border-radius:10px;display:flex;flex-direction:column;align-items:center;%s">'
                  '<span style="font-weight:500;font-size:11px;color:%s">%s</span><b style="font-weight:700;font-size:15px;color:%s">%d</b></span></span>' % (
                      "background:#3B5BDB;" if hoy else "", "#FFFFFF" if hoy else ("#FF7A59" if finde else "#5A6072"), d, "#FFFFFF" if hoy else "#1E2230", n)
                  for d, n, hoy, finde in dias)
    celdas = "".join('<span style="width:48px;display:grid;place-items:center"><span id="e-c%d" style="position:relative;width:40px;height:40px;border-radius:10px;background:#F3F5FB;display:grid;place-items:center">'
                     '<b class="e-ocho" style="grid-area:1/1;font-weight:700;font-size:15px;color:#1E2230">8</b>'
                     '<b class="e-cero" style="grid-area:1/1;font-weight:700;font-size:15px;color:#D0493B;opacity:0">0</b></span></span>' % n for _, n, _, _ in dias)
    leyenda = "".join('<span style="display:flex;align-items:center;gap:6px"><i style="width:16px;height:16px;border-radius:5px;background:%s"></i><span class="t-fino" style="font-size:12px">%s</span></span>' % (c, t)
                      for c, t in [("#F3F5FB", "Todo libre"), ("#E8ECFD", "Hasta la mitad"), ("#FFE7C2", "Más de la mitad"), ("#FBD9D3", "Sin libres")])
    vdisp = ('<div id="e-vd" class="vista" style="z-index:5;opacity:0;visibility:hidden">' + barra("ed", True) + '<div id="e-dcont" class="cont">' + cabecera_inventario("1 equipo · 8 unidades", "e-mas") +
             seg2("Equipos", "Disponibilidad", segunda=True) + BUSCADOR +
             '<div style="display:flex;align-items:center;gap:10px"><span style="width:40px;height:40px;border-radius:20px;background:#fff;border:1px solid #E9ECF4;display:grid;place-items:center;font-weight:600;font-size:22px;opacity:.35">‹</span>'
             '<span style="flex:1;display:flex;flex-direction:column;align-items:center"><b style="font-weight:600">11 dic – 24 dic</b><span class="t-fino">Desde hoy · 14 días</span></span>'
             '<span style="width:40px;height:40px;border-radius:20px;background:#fff;border:1px solid #E9ECF4;display:grid;place-items:center;font-weight:600;font-size:22px">›</span></div>'
             '<div style="display:flex;background:#fff;border-radius:20px;padding:8px 0;border:1px solid #E9ECF4;overflow:hidden">'
             '<div style="flex:none;width:132px"><div style="height:50px;display:flex;align-items:center;padding-left:12px"><span class="t-etq">Equipo</span></div>'
             '<div style="height:60px;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:0 6px 0 12px;border-right:1px solid #E9ECF4">'
             '<b style="font-weight:600;font-size:13px;line-height:16px">Shure SLX24/SM58</b><span class="t-fino" style="font-size:11.5px">8 u</span></div></div>'
             '<div style="display:flex;flex-direction:column"><div style="display:flex">' + cab + '</div><div style="display:flex;height:60px;align-items:center">' + celdas + "</div></div></div>"
             '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center">' + leyenda + '<span class="t-fino" style="font-size:12px">El número es lo que queda libre.</span></div>'
             "</div>" + tabs(TABS_TENGO, "inventario") + "</div>")
    html = cabeza("rentas", "#F7F8FC") + "    " + FONDO_APP + "\n    " + \
        titulo("e-t1", [[("Responde", "")], [("y", ""), ("aparta", "hl")]]) + "\n    " + \
        titulo("e-t2", [[("Calendario", "")], [("en", "hl"), ("tiempo", "hl"), ("real", "hl")]]) + "\n    " + \
        telefono("e", vpanel + vdisp)
    js = ENTRA_TEL % "e" + """
      entran("#e-t1", 0.1);
      tl.set("#e-dcont", { y: -120 }, 0);
      tl.fromTo("#e-np", { scale: 0 }, { scale: 1, duration: 0.35, ease: "back.out(2)" }, 0.35);
      tl.to("#e-cont", { y: -300, duration: 0.42, ease: "power2.inOut" }, 0.7);
      // Renta confirmada
      const tC = tocar("#e-dedo", { x: 760, y: 1500 }, pt(280, 393), 1.2, 0.36);
      hunde("#e-conf", tC - 0.07);
      tl.to("#e-conf", { backgroundColor: "#2E5BD0", duration: 0.1 }, tC - 0.05);
      suelta("#e-dedo", tC + 0.12, pt(330, 700));
      tl.to("#e-fila", { autoAlpha: 0, y: -10, duration: 0.22, ease: "power2.in" }, tC + 0.22);
      tl.to("#e-vacio", { autoAlpha: 1, duration: 0.25 }, tC + 0.4);
      tl.to("#e-np", { scale: 0, duration: 0.18, ease: "power2.in" }, tC + 0.22);
      // El calendario del inventario se actualiza solo.
      salen("#e-t1", 2.15);
      entran("#e-t2", 2.28);
      tl.fromTo("#e-vd", { autoAlpha: 0, filter: "blur(10px)" }, { autoAlpha: 1, filter: "blur(0px)", duration: 0.2, ease: "power2.out", immediateRender: false }, 2.2);
      tl.to("#e-vp", { autoAlpha: 0, duration: 0.15 }, 2.25);
      [["#e-c13", 2.62], ["#e-c14", 2.8]].forEach(([c, t]) => {
        tl.to(c, { backgroundColor: "#FBD9D3", duration: 0.15 }, t);
        tl.to(c + " .e-ocho", { opacity: 0, duration: 0.08 }, t);
        tl.to(c + " .e-cero", { opacity: 1, duration: 0.08 }, t + 0.04);
        tl.fromTo(c, { scale: 0.8 }, { scale: 1, duration: 0.35, ease: "back.out(2.2)", immediateRender: false }, t);
      });
      """ + SALE_TEL % ("e", "4.1")
    guardar("rentas.html", html + cola("rentas", js))


# ---------------------------------------------------------------- 7 · Conoce a quién le rentas (ventana con el perfil)
def perfil():
    proxima = ('<div id="p-prox" style="background:#1E2230;border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:6px;color:#fff">'
               '<span style="display:flex;align-items:center;gap:8px"><span class="t-etq" style="color:rgba(255,255,255,.7)">Próxima salida</span><span style="flex:1"></span>'
               '<span class="t-fino" style="color:rgba(255,255,255,.7)">ENR-4821</span></span>'
               '<b style="font-weight:600;font-size:22px;line-height:28px;letter-spacing:-.4px">sáb 13 dic · 08:00</b>'
               '<span style="color:rgba(255,255,255,.85)">8× Shure SLX24/SM58</span>'
               '<span style="display:flex;align-items:center;gap:6px">' + icono(UI["camion"], 16, "rgba(255,255,255,.85)") +
               '<span class="t-fino" style="color:rgba(255,255,255,.85)">Entrega en Laureles</span></span>'
               '<span style="display:flex;align-items:center;gap:10px;margin-top:6px;padding-top:12px;border-top:1px solid rgba(255,255,255,.14)">' + avatar("LG", 32) +
               '<span style="display:flex;flex-direction:column"><b style="font-weight:600;font-size:14.5px">Laura Gómez</b>'
               '<span class="t-fino" style="color:rgba(255,255,255,.72)">Trabaja en Producciones Andes · Ingeniero/a de sonido</span></span></span></div>')
    vpanel = ('<div id="p-vp" class="vista" data-layout-allow-overlap>' + barra("p", True) + '<div class="cont">' + panel_cabeza() + proxima + indicadores("1", "14%") + pestanas(0, 1, "rentadas") +
              "</div>" + tabs(TABS_TENGO, "rentas") + "</div>")
    dato = lambda dentro, estilo="": '<span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:#F3F5FB;' + estilo + '">' + dentro + "</span>"
    estrellas = lambda n: '<span style="font-size:11px;letter-spacing:1px"><span style="color:#F0A52A">' + "★" * n + '</span><span style="color:#D9DDE8">' + "★" * (5 - n) + "</span></span>"
    def calif(i, comp, n, fecha, texto):
        return ('<div id="p-r%d" style="display:flex;flex-direction:column;gap:6px;padding-top:10px;%s">'
                '<span style="display:flex;align-items:center;gap:8px"><b class="t-fino" style="color:#1E2230;font-weight:600">%s</b>%s<span style="flex:1"></span><span class="t-fino">%s</span></span>'
                '<span style="font-size:14.5px;line-height:20px">%s</span></div>') % (i, "border-top:1px solid #E9ECF4;" if i > 1 else "", comp, estrellas(n), fecha, texto)
    hoja = ('<div id="p-fondo" class="vista" data-layout-allow-occlusion style="z-index:7;background:rgba(20,24,32,.45);opacity:0;visibility:hidden"></div>'
            '<div id="p-hoja" data-layout-allow-overlap data-layout-allow-occlusion style="position:absolute;z-index:8;left:0;right:0;top:118px;bottom:0;background:#fff;border-radius:24px 24px 0 0;overflow:hidden">'
            '<div style="position:relative;z-index:2;background:#fff;padding-top:8px"><div style="width:40px;height:5px;border-radius:3px;background:#D9DDE8;margin:0 auto 6px"></div>'
            '<div style="display:flex;align-items:flex-start;gap:12px;padding:6px 16px 12px"><span style="flex:1;display:flex;flex-direction:column;gap:2px">'
            '<span class="t-sub">Laura Gómez</span><span class="t-fino">ENR-4821 · sáb 13 dic – dom 14 dic</span></span>'
            '<span style="width:32px;height:32px;border-radius:16px;background:#F3F5FB;display:grid;place-items:center">' + icono(UI["cerrar"], 16, "#1E2230", 2.2) + "</span></div></div>"
            '<div style="position:absolute;left:0;right:0;top:80px;bottom:0;overflow:hidden"><div id="p-hcont" style="padding:0 16px;display:flex;flex-direction:column;gap:16px">'
            '<div id="p-a" style="display:flex;align-items:center;gap:8px"><span class="etiqueta e-acento">Rentada</span><span class="t-fino">Enviada el jue 11 dic · 10:24</span></div>'
            '<div style="display:flex;flex-direction:column;gap:12px">'
            '<div id="p-b" style="display:flex;align-items:center;gap:14px">' + avatar("LG", 56) +
            '<span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-weight:600;font-size:17px">Laura Gómez</b>'
            '<span style="font-size:14.5px">Ingeniero/a de sonido · Producciones Andes</span><span class="t-fino">Medellín · en ENRENTA desde mar 2026</span></span></div>'
            '<div id="p-c" style="font-size:15px;line-height:22px;background:#F3F5FB;border-radius:16px;padding:12px">Ingeniera de monitores para conciertos y festivales en Antioquia.</div>'
            '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
            '<span id="p-d1">' + dato(icono(UI["escudo"], 14, "#2E9B6A", 2.2) + '<b class="t-fino" style="color:#2E9B6A;font-weight:600">Identidad verificada</b>', "background:#E7F6EE;") + "</span>"
            '<span id="p-d2">' + dato(icono(UI["check"], 14, "#2E9B6A", 2.4) + '<span class="t-fino" style="color:#1E2230;font-weight:500">6 rentas en ENRENTA</span>') + "</span>"
            '<span id="p-d3">' + dato(icono(UI["enlace"], 14, "#3B5BDB") + '<span class="t-fino" style="color:#3B5BDB;font-weight:500">instagram.com/laura.sonido</span>') + "</span></div>"
            '<div id="p-cal" style="display:flex;flex-direction:column;gap:10px;border:1px solid #E9ECF4;border-radius:16px;padding:12px">'
            '<span style="display:flex;align-items:center;gap:8px"><b style="font-weight:700;font-size:17px">★ 4,8</b><span class="t-fino" style="color:#1E2230">6 calificaciones de compañías</span></span>' +
            calif(1, "Audio Bodega", 5, "nov 2026", "Devolvió todo completo, limpio y a tiempo.") +
            calif(2, "Luces y Sonido", 5, "oct 2026", "Cuida mucho el equipo: lo entregó en su estuche y sin un rayón.") +
            calif(3, "Pipe RF", 4, "sep 2026", "Todo en orden; lo devolvió media hora tarde.") +
            "</div></div></div></div></div>")
    html = cabeza("perfil", "#F7F8FC") + "    " + FONDO_APP + "\n    " + \
        titulo("p-t1", [[("Conoce", ""), ("a", ""), ("quién", "")], [("le", ""), ("rentas", "hl")]]) + "\n    " + \
        titulo("p-t2", [[("Lo", ""), ("que", ""), ("dicen", "")], [("otras", "hl"), ("compañías", "hl")]]) + "\n    " + \
        telefono("p", vpanel + hoja)
    js = ENTRA_TEL % "p" + """
      entran("#p-t1", 0.1);
      tl.set("#p-hoja", { yPercent: 100 }, 0);
      // Toca la próxima salida: se abre la solicitud con el perfil del cliente.
      const tP = tocar("#p-dedo", { x: 760, y: 1500 }, pt(195, 372), 0.32, 0.34);
      hunde("#p-prox", tP - 0.07);
      suelta("#p-dedo", tP + 0.1, pt(330, 700));
      tl.to("#p-fondo", { autoAlpha: 1, duration: 0.25 }, tP + 0.05);
      tl.to("#p-hoja", { yPercent: 0, duration: 0.42, ease: "power3.out" }, tP + 0.05);
      ["#p-a", "#p-b", "#p-c", "#p-d1", "#p-d2", "#p-d3"].forEach((s, i) => {
        tl.fromTo(s, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, tP + 0.32 + i * 0.09);
      });
      // Lo que dicen otras compañías de cómo entrega el equipo.
      salen("#p-t1", 1.95);
      entran("#p-t2", 2.08);
      tl.to("#p-hcont", { y: -250, duration: 0.42, ease: "power2.inOut" }, 2.0);
      ["#p-r1", "#p-r2", "#p-r3"].forEach((s, i) => {
        tl.fromTo(s, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.3, ease: "expo.out" }, 2.32 + i * 0.13);
      });
      """ + SALE_TEL % ("p", "3.3")
    guardar("perfil.html", html + cola("perfil", js))


# ---------------------------------------------------------------- 8 · Remate: el mismo calendario, ahora trabajando (tinta)
RENTADOS = [5, 6, 12, 13, 14, 19, 20, 26, 27]


def bodega():
    css = CSS_CAL + """
    #b-titulo { top: 352px; }
    #b-titulo .gr { background: linear-gradient(90deg, #AFC0FF, #C9B8FF 50%, #FFB59F); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: 8px; }
    .cal-d.r { background: #3B5BDB; box-shadow: 0 16px 30px -14px rgba(59,91,219,.9); }
    .num { display: inline-grid; } .num i { grid-area: 1 / 1; font-style: normal; opacity: 0; }
    #b-quieto { position: absolute; left: 100px; top: 1196px; font: 700 28px/1 "Space Mono", monospace; letter-spacing: .1em; text-transform: uppercase; color: rgba(255,255,255,.6); }
    #b-quieto b { color: #FF7A59; }
    """
    pintas = "".join('<i id="b-p%d" class="b-pinta" style="position:absolute;left:%dpx;top:%dpx;width:116px;height:84px;border-radius:20px;background:#3B5BDB;'
                     'box-shadow:0 16px 30px -14px rgba(59,91,219,.9);opacity:0;display:flex;flex-direction:column;justify-content:space-between;padding:10px 14px">'
                     '<b style="font-size:30px;font-weight:600;color:#fff">%d</b><small style="font:700 17px/1 Space Mono,monospace;color:rgba(255,255,255,.75)">Rentado</small></i>' % (
                         d, celda_xy(d)[0], celda_xy(d)[1], d) for d in RENTADOS)
    cal = calendario("b").replace('<i id="b-hoy" class="cal-hoy"></i>', pintas)
    nums = "".join("<i>%d</i>" % k for k in (16, 12, 7, 3, 0))
    html = cabeza("bodega", "#1E2230", css) + (
        '    <div class="fondo-tinta"></div>\n    <div id="b-todo" style="position:absolute;inset:0">\n'
        '      <p class="ceja"><i></i>Sonido Andino · Diciembre</p>\n'
        '      <h1 id="b-titulo" class="titulo claro"><span class="p">Tu</span> <span class="p">bodega,</span><br /><span class="p gr">trabajando</span></h1>\n'
        '      ' + cal + '\n'
        '      <p id="b-quieto">Días quieto: <b><span id="b-n" class="num">' + nums + '</span></b></p>\n    </div>')
    js = """
      tl.fromTo("#b-todo", { y: 900, filter: "blur(14px)" }, { y: 0, filter: "blur(0px)", duration: 0.42, ease: "expo.out" }, 0);
      entran("#b-titulo", 0.08);
      %s.forEach((d, i) => {
        tl.fromTo("#b-p" + d, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.32, ease: "back.out(1.8)" }, 0.45 + i * 0.09);
        tl.set("#b-d" + d, { autoAlpha: 0 }, 0.6 + i * 0.09);
      });
      const n = gsap.utils.toArray("#b-n i");
      [0.4, 0.62, 0.84, 1.06, 1.28].forEach((t, k) => {
        if (k) tl.set(n[k - 1], { opacity: 0 }, t);
        tl.set(n[k], { opacity: 1 }, t);
      });
      tl.fromTo("#b-quieto", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.4);
      tl.to("#b-todo", { y: -1500, filter: "blur(16px)", duration: 0.3, ease: "power3.in" }, 2.1);
""" % str(RENTADOS)
    guardar("bodega.html", html + cola("bodega", js))


# ---------------------------------------------------------------- 9 · Cierre (como el video 1)
def cierre():
    css = """
    #z-titulo { top: 300px; font-size: 104px; }
    #z-halo { top: 760px; } #z-ondas { top: 760px; }
    #z-logo { position: absolute; left: 90px; top: 612px; width: 900px; height: 289px; overflow: visible; }
    #z-cable { stroke-dasharray: 100; }
    #z-pill { position: absolute; left: 0; right: 0; top: 990px; display: flex; justify-content: center; }
    #z-pill span { display: inline-flex; align-items: center; gap: 18px; padding: 24px 38px 24px 32px; border-radius: 999px; background: #1E2230; color: #fff;
      font: 700 34px/1 "Space Mono", monospace; letter-spacing: .16em; text-transform: uppercase; box-shadow: 0 24px 44px -20px rgba(16,24,40,.6); }
    #z-pill i { width: 18px; height: 18px; border-radius: 50%; background: #FF7A59; box-shadow: 0 0 0 7px rgba(255,122,89,.25); }
    #z-beta { position: absolute; left: 0; right: 0; top: 1120px; margin: 0; text-align: center; font-size: 46px; font-weight: 500; color: #5A6072; }
    #z-beta b { color: #1E2230; font-weight: 600; }
    """
    logo = ('<svg id="z-logo" viewBox="-2 -16 536 172" aria-label="ENRENTA SHOW"><defs><clipPath id="z-corte"><rect id="z-cortina" x="-2" y="-16" width="0" height="172"/></clipPath></defs>'
            '<g clip-path="url(#z-corte)" fill="#1E2230">' + LETRAS_LOGO + '</g><g transform="translate(144 0)">'
            '<path id="z-cable" pathLength="100" d="' + CABLE + '" fill="none" stroke="#3B5BDB" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'
            '<g id="z-xlr"><circle cx="32" cy="26" r="21.5" fill="#1E2230"/><circle cx="24.5" cy="21.8" r="3.6" fill="#FFFFFF"/><circle cx="39.5" cy="21.8" r="3.6" fill="#FFFFFF"/><circle cx="32" cy="35.2" r="3.6" fill="#FFFFFF"/></g>'
            '<g id="z-plug"><polygon points="182,111.5 196,109.5 196,122.5 182,120.5" fill="#1E2230"/><rect x="196" y="107.5" width="28" height="17" rx="3.5" fill="#1E2230"/><rect x="224" y="109" width="15" height="14" rx="2" fill="#9EA3AD"/></g></g>'
            '<g id="z-show"><g transform="translate(373.5 144) skewX(-12)"><rect x="0" y="-38" width="150" height="46" rx="10" fill="#1E2230"/>'
            '<path d="' + SHOW_S + '" fill="none" stroke="#FFFFFF" stroke-width="7.5"/><path fill="#FFFFFF" fill-rule="evenodd" d="' + SHOW_L + '"/></g></g></svg>')
    html = cabeza("cierre", "#F7F8FC", css) + (
        '    <div id="z-halo" class="halo"></div><div id="z-ondas" class="ondas"></div>\n'
        '    <h1 id="z-titulo" class="titulo"><span class="p">¿Tienes</span> <span class="p">equipos?</span><br /><span class="p hl">Ponlos</span> <span class="p hl">a</span> <span class="p hl">rentar</span></h1>\n'
        '    ' + logo + '\n'
        '    <div id="z-pill"><span id="z-pillIn"><i></i>Muy pronto</span></div>\n'
        '    <p id="z-beta">Gratis durante la <b>BETA</b></p>')
    js = """
      gsap.utils.toArray("#z-titulo .p").forEach((p, i) => {
        const fin = p.classList.contains("hl") ? "#3B5BDB" : "#1E2230";
        tl.fromTo(p, { color: "#D9DDE8" }, { color: fin, duration: 0.22, ease: "power2.out" }, 0.02 + i * 0.08);
      });
      tl.fromTo("#z-xlr", { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.45, ease: "back.out(1.8)" }, 0.42);
      tl.fromTo("#z-cable", { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 0.95, ease: "power2.inOut" }, 0.5);
      tl.fromTo("#z-cortina", { attr: { width: 0 } }, { attr: { width: 540 }, duration: 0.8, ease: "power3.inOut" }, 0.62);
      tl.fromTo("#z-plug", { x: 26, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, ease: "expo.out" }, 1.36);
      tl.fromTo("#z-show", { scale: 2.2, rotation: -10, opacity: 0, transformOrigin: "50% 50%" }, { scale: 1, rotation: 0, opacity: 1, duration: 0.34, ease: "back.out(1.5)" }, 1.45);
      tl.fromTo("#z-logo", { y: 0 }, { y: 6, duration: 0.06, ease: "power2.out", yoyo: true, repeat: 1, immediateRender: false }, 1.62);
      tl.fromTo("#z-pillIn", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)" }, 1.64);
      tl.fromTo("#z-beta", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.25, ease: "power2.out" }, 1.76);
"""
    guardar("cierre.html", html + cola("cierre", js))


gancho()
grupo()
icono_escena()
registro()
inventario()
rentas()
perfil()
bodega()
cierre()
print("escenas escritas:", sorted(os.listdir(COMP)))
