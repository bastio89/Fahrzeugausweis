import { getTranslations } from "next-intl/server";
import { RegistrationPaper } from "@/components/guide/registration-paper";
import { sampleFields } from "@/components/guide/sample-fields";

/** Decorative viewfinder that shows which page of the document goes in front of the camera. */
export async function ScanViewfinder({ locale }: { locale: string }) {
  const [h, g] = await Promise.all([getTranslations("home"), getTranslations("guide")]);
  const values = Object.fromEntries(
    sampleFields(locale)
      .filter((x) => x.side === "vehicle")
      .map((x) => [x.nr, x.value === "—" ? "" : x.value]),
  );
  return (
    <div
      aria-hidden="true"
      className="relative isolate flex items-center gap-5 overflow-hidden rounded-[2rem] bg-night-900 p-5 pr-6 shadow-lift sm:gap-8 sm:p-7"
    >
      <span className="absolute -top-24 -left-10 -z-10 h-64 w-[70%] rounded-full bg-brand-500/25 blur-3xl" />
      <div className="relative w-[34%] max-w-[10.5rem] shrink-0">
        <RegistrationPaper
          pages="vehicle"
          values={values}
          watermark={g("sample").split(" ")[0]}
          className="w-full -rotate-[1.5deg] shadow-[0_24px_48px_-16px_rgb(0_0_0/0.6)]"
        />
        <span className="scan-brackets absolute -inset-2 rounded-xl border-2 border-white/90" />
        <span className="story-scanline absolute -inset-x-2 top-0 h-[3px] rounded-full bg-brand-300 shadow-[0_0_20px_5px_rgb(52_207_174/0.6)]" />
      </div>
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold text-white sm:text-lg sm:tracking-[-0.01em]">{h("storyAlign")}</p>
        <p className="mt-1 text-[0.8125rem] text-brand-300 sm:text-sm">{h("storyReading")}</p>
      </div>
    </div>
  );
}
