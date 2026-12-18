import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Download, ExternalLink, FileText, Pencil, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { DOCUMENT_CATEGORIES, listDocuments } from "@/lib/documents";
import { getLimits, storageUsed } from "@/lib/limits";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { deleteDocumentAction, updateDocumentAction } from "./actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Input, Select } from "@/components/ui/form";
import { DocumentUpload } from "@/components/documents/document-upload";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export async function generateMetadata({ params }: PageProps<"/[locale]/app/vehicles/[id]/documents">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "documents" });
  return { title: t("title") };
}

export default async function DocumentsPage({ params, searchParams }: PageProps<"/[locale]/app/vehicles/[id]/documents">) {
  const { locale, id } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const v = await getAccessibleVehicle(user.id, id);
  if (!v) notFound();
  const t = await getTranslations("documents");
  const c = await getTranslations("common");

  const [docs, used, { limits }] = await Promise.all([listDocuments(v.userId, v.id), storageUsed(v.userId), getLimits(v.userId)]);
  const counts = new Map<string, number>();
  for (const d of docs) counts.set(d.category, (counts.get(d.category) ?? 0) + 1);
  const filter = typeof sp.category === "string" && counts.has(sp.category) ? sp.category : null;
  const shown = filter ? docs.filter((d) => d.category === filter) : docs;
  const share = Math.min(1, used / limits.storageBytes);
  const base = `/app/vehicles/${v.id}/documents`;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">
        {docs.length > 0 && (
          <nav aria-label={t("category")} className="flex flex-wrap gap-1.5">
            {[null, ...DOCUMENT_CATEGORIES.filter((k) => counts.has(k))].map((k) => (
              <Link
                key={k ?? "all"}
                href={k ? `${base}?category=${k}` : base}
                aria-current={filter === k ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm",
                  filter === k ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-ink-200 bg-white text-ink-600 hover:border-ink-300",
                )}
              >
                {k ? t(`categories.${k}`) : c("all")} <span className="text-ink-400">{k ? counts.get(k) : docs.length}</span>
              </Link>
            ))}
          </nav>
        )}
        {shown.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-ink-500">{t("empty")}</CardContent>
          </Card>
        ) : (
          <ul className="space-y-3" data-testid="document-list">
            {shown.map((d) => {
              const url = `/api/files/${d.fileKey}`;
              return (
                <li key={d.id} className="rounded-3xl border border-ink-200/70 bg-white shadow-soft p-4" data-testid="document">
                  <div className="flex items-start gap-4">
                    <a href={url} target="_blank" rel="noopener" className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink-200 bg-ink-50">
                      {d.mimeType.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <FileText className="h-7 w-7 text-red-600" aria-hidden="true" />
                      )}
                    </a>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink-900" data-testid="document-title">
                        {d.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-500">
                        <Badge tone="brand">{t(`categories.${d.category}` as "categories.other")}</Badge>
                        {d.documentDate && <span>{formatDate(d.documentDate, locale)}</span>}
                        <span>{formatBytes(d.sizeBytes, locale)}</span>
                        <span className="hidden sm:inline">· {t("uploadedOn", { date: formatDate(d.createdAt, locale) })}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <a href={url} target="_blank" rel="noopener" className={buttonClasses("ghost", "sm", "px-2")}>
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          {c("open")}
                        </a>
                        <a href={`${url}?download=1`} className={buttonClasses("ghost", "sm", "px-2")}>
                          <Download className="h-4 w-4" aria-hidden="true" />
                          {c("download")}
                        </a>
                        <form action={deleteDocumentAction}>
                          <input type="hidden" name="id" value={d.id} />
                          <input type="hidden" name="locale" value={locale} />
                          <ConfirmButton message={c("confirmDelete")} className={buttonClasses("ghost", "sm", "px-2 text-red-700 hover:bg-red-50")}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            {c("delete")}
                          </ConfirmButton>
                        </form>
                      </div>
                    </div>
                  </div>
                  <details className="group mt-2">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900 [&::-webkit-details-marker]:hidden">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      {c("edit")}
                    </summary>
                    <form action={updateDocumentAction} className="mt-3 grid gap-3 sm:grid-cols-3">
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <Field label={t("titleField")} htmlFor={`title-${d.id}`} className="sm:col-span-3">
                        <Input id={`title-${d.id}`} name="title" defaultValue={d.title} maxLength={120} />
                      </Field>
                      <Field label={t("category")} htmlFor={`cat-${d.id}`} className="sm:col-span-2">
                        <Select id={`cat-${d.id}`} name="category" defaultValue={d.category}>
                          {DOCUMENT_CATEGORIES.map((k) => (
                            <option key={k} value={k}>
                              {t(`categories.${k}`)}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label={t("documentDate")} htmlFor={`date-${d.id}`}>
                        <Input id={`date-${d.id}`} name="documentDate" type="date" defaultValue={d.documentDate ?? ""} />
                      </Field>
                      <div>
                        <Button type="submit" size="sm">
                          {c("save")}
                        </Button>
                      </div>
                    </form>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("upload")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DocumentUpload vehicleId={v.id} defaultCategory={filter ?? "other"} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 text-sm">
            <p className="text-ink-700" data-testid="storage-usage">
              {t("storage", { used: formatBytes(used, locale), max: formatBytes(limits.storageBytes, locale) })}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
              <div className={cn("h-full rounded-full", share > 0.9 ? "bg-red-500" : "bg-brand-600")} style={{ width: `${Math.max(share * 100, used > 0 ? 1 : 0)}%` }} />
            </div>
            {/* Members cannot upgrade the owner's plan */}
            {share > 0.8 && v.userId === user.id && (
              <Link href="/app/settings?upgrade=plus#billing" className="inline-block font-medium text-brand-700 hover:underline">
                {c("upgrade")}
              </Link>
            )}
            <p className="text-xs text-ink-500">{t("privacyNote")}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
