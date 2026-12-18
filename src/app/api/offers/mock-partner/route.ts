import { NextResponse, type NextRequest } from "next/server";
import { activePartner } from "@/lib/offers/partners";
import { postbackSecret } from "@/lib/offers/conversions";

export const dynamic = "force-dynamic";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function mockPartner() {
  const p = activePartner();
  return p?.network === "mock" ? p : null;
}

function page(params: [string, string][], subid: string, notice = "") {
  const rows = params.map(([k, v]) => `<dt>${esc(k)}</dt><dd data-param="${esc(k)}">${esc(v)}</dd>`).join("");
  const option = (v: string) => `<option value="${v}">${v}</option>`;
  return `<!doctype html>
<html lang="de">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Muster-Vergleich (Testpartner)</title></head>
<body>
<h1>Muster-Vergleich (Testpartner)</h1>
<p>Diese Seite ersetzt in Entwicklung und Tests das Vergleichsportal. Sie zeigt die empfangenen Parameter.</p>
${notice ? `<p id="notice">${esc(notice)}</p>` : ""}
<dl id="params">${rows}</dl>
<h2>Abschluss melden</h2>
<p>Sendet einen Postback an die App, wie es ein Netzwerk tun würde.</p>
<form method="post" action="/api/offers/mock-partner">
<input type="hidden" name="subid" value="${esc(subid)}">
<label>Transaktion <input name="txid" value="MOCK-${esc(subid.slice(0, 8))}"></label>
<label>Art <select name="type">${option("sale")}${option("lead")}</select></label>
<label>Status <select name="status">${["pending", "approved", "rejected", "paid"].map(option).join("")}</select></label>
<label>Provision CHF <input name="commission" value="40.00"></label>
<button type="submit">Postback senden</button>
</form>
</body>
</html>`;
}

const HTML = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

/**
 * Stand-in for the comparison portal in development and tests (docs/AFFILIATE.md 5.4):
 * shows exactly the parameters it received and can send a postback. Only with
 * OFFERS_CAR_INSURANCE_PARTNER=mock.
 */
export async function GET(request: NextRequest) {
  if (!mockPartner()) return new NextResponse("Not found", { status: 404 });
  const params = [...request.nextUrl.searchParams.entries()];
  return new NextResponse(page(params, request.nextUrl.searchParams.get("subid") ?? ""), { headers: HTML });
}

/** «Postback senden»: calls the real postback endpoint, server to server. */
export async function POST(request: NextRequest) {
  const partner = mockPartner();
  if (!partner) return new NextResponse("Not found", { status: 404 });
  const form = await request.formData();
  const body = new URLSearchParams();
  for (const k of ["subid", "txid", "type", "status", "commission"]) body.set(k, String(form.get(k) ?? ""));
  const res = await fetch(new URL("/api/offers/postback/mock", request.url), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-postback-secret": postbackSecret(partner) ?? "" },
    body,
    cache: "no-store",
  });
  const result = (await res.json().catch(() => ({}))) as { created?: boolean; error?: string };
  const notice = res.ok ? (result.created ? "Postback gesendet: neue Conversion." : "Postback gesendet: Conversion aktualisiert.") : `Fehler: ${result.error ?? res.status}`;
  return new NextResponse(page([], body.get("subid") ?? "", notice), { status: res.ok ? 200 : 502, headers: HTML });
}
