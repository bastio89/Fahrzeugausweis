type AuthError = { code?: string; message?: string; status?: number } | null | undefined;

/** Maps Better Auth errors to keys in the "auth" message namespace. */
export function authErrorKey(error: AuthError):
  | "errorInvalidCredentials"
  | "errorEmailNotVerified"
  | "errorUserExists"
  | "errorWeakPassword"
  | "errorInvalidCode"
  | "errorRateLimit"
  | null {
  if (!error) return null;
  const code = (error.code ?? "").toUpperCase();
  if (error.status === 429 || code.includes("TOO_MANY")) return "errorRateLimit";
  if (code.includes("EMAIL_NOT_VERIFIED")) return "errorEmailNotVerified";
  if (code.includes("USER_ALREADY_EXISTS")) return "errorUserExists";
  if (code.includes("PASSWORD_TOO_SHORT") || code.includes("PASSWORD_TOO_LONG")) return "errorWeakPassword";
  if (code.includes("CODE") || code.includes("OTP") || code.includes("TOTP") || code.includes("BACKUP")) return "errorInvalidCode";
  if (code.includes("INVALID_EMAIL_OR_PASSWORD") || code.includes("CREDENTIAL") || code.includes("INVALID_PASSWORD"))
    return "errorInvalidCredentials";
  return null;
}

/** Only allow redirects into the app of the given locale (no open redirects). */
export function safeNext(next: string | null | undefined, locale: string): string {
  if (next && next.startsWith(`/${locale}/app`) && !next.startsWith("//") && !next.includes("://")) return next;
  return `/${locale}/app`;
}
