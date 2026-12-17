import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { routing } from "@/i18n/routing";

/** Link preview image (Open Graph) per language, generated at build time. */
export const alt = brand.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const color = brand.themeColor;
const mark = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
    <rect x="2" y="6" width="28" height="20" rx="4" fill="#fff"/>
    <rect x="6" y="11" width="9" height="2.5" rx="1.25" fill="${color}"/>
    <rect x="6" y="16" width="13" height="2" rx="1" fill="${color}" opacity="0.75"/>
    <rect x="6" y="20" width="10" height="2" rx="1" fill="${color}" opacity="0.75"/>
    <circle cx="24" cy="17" r="3.5" fill="none" stroke="${color}" stroke-width="2"/>
  </svg>`,
).toString("base64")}`;

export default async function OpengraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  const meta = await getTranslations({ locale, namespace: "meta" });
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: `linear-gradient(135deg, ${color} 0%, #064e43 100%)`,
          color: "#fff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <img src={mark} width={88} height={88} alt="" />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ fontSize: 44, fontWeight: 700 }}>{brand.name}</div>
            <div style={{ fontSize: 26, opacity: 0.8 }}>{meta("tagline")}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.15, maxWidth: 1000 }}>{t("heroTitle")}</div>
          <div style={{ fontSize: 30, lineHeight: 1.35, opacity: 0.88, maxWidth: 1000 }}>{t("trustData")}</div>
        </div>
      </div>
    ),
    size,
  );
}
