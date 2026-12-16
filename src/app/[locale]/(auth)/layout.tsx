import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LocaleSwitcher } from "@/components/site/locale-switcher";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <main id="main" className="flex flex-1 flex-col bg-gradient-to-b from-white to-ink-50 px-4 py-10 sm:py-16">
      <div className="mx-auto mb-6 flex w-full max-w-md justify-end">
        <LocaleSwitcher />
      </div>
      {children}
    </main>
  );
}
