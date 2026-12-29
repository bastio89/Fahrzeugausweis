/**
 * Whether this is the live deployment that real users reach (not a preview, a local
 * run or CI). Vercel sets VERCEL_ENV; on another host, set APP_ENV=production.
 *
 * Test stand-ins (sample AI values, emails kept in a table, plans without payment)
 * are never used there, even if a variable is missing.
 */
export function isLiveDeployment(): boolean {
  return (process.env.APP_ENV || process.env.VERCEL_ENV) === "production";
}
