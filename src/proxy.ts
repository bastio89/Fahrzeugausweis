import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { getSessionCookie } from "better-auth/cookies";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
const appPath = new RegExp(`^/(${routing.locales.join("|")})/app(?:/|$)`);

export default function proxy(request: NextRequest) {
  // Optimistic check only (cookie present). Pages verify the session on the server.
  const match = request.nextUrl.pathname.match(appPath);
  if (match && !getSessionCookie(request)) {
    const url = new URL(`/${match[1]}/login`, request.url);
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  if (match) {
    // The app layout moves the page into the account's language and needs to know which page it was.
    // Always overwritten here, so a client cannot inject its own value. next-intl forwards request headers.
    request.headers.set("x-pathname", request.nextUrl.pathname + request.nextUrl.search);
  }
  return intl(request);
}

export const config = {
  // All paths except API routes, Next internals, Vercel internals and files with an extension
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
