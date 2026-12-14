import { excerpt } from "../../../../features/research/share-text";
import { appURL } from "../../../../server/member/supabase";
import { ImageResponse } from "next/og";
import { previews } from "../../../../server/member/previews";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    return new Response(null, { status: 404, headers });
  const rows = await previews(id);
  const p = rows?.[0];
  if (!p) return new Response(null, { status: rows ? 404 : 503, headers });
  const accent = { Bullish: "#57ebae", Bearish: "#ff7d89", Neutral: "#ffca70" }[
    p.sentiment
  ];
  const label = [excerpt(p.instrument, 16), excerpt(p.timeframe, 8)]
    .filter(Boolean)
    .join("   /   ");
  const headline = excerpt(p.title, 105);
  const fontSize = headline.length > 85 ? 48 : headline.length > 55 ? 56 : 68;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: "linear-gradient(125deg,#102e28,#0c1419 65%)",
        color: "#edf7f5",
        padding: "48px 62px",
        borderTop: "9px solid #57ebae",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 29,
          letterSpacing: 4,
          color: "#57ebae",
        }}
      >
        <svg width="64" height="52" viewBox="0 0 64 52">
          <path
            d="M8 22V50M23 4V36M38 14V43"
            stroke="#57ebae"
            strokeWidth="3"
          />
          <path
            d="M8 27V44M23 11V30M38 21V37"
            stroke="#57ebae"
            strokeWidth="9"
          />
        </svg>
        <b style={{ fontSize: 40, color: "white", letterSpacing: 6 }}>NOMI</b>
        <span style={{ marginLeft: 20 }}>/ RESEARCH</span>
        <span
          style={{
            marginLeft: "auto",
            fontSize: 22,
            color: "#9fbfb8",
            letterSpacing: 1,
          }}
        >
          {process.env.APP_URL ? new URL(appURL()).hostname : "Nomi Terminal"}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 48,
          alignItems: "center",
          fontSize: 33,
        }}
      >
        <b>{label}</b>
        <div
          style={{
            display: "flex",
            marginLeft: 26,
            border: "2px solid " + accent,
            color: accent,
            fontSize: 25,
            padding: "6px 16px",
          }}
        >
          {p.sentiment.toUpperCase()}
        </div>
      </div>
      <div
        style={{
          display: "block",
          fontSize,
          lineClamp: fontSize === 48 ? 4 : 3,
          fontWeight: 700,
          lineHeight: 1.13,
          marginTop: 26,
          wordBreak: "break-word",
          width: "100%",
          height: 248,
          overflow: "hidden",
        }}
      >
        {headline}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: "auto",
          borderTop: "1px solid #3b504e",
          paddingTop: 22,
          fontSize: 26,
          color: "#b4c6ca",
        }}
      >
        <span>{p.category + "   /   " + p.kind}</span>
        <span>
          {new Date(p.published_at).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </span>
      </div>
    </div>,
    { width: 1200, height: 630, headers },
  );
}
