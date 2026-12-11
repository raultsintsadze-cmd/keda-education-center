import { config } from "dotenv";
import { assertNotProductionDb } from "../../src/lib/prod-guard";

config({ path: ".env.development.local", quiet: true });
assertNotProductionDb("integration tests", { allowOverride: false });
// Keep real SMTP out of tests: undelivered mail goes to ./mail-sink (synthetic data only).
delete process.env.SMTP_HOST;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.MAIL_FAIL;
