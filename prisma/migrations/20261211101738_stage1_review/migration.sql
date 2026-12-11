-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "previousSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "refFeeMax" INTEGER,
ADD COLUMN     "refFeeMin" INTEGER;

-- CreateTable
CREATE TABLE "HistoricalCertificate" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "course" JSONB NOT NULL,
    "count" INTEGER NOT NULL,
    "fundedBy" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "seedKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HistoricalCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HistoricalCertificate_seedKey_key" ON "HistoricalCertificate"("seedKey");

-- ── Data (stage 1 review). Each update only touches seeded values staff have not changed. ──

-- One transliteration scheme for slugs (ქ→q, კ→k, ყ→y, ფ→f, ჩ/ჭ→ch, ც/წ→ts, ხ→kh, ღ→gh, შ→sh, ჟ→zh, ძ→dz, ჯ→j).
-- Old slugs are kept in previousSlugs and redirected (301) to the new ones.
UPDATE "Course" SET "previousSlugs" = array_append("previousSlugs", slug), slug = 'qartuli-ena'
  WHERE "seedKey" = 'georgian' AND slug = 'kartuli-ena';
UPDATE "Course" SET "previousSlugs" = array_append("previousSlugs", slug), slug = 'qsova'
  WHERE "seedKey" = 'knitting' AND slug = 'kseva';
UPDATE "Course" SET "previousSlugs" = array_append("previousSlugs", slug), slug = 'jvaredini-qargva'
  WHERE "seedKey" = 'cross-stitch' AND slug = 'jvarediani-qarguloba';

-- "ჯვრედინი ქარგულობა" → "ჯვარედინი ქარგვა"
UPDATE "Course" SET title = '{"ka": "ჯვარედინი ქარგვა", "en": "Cross-stitch", "de": "Kreuzstich"}'::jsonb
  WHERE "seedKey" = 'cross-stitch' AND title->>'ka' = 'ჯვრედინი ქარგულობა';
UPDATE "Course" SET summary = jsonb_set(summary, '{ka}', to_jsonb(replace(summary->>'ka', 'ჯვრედინი ქარგვის', 'ჯვარედინი ქარგვის')))
  WHERE "seedKey" = 'cross-stitch' AND summary->>'ka' LIKE '%ჯვრედინი ქარგვის%';

-- Indicative monthly fees from SPEC §6 (shown until a group with a fee is published).
UPDATE "Course" SET "refFeeMin" = 95,  "refFeeMax" = 125 WHERE "seedKey" = 'english'  AND "refFeeMin" IS NULL;
UPDATE "Course" SET "refFeeMin" = 105, "refFeeMax" = 105 WHERE "seedKey" = 'math'     AND "refFeeMin" IS NULL;
UPDATE "Course" SET "refFeeMin" = 65,  "refFeeMax" = 125 WHERE "seedKey" = 'georgian' AND "refFeeMin" IS NULL;

-- German FAQ answers: informal "du".
UPDATE "MadoKnowledge" SET answer = jsonb_set(answer, '{de}', to_jsonb('Bring einen Personalausweis oder eine Geburtsurkunde ins Zentrum und fülle das Formular vor Ort aus. Bei Minderjährigen füllt es ein Elternteil aus.'::text))
  WHERE "seedKey" = 'what-to-bring' AND answer->>'de' = 'Bringen Sie einen Personalausweis oder eine Geburtsurkunde ins Zentrum und füllen Sie das Formular vor Ort aus. Bei Minderjährigen füllt es ein Elternteil aus.';
UPDATE "MadoKnowledge" SET answer = jsonb_set(answer, '{de}', to_jsonb('Die Aufnahme erfolgt über einen Einstufungstest. Das Zentrum teilt dir den Termin mit.'::text))
  WHERE "seedKey" = 'placement-test' AND answer->>'de' = 'Die Aufnahme erfolgt über einen Einstufungstest. Das Zentrum teilt Ihnen den Termin mit.';

-- Historical certificates (strategic plan): 64 + 30 = 94.
INSERT INTO "HistoricalCertificate" ("id", "period", "course", "count", "fundedBy", "sortOrder", "seedKey", "updatedAt") VALUES
  (gen_random_uuid()::text, '2021', '{"ka": "საოფისე პროგრამები", "en": "Office programs", "de": "Büroprogramme"}', 12, NULL, 0, '2021-office', NOW()),
  (gen_random_uuid()::text, '2021', '{"ka": "ფინანსური განათლება", "en": "Financial education", "de": "Finanzbildung"}', 12, NULL, 1, '2021-finance', NOW()),
  (gen_random_uuid()::text, '2021', '{"ka": "იურიდიული კონსულტაცია", "en": "Legal advice", "de": "Rechtsberatung"}', 12, NULL, 2, '2021-legal', NOW()),
  (gen_random_uuid()::text, '2022', '{"ka": "იურიდიული კონსულტაცია", "en": "Legal advice", "de": "Rechtsberatung"}', 10, NULL, 3, '2022-legal', NOW()),
  (gen_random_uuid()::text, '2023', '{"ka": "ჯვარედინი ქარგვა", "en": "Cross-stitch", "de": "Kreuzstich"}', 6, NULL, 4, '2023-cross-stitch', NOW()),
  (gen_random_uuid()::text, '2023', '{"ka": "კერვა", "en": "Sewing", "de": "Nähen"}', 1, NULL, 5, '2023-sewing', NOW()),
  (gen_random_uuid()::text, '2024', '{"ka": "ქსოვა", "en": "Knitting", "de": "Stricken"}', 6, NULL, 6, '2024-knitting', NOW()),
  (gen_random_uuid()::text, '2024', '{"ka": "ჯვარედინი ქარგვა", "en": "Cross-stitch", "de": "Kreuzstich"}', 5, NULL, 7, '2024-cross-stitch', NOW()),
  (gen_random_uuid()::text, '2023–2025', '{"ka": "ბუღალტერია", "en": "Accounting", "de": "Buchhaltung"}', 10, '{"ka": "ქედის მუნიციპალიტეტი", "en": "Keda Municipality", "de": "Gemeinde Keda"}', 8, 'muni-accounting', NOW()),
  (gen_random_uuid()::text, '2023–2025', '{"ka": "ქსოვა", "en": "Knitting", "de": "Stricken"}', 5, '{"ka": "ქედის მუნიციპალიტეტი", "en": "Keda Municipality", "de": "Gemeinde Keda"}', 9, 'muni-knitting', NOW()),
  (gen_random_uuid()::text, '2023–2025', '{"ka": "ნივთების ხელახალი გამოყენება (აფსაიკლინგი)", "en": "Upcycling", "de": "Upcycling"}', 5, '{"ka": "ქედის მუნიციპალიტეტი", "en": "Keda Municipality", "de": "Gemeinde Keda"}', 10, 'muni-upcycling', NOW()),
  (gen_random_uuid()::text, '2023–2025', '{"ka": "სათამაშოების დამზადება ძაფისგან", "en": "Toy-making from yarn", "de": "Spielzeug aus Garn"}', 5, '{"ka": "ქედის მუნიციპალიტეტი", "en": "Keda Municipality", "de": "Gemeinde Keda"}', 11, 'muni-yarn-toys', NOW()),
  (gen_random_uuid()::text, '2023–2025', '{"ka": "სოციალური მედიის მართვა", "en": "Social media management", "de": "Social-Media-Management"}', 5, '{"ka": "ქედის მუნიციპალიტეტი", "en": "Keda Municipality", "de": "Gemeinde Keda"}', 12, 'muni-social-media', NOW())
ON CONFLICT ("seedKey") DO NOTHING;
