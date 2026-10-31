import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Lumen — learning for schools, colleges & universities";

/** Default social share card in the Lumen pastel palette. */
export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg, #e2f6ea 0%, #e3f1fc 55%, #fff6d8 100%)", color: "#1d2a33" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 40, fontWeight: 800 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: "#8edbb5", display: "flex" }} />
          Lumen
        </div>
        <div style={{ marginTop: 44, fontSize: 72, fontWeight: 800, lineHeight: 1.05, maxWidth: 950 }}>Learning that feels calm & clear</div>
        <div style={{ marginTop: 28, fontSize: 30, color: "#5f6f78", maxWidth: 950 }}>Courses, attendance, timetables, quizzes, grades and a parent portal — for schools, colleges and universities.</div>
      </div>
    ),
    size,
  );
}
