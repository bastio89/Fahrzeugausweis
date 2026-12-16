import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/button";
import { Logo } from "@/components/site/logo";

export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <Logo />
      <h1 className="mt-6 text-2xl font-semibold">{t("notFoundTitle")}</h1>
      <p className="text-ink-600">{t("notFoundText")}</p>
      <Link href="/" className={buttonClasses("primary", "md")}>
        {t("home")}
      </Link>
    </main>
  );
}
