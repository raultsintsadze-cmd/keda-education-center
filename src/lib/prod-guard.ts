/**
 * Local safety net: commands run on a developer machine must never touch the production database by
 * accident. Production is the Neon database named "neondb" (dev/test use "keda_dev" on the same host),
 * so the database name is the reliable signal. Extra hosts can be listed in PROD_DB_HOSTS (comma-separated).
 *
 * On Vercel (VERCEL=1) the check is skipped: there production is the intended target.
 * Locally it can be bypassed for one command with PROD_OK=1, e.g. `PROD_OK=1 npx prisma migrate status`.
 */
export const PROD_DB_NAMES = ["neondb"];

function describe(url: string | undefined): { name: string; host: string } | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return { name: decodeURIComponent(u.pathname.replace(/^\//, "")), host: u.hostname };
  } catch {
    return null;
  }
}

export function isProductionDbUrl(url: string | undefined): boolean {
  const d = describe(url);
  if (!d) return false;
  const hosts = (process.env.PROD_DB_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  return PROD_DB_NAMES.includes(d.name) || hosts.includes(d.host);
}

/**
 * Throws if DATABASE_URL / DATABASE_URL_UNPOOLED point at production outside Vercel.
 * `allowOverride: false` is for test suites, which must never run against production.
 */
export function assertNotProductionDb(context: string, opts: { allowOverride?: boolean } = {}): void {
  if (process.env.VERCEL) return;
  const allowOverride = opts.allowOverride ?? true;
  if (allowOverride && process.env.PROD_OK === "1") return;
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"] as const) {
    const url = process.env[key];
    if (isProductionDbUrl(url)) {
      const d = describe(url)!;
      throw new Error(
        `[${context}] Refusing to use the production database ("${d.name}" via ${key}) from a local machine.` +
          (allowOverride ? " If this is intended, re-run the single command with PROD_OK=1." : " Tests never run against production."),
      );
    }
  }
}
