import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "404",
  robots: { index: false },
};

// Unmatched URLs outside a locale. Kept multilingual and static on purpose.
export default function GlobalNotFound() {
  return (
    <html lang="de-CH">
      <body className="flex min-h-screen items-center justify-center bg-ink-50 p-6">
        <main className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-semibold">404</h1>
          <p className="text-ink-600">
            Seite nicht gefunden · Page introuvable · Pagina non trovata · Page not found
          </p>
          <p className="flex justify-center gap-3 text-sm">
            <Link className="text-brand-700 underline" href="/de">Deutsch</Link>
            <Link className="text-brand-700 underline" href="/fr">Français</Link>
            <Link className="text-brand-700 underline" href="/it">Italiano</Link>
            <Link className="text-brand-700 underline" href="/en">English</Link>
          </p>
        </main>
      </body>
    </html>
  );
}
