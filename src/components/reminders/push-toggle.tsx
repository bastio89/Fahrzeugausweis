"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BellRing, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";

type Status = "loading" | "unsupported" | "denied" | "off" | "on" | "notConfigured";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Subscribes this browser to push reminders (service worker /sw.js). */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("reminder");
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check(): Promise<Status> {
      if (!publicKey) return "notConfigured";
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
      if (Notification.permission === "denied") return "denied";
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await reg.pushManager.getSubscription();
      return sub ? "on" : "off";
    }
    check()
      .catch(() => "unsupported" as const)
      .then((s) => !cancelled && setStatus(s));
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  async function enable() {
    if (!publicKey) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      setStatus(res.ok ? "on" : "off");
    } catch {
      setStatus("unsupported");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading") return null;
  if (status === "notConfigured") return <p className="text-sm text-ink-500">{t("pushNotConfigured")}</p>;
  if (status === "unsupported") return <p className="text-sm text-ink-500">{t("pushUnsupported")}</p>;
  if (status === "denied") return <p className="text-sm text-ink-500">{t("pushDenied")}</p>;
  return status === "on" ? (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-emerald-700">{t("pushEnabled")}</p>
      <Button variant="ghost" size="sm" onClick={disable} disabled={busy}>
        <BellOff className="h-4 w-4" aria-hidden="true" />
        {t("pushDisable")}
      </Button>
    </div>
  ) : (
    <Button variant="outline" size="sm" onClick={enable} disabled={busy}>
      <BellRing className="h-4 w-4" aria-hidden="true" />
      {t("pushEnable")}
    </Button>
  );
}
