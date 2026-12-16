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
  return (
    <Badge tone={tone}>
      {t("nextMfk")}: {formatDate(result.dueDate, locale)}
      <span className="opacity-70">
        ·{" "}
        {result.source === "aufgebot"
          ? t("mfkFromAufgebot")
          : result.basis === "projected"
            ? t("mfkProjected")
            : t("mfkEstimated")}
      </span>
    </Badge>
  );
}
