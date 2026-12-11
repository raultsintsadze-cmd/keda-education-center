import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";
import { assertNotProductionDb } from "./src/lib/prod-guard";

// Local overrides first (keda_dev database), then Vercel-pulled values.
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  loadEnv({ path: ".env.development.local", quiet: true });
}
loadEnv({ path: ".env.local", quiet: true });

assertNotProductionDb("prisma");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations need a direct (unpooled) connection on Neon.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
