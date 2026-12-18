import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/site/logo";
import { LocaleMenu } from "@/components/site/locale-menu";
import { LocaleHint } from "@/components/site/locale-hint";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("auth");

  return (
    <div className="flex min-h-full flex-1 bg-ink-50">
      {/* Laptop: a calm picture on the leading half */}
      <aside className="relative hidden overflow-hidden lg:block lg:w-[46%] xl:w-1/2">
        <div className="sticky top-0 h-svh">
          <div className="absolute inset-0">
            <Image src="/media/auth.webp" alt="" fill sizes="50vw" loading="eager" fetchPriority="high" className="object-cover" />
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(6_18_21/0.55)_0%,rgb(6_18_21/0)_30%,rgb(6_18_21/0)_45%,rgb(6_18_21/0.85)_100%)]" />
          <Link href="/" aria-label="Home" className="pressable absolute top-7 left-8 rounded-xl text-white">
            <Logo tone="current" />
          </Link>
          <div className="absolute inset-x-8 bottom-10 max-w-md text-white xl:inset-x-12 xl:bottom-14">
            <p className="text-title text-balance">{t("panelTitle")}</p>
            <p className="mt-3 text-[1.0625rem] leading-relaxed text-white/75">{t("panelText")}</p>
          </div>
        </div>
      </aside>

      <main id="main" className="relative flex min-w-0 flex-1 flex-col">
        {/* Phone: the same picture as a soft banner behind the card */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-64 overflow-hidden lg:hidden">
          <Image src="/media/auth.webp" alt="" fill sizes="100vw" loading="eager" className="object-cover object-[50%_62%]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(6_18_21/0.25),rgb(245_246_248/0)_45%,var(--color-ink-50)_100%)]" />
        </div>
        <div className="relative flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),1rem)] sm:px-6 lg:justify-end lg:pt-6">
          <Link href="/" aria-label="Home" className="pressable rounded-xl text-white lg:hidden">
            <Logo tone="current" />
          </Link>
          <LocaleMenu tone="floating" />
        </div>
        <div className="relative flex flex-1 flex-col justify-center px-4 pt-20 pb-12 sm:px-6 lg:pt-8">{children}</div>
      </main>
      <LocaleHint />
    </div>
  );
}
