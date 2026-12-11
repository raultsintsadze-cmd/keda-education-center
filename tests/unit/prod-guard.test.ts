import { afterEach, describe, expect, it, vi } from "vitest";
import { assertNotProductionDb } from "../../src/lib/prod-guard";

const PROD = "postgresql://u:p@ep-x.neon.tech/neondb?sslmode=require";
const DEV = "postgresql://u:p@ep-x.neon.tech/keda_dev?sslmode=require";

function env(vars: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v as string);
}

afterEach(() => vi.unstubAllEnvs());

describe("production database guard", () => {
  it("allows the production database only in the Vercel production deployment", () => {
    env({ VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: PROD, DATABASE_URL_UNPOOLED: PROD });
    expect(() => assertNotProductionDb("test")).not.toThrow();
  });

  it("refuses it in a Vercel preview, even with PROD_OK=1", () => {
    env({ VERCEL: "1", VERCEL_ENV: "preview", PROD_OK: "1", DATABASE_URL: DEV, DATABASE_URL_UNPOOLED: PROD });
    expect(() => assertNotProductionDb("test")).toThrow(/preview/);
  });

  it("lets a preview use the dev database", () => {
    env({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: DEV, DATABASE_URL_UNPOOLED: DEV });
    expect(() => assertNotProductionDb("test")).not.toThrow();
  });

  it("refuses it locally unless PROD_OK=1, and never for tests", () => {
    env({ VERCEL: "", VERCEL_ENV: "", PROD_OK: "", DATABASE_URL: PROD, DATABASE_URL_UNPOOLED: DEV });
    expect(() => assertNotProductionDb("test")).toThrow(/local machine/);
    vi.stubEnv("PROD_OK", "1");
    expect(() => assertNotProductionDb("test")).not.toThrow();
    expect(() => assertNotProductionDb("test", { allowOverride: false })).toThrow();
  });
});
