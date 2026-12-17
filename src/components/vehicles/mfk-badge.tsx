import { getTranslations } from "next-intl/server";
import type { MfkResult } from "@/lib/mfk";
import { dueState } from "@/lib/reminders/schedule";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export async function MfkBadge({ result, locale }: { result: MfkResult; locale: string }) {
  const t = await getTranslations("vehicle");
  if (result.source === "unknown") {
    return <Badge tone="neutral">{result.reason === "unsupportedType" ? t("mfkUnknown") : t("mfkMissing")}</Badge>;
  }
  const state = dueState(result.dueDate, "open");
  const tone = state === "overdue" ? "danger" : state === "soon" ? "warning" : "success";
  const dot = tone === "danger" ? "bg-red-500" : tone === "warning" ? "bg-amber-500" : "bg-emerald-500";
  return (
    <Badge tone={tone} className="flex-wrap gap-x-1.5 gap-y-1 self-start rounded-xl py-1.5 leading-tight">
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <span className="whitespace-nowrap">
        {t("nextMfk")}: {formatDate(result.dueDate, locale)}
      </span>
      <span className="whitespace-nowrap font-medium opacity-75">
        {result.source === "aufgebot"
          ? t("mfkFromAufgebot")
          : result.basis === "projected"
            ? t("mfkProjected")
            : t("mfkEstimated")}
      </span>
    </Badge>
  );
}
