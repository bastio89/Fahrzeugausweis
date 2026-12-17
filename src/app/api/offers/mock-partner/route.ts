import { NextResponse, type NextRequest } from "next/server";
import { activePartner } from "@/lib/offers/partners";

export const dynamic = "force-dynamic";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function mockActive() {
  return activePartner()?.network === "mock";
}

/**
 * Stand-in for the comparison portal in development and tests (docs/AFFILIATE.md 5.4):
 * shows exactly the parameters it received. Only with OFFERS_CAR_INSURANCE_PARTNER=mock.
 */
export async function GET(request: NextRequest) {
  if (!mockActive()) return new NextResponse("Not found", { status: 404 });
  const params = [...request.nextUrl.searchParams.entries()];
  const rows = params.map(([k, v]) => `<dt>${esc(k)}</dt><dd data-param="${esc(k)}">${esc(v)}</dd>`).join("");
  const html = `<!doctype html>
<html lang="de">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Muster-Vergleich (Testpartner)</title></head>
<body>
<h1>Muster-Vergleich (Testpartner)</h1>
<p>Diese Seite ersetzt in Entwicklung und Tests das Vergleichsportal. Sie zeigt die empfangenen Parameter.</p>
<dl id="params">${rows}</dl>
</body>
</html>`;
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
