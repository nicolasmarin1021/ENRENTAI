import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LANZAMIENTO, leerLanzamiento } from "@/lib/beta";

// Imagen que aparece al compartir enrentashow.com/beta en WhatsApp, Facebook, LinkedIn o X.

export const alt = "ENRENTA SHOW · Inscríbete a la BETA";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Imagen() {
  const logo = await readFile(join(process.cwd(), "public/marca/enrenta-show-logo.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  const fecha = leerLanzamiento(LANZAMIENTO);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          color: "#1E2230",
          background:
            "radial-gradient(700px 420px at 92% -10%, #DCE3FF 0%, rgba(220,227,255,0) 70%), radial-gradient(640px 420px at -8% 110%, #F1E8FF 0%, rgba(241,232,255,0) 70%), #F7F8FC",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- dentro de ImageResponse solo sirve <img> */}
          <img src={src} width={420} height={134} alt="" />
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 999,
              background: "#E8ECFD",
              color: "#3B5BDB",
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 3,
            }}
          >
            BETA
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", fontSize: 70, letterSpacing: -2.5, lineHeight: 1.12 }}>
          <div style={{ display: "flex" }}>
            <span style={{ marginRight: 22 }}>¿Tienes equipos?</span>
            <span style={{ color: "#3B5BDB" }}>Réntalos.</span>
          </div>
          <div style={{ display: "flex" }}>
            <span style={{ marginRight: 22 }}>¿Necesitas equipos?</span>
            <span style={{ color: "#3B5BDB" }}>Búscalos.</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 30, color: "#5A6072" }}>
            {fecha ? `La BETA sale el ${fecha.texto}` : "La BETA sale muy pronto"}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "16px 28px",
              borderRadius: 999,
              background: "#1E2230",
              color: "#FFFFFF",
              fontSize: 28,
              fontWeight: 600,
            }}
          >
            <div style={{ display: "flex", width: 14, height: 14, borderRadius: 999, background: "#FF7A59", marginRight: 14 }} />
            Inscríbete a la BETA
          </div>
        </div>
      </div>
    ),
    size,
  );
}
