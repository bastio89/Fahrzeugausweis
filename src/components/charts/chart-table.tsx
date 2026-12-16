import { getTranslations } from "next-intl/server";

/** Accessible table view of a chart's data. */
export async function ChartTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: [string, string];
  rows: [string, string][];
}) {
  const t = await getTranslations("charts");
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-xs font-medium text-ink-500 hover:text-ink-800">
        {t("showTable")}
      </summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-ink-200 text-xs text-ink-500">
            <th className="py-1.5 font-medium">{head[0]}</th>
            <th className="py-1.5 text-right font-medium">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i} className="border-b border-ink-100">
              <td className="py-1.5">{a}</td>
              <td className="py-1.5 text-right tabular-nums">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
