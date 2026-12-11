/**
 * SAMPLE data for local development, design review and automated tests. Never run on production.
 * Opens seeded groups with synthetic dates/capacities and adds a "Sample" test course with
 * a long Georgian title, a full group and a scheduled group. All sample rows have term = "SAMPLE".
 */
import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.development.local", quiet: true });
loadEnv({ path: ".env.local", quiet: true });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { assertNotProductionDb } from "../src/lib/prod-guard";

// Sample data must never reach production, not even with PROD_OK=1.
if (process.env.VERCEL_ENV === "production") {
  console.error("Refusing to load sample data into the production database.");
  process.exit(1);
}
assertNotProductionDb("seed-sample", { allowOverride: false });

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! }) });
const day = 86_400_000;

async function main() {
  const now = Date.now();
  const tt = (ka: string, en: string, de: string) => ({ ka, en, de });
  const open = {
    intakeState: "OPEN" as const, capacity: 15, startDate: new Date(now + 20 * day), regOpensAt: new Date(now - day), regClosesAt: null, term: "SAMPLE",
    timetable: tt("ორშაბათი და ოთხშაბათი, 16:00", "Mondays and Wednesdays, 16:00", "Montags und mittwochs, 16:00"),
    venue: tt("ცენტრი, სოფ. აგარა", "The center, Agara", "Im Zentrum, Agara"),
  };
  for (const key of ["english-abit", "english-9-11", "knitting-1", "ai-1", "georgian-5-11"]) {
    await db.courseGroup.updateMany({ where: { seedKey: key, term: null }, data: open });
  }
  await db.course.updateMany({ where: { seedKey: { in: ["english", "knitting"] } }, data: { outcomesReviewed: true } });

  const course = await db.course.upsert({
    where: { seedKey: "sample-long" },
    update: {},
    create: {
      seedKey: "sample-long", slug: "sample-tsignis-sakhelosno", type: "FREE", audiences: ["YOUTH", "ADULT"], published: true, sortOrder: 5,
      title: tt(
        "[სანიმუშო] ტრადიციული აჭარული ხელსაქმისა და წიგნის სახელოსნოს პრაქტიკული საფუძვლები",
        "[Sample] Practical foundations of traditional Adjarian handicraft and bookbinding",
        "[Beispiel] Praktische Grundlagen des traditionellen adscharischen Kunsthandwerks und der Buchbinderei",
      ),
      summary: tt("სანიმუშო კურსი დიზაინისა და ტესტებისთვის.", "Sample course for design review and tests.", "Beispielkurs für Design-Review und Tests."),
      notes: tt("სანიმუშო მონაცემი — არ არის რეალური კურსი.", "Sample data — not a real course.", "Beispieldaten — kein echter Kurs."),
      durationMonths: 2, meetingsPerMonth: 4, sessionsPerWeek: 1,
    },
  });
  const sampleGroups = [
    { seedKey: "sample-full", label: tt("შევსებული ჯგუფი", "Full group", "Volle Gruppe"), ...open, capacity: 1 },
    { seedKey: "sample-scheduled", label: tt("დაგეგმილი ჯგუფი", "Scheduled group", "Geplante Gruppe"), ...open, intakeState: "SCHEDULED" as const, regOpensAt: new Date(now + 10 * day), regClosesAt: new Date(now + 20 * day) },
    { seedKey: "sample-closed", label: tt("დახურული ჯგუფი", "Closed group", "Geschlossene Gruppe"), ...open, intakeState: "CLOSED" as const },
  ];
  for (const g of sampleGroups) {
    await db.courseGroup.upsert({ where: { seedKey: g.seedKey }, update: {}, create: { ...g, courseId: course.id, sessionLengthMin: 60 } });
  }
  // Fill the full group with one accepted synthetic applicant.
  const full = await db.courseGroup.findUniqueOrThrow({ where: { seedKey: "sample-full" } });
  const taken = await db.enrollment.count({ where: { groupId: full.id, status: "ACCEPTED" } });
  if (taken === 0) {
    await db.application.create({
      data: {
        reference: "KCE-SAMPLE-00001", idempotencyKey: "sample-full-seat", locale: "ka", firstName: "სანიმუშო", lastName: "მონაწილე",
        phone: "+995555000001", ageBand: "AGE_36_PLUS", consentAt: new Date(), consentVersion: "sample", consentMethod: "PAPER",
        settlementOther: "Sample", enrollments: { create: { groupId: full.id, status: "ACCEPTED" } },
      },
    });
  }
  await db.newsPost.upsert({
    where: { slug: "sample-autumn-in-keda" },
    update: {},
    create: {
      slug: "sample-autumn-in-keda", published: true, eventDate: new Date(now + 14 * day),
      title: tt("[სანიმუშო] ფესტივალი „შემოდგომა ქედაში“", "[Sample] “Autumn in Keda” festival", "[Beispiel] Festival „Herbst in Keda“"),
      excerpt: tt("სანიმუშო ღონისძიება.", "Sample event.", "Beispielveranstaltung."),
      eventLocation: tt("ქედა", "Keda", "Keda"),
    },
  });
  console.log("✓ sample data loaded (development only)");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
