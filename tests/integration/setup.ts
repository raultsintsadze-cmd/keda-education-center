import { config } from "dotenv";

config({ path: ".env.development.local", quiet: true });
if (/neondb\?/.test(process.env.DATABASE_URL ?? "")) throw new Error("Refusing to run integration tests against the production database");
// Keep real SMTP out of tests: undelivered mail goes to ./mail-sink (synthetic data only).
delete process.env.SMTP_HOST;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.MAIL_FAIL;
