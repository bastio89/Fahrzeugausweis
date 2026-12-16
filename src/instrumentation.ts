import type { Instrumentation } from "next";

/**
 * Server errors → ERROR_WEBHOOK_URL (optional; Slack- and Discord-compatible: "text" and "content").
 * Sent: message, digest, path without query string, route and environment. Never headers,
 * cookies, query parameters or request bodies, as they can contain personal data or tokens.
 */
const recent = new Map<string, number>();
const DEDUPE_MS = 60_000;

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url) return;

  const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined;
  const path = request.path.split("?")[0];
  const key = `${digest ?? message}|${context.routePath}`;
  const now = Date.now();
  if ((recent.get(key) ?? 0) > now - DEDUPE_MS) return;
  recent.set(key, now);
  if (recent.size > 500) recent.clear();

  const env = process.env.VERCEL_ENV ?? process.env.NODE_ENV;
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
  const text = `[${env}${version ? ` ${version}` : ""}] ${request.method} ${path} (${context.routeType}): ${message}${digest ? ` · digest ${digest}` : ""}`;

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        content: text,
        message,
        digest,
        method: request.method,
        path,
        routePath: context.routePath,
        routeType: context.routeType,
        environment: env,
        version,
        time: new Date(now).toISOString(),
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Reporting must never cause a second error.
  }
};
