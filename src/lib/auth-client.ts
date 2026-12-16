"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, magicLinkClient, twoFactorClient } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields<typeof auth>(),
    magicLinkClient(),
    twoFactorClient({
      onTwoFactorRedirect() {
        const locale = window.location.pathname.split("/")[1] || "de";
        // Full reload on purpose: the session cookie changed, all server components must re-render.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/${locale}/two-factor${window.location.search}`);
      },
    }),
  ],
});
