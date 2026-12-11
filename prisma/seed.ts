/**
 * Production seed. Safe to re-run: every record is keyed by seedKey/unique field and created only
 * if missing, so staff edits are never overwritten.
 * Georgian is the source text; EN/DE are translations marked needsReview.
 */
import { config as loadEnv } from "dotenv";
if (!process.env.VERCEL && process.env.NODE_ENV !== "production") loadEnv({ path: ".env.development.local", quiet: true });
loadEnv({ path: ".env.local", quiet: true });

import { assertNotProductionDb } from "../src/lib/prod-guard";
assertNotProductionDb("seed");

import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! }) });
type T = { ka: string; en: string; de: string };

async function setting(key: string, value: unknown) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as object }, update: {} });
}

async function main() {
  // ── Settings ───────────────────────────────────────────────────────────
  await setting("mission", {
    ka: "არაფორმალური განათლების მხარდაჭერა მსმენელთა საჭიროებებზე მორგებული, ადგილობრივ გამოცდილებაზე დაფუძნებული მომსახურებით.",
    en: "To support non-formal education by delivering services tailored to learners' needs and grounded in local experience.",
    de: "Non-formale Bildung zu fördern – mit Angeboten, die auf die Bedürfnisse der Lernenden zugeschnitten sind und auf lokaler Erfahrung beruhen.",
  });
  await setting("vision", {
    ka: "მაღალი ნდობით აღჭურვილი, ადგილობრივად აღიარებული ორგანიზაცია, რომელიც არაფორმალური განათლების მრავალფეროვან მომსახურებას სთავაზობს.",
    en: "A highly trusted, locally recognized organization offering a wide range of non-formal education services.",
    de: "Eine vertrauenswürdige, vor Ort anerkannte Organisation mit einem breiten Angebot non-formaler Bildung.",
  });
  await setting("values", {
    ka: "ობიექტურობა\nგამჭვირვალობა\nმიუკერძოებლობა\nთანამშრომლობა\nგანვითარება და ინოვაცია",
    en: "Objectivity\nTransparency\nImpartiality\nCooperation\nDevelopment & innovation",
    de: "Objektivität\nTransparenz\nUnparteilichkeit\nZusammenarbeit\nEntwicklung & Innovation",
  });
  await setting("history", {
    ka: "ქედის სათემო განათლების ცენტრი დაარსდა DVV International საქართველოს მხარდაჭერით. ცენტრი არის საქართველოს ზრდასრულთა განათლების ქსელის (GAEN) წევრი და თანამშრომლობს ქედის მუნიციპალიტეტის მერიასთან.",
    en: "Keda Community Education Center was founded with the support of DVV International Georgia. It is a member of the Georgian Adult Education Network (GAEN) and works in partnership with Keda Municipality City Hall.",
    de: "Das Gemeinschaftliche Bildungszentrum Keda wurde mit Unterstützung von DVV International Georgien gegründet. Es ist Mitglied des Georgischen Netzwerks für Erwachsenenbildung (GAEN) und arbeitet mit der Stadtverwaltung der Gemeinde Keda zusammen.",
  });

  // ── Courses (descriptions published separately from intake; groups start as DRAFT) ──
  const SCHOOL = ["SCHOOL"];
  const ALL = ["EVERYONE"];
  const paidNote: T = {
    ka: "ფასიან კურსებზე ჩარიცხვა ხდება შესარჩევი ტესტით. I სემესტრი — 4 თვე, თვეში 8 შეხვედრა, კვირაში 2-ჯერ.",
    en: "Paid courses: admission by placement test. 1st semester — 4 months, 8 meetings a month, twice a week.",
    de: "Kostenpflichtige Kurse: Aufnahme per Einstufungstest. 1. Semester — 4 Monate, 8 Termine pro Monat, zweimal pro Woche.",
  };
  const freeNote: T = {
    ka: "უფასო კურსი ღიაა ყველასთვის — ადგილობრივი მოსახლეობისა და დევნილებისთვის, ყველა ასაკისთვის.",
    en: "Free and open to everyone — locals and internally displaced people, all ages.",
    de: "Kostenlos und offen für alle — Einheimische und Binnenvertriebene, jedes Alter.",
  };

  type GroupSeed = { key: string; label: T; fee: number | null; minutes: number; minGrade?: number; maxGrade?: number; test: boolean };
  type CourseSeed = {
    key: string; slug: string; type: "PAID" | "FREE"; audiences: string[]; title: T; summary: T; outcomes?: T;
    months: number | null; perMonth: number | null; perWeek: number | null; test: boolean; groups: GroupSeed[]; sort: number;
    /** Indicative monthly fee range (GEL) shown until a group with a fee is published. From SPEC §6. */
    ref?: [number, number];
  };
  const abit: T = { ka: "აბიტურიენტები", en: "University applicants (abiturients)", de: "Abiturient/innen (Uni-Bewerber)" };

  const courses: CourseSeed[] = [
    {
      key: "english", slug: "inglisuri-ena", ref: [95, 125], type: "PAID", audiences: SCHOOL, sort: 10, test: true, months: 4, perMonth: 8, perWeek: 2,
      title: { ka: "ინგლისური ენა", en: "English language", de: "Englisch" },
      summary: {
        ka: "ინგლისური ენის კურსი სკოლის მოსწავლეებისთვის — აბიტურიენტებისა და IX–XI კლასელებისთვის.",
        en: "English for school pupils — university applicants and grades 9–11.",
        de: "Englisch für Schülerinnen und Schüler — Abiturient/innen und Klassen 9–11.",
      },
      outcomes: {
        ka: "წაიკითხავ და გაიგებ საგამოცდო ტიპის ტექსტს\nდაწერ მოკლე წერილს ან ესეს\nისაუბრებ ყოველდღიურ თემებზე",
        en: "Read and understand an exam-style text\nWrite a short letter or essay\nTalk about everyday topics",
        de: "Einen prüfungsnahen Text lesen und verstehen\nEinen kurzen Brief oder Aufsatz schreiben\nÜber Alltagsthemen sprechen",
      },
      groups: [
        { key: "english-abit", label: abit, fee: 125, minutes: 80, test: true, minGrade: 11, maxGrade: 12 },
        { key: "english-9-11", label: { ka: "IX–XI კლასი", en: "Grades 9–11", de: "Klassen 9–11" }, fee: 95, minutes: 60, test: true, minGrade: 9, maxGrade: 11 },
      ],
    },
    {
      key: "math", slug: "matematika", ref: [105, 105], type: "PAID", audiences: SCHOOL, sort: 20, test: true, months: 4, perMonth: 8, perWeek: 2,
      title: { ka: "მათემატიკა", en: "Mathematics", de: "Mathematik" },
      summary: { ka: "მათემატიკის კურსი აბიტურიენტებისთვის.", en: "Mathematics for university applicants.", de: "Mathematik für Abiturient/innen." },
      groups: [{ key: "math-abit", label: abit, fee: 105, minutes: 90, test: true, minGrade: 11, maxGrade: 12 }],
    },
    {
      key: "georgian", slug: "qartuli-ena", ref: [65, 125], type: "PAID", audiences: SCHOOL, sort: 30, test: true, months: 4, perMonth: 8, perWeek: 2,
      title: { ka: "ქართული ენა", en: "Georgian language", de: "Georgisch" },
      summary: {
        ka: "ქართული ენის კურსი აბიტურიენტებისა და V–XI კლასის მოსწავლეებისთვის.",
        en: "Georgian for university applicants and pupils in grades 5–11.",
        de: "Georgisch für Abiturient/innen und Schüler/innen der Klassen 5–11.",
      },
      groups: [
        { key: "georgian-abit", label: abit, fee: 125, minutes: 90, test: true, minGrade: 11, maxGrade: 12 },
        { key: "georgian-5-11", label: { ka: "V–XI კლასი", en: "Grades 5–11", de: "Klassen 5–11" }, fee: 65, minutes: 60, test: true, minGrade: 5, maxGrade: 11 },
      ],
    },
    {
      key: "knitting", slug: "qsova", type: "FREE", audiences: ALL, sort: 40, test: false, months: 3, perMonth: 8, perWeek: 2,
      title: { ka: "ქსოვა", en: "Knitting", de: "Stricken" },
      summary: { ka: "ქსოვის საფუძვლები — ჩხირებით ქსოვა ნულიდან.", en: "Knitting basics — learn to knit with needles from scratch.", de: "Strick-Grundlagen — mit Nadeln stricken von Anfang an." },
      outcomes: {
        ka: "ააწყობ თვლებს და შეკრავ მარტივ ქსოვილს\nმოქსოვ შარფს ან ხელთათმანს",
        en: "Cast on and knit a simple fabric\nKnit a scarf or mittens",
        de: "Maschen anschlagen und ein einfaches Strickstück stricken\nEinen Schal oder Fäustlinge stricken",
      },
      groups: [{ key: "knitting-1", label: { ka: "ძირითადი ჯგუფი", en: "Main group", de: "Hauptgruppe" }, fee: null, minutes: 60, test: false }],
    },
    {
      key: "cross-stitch", slug: "jvaredini-qargva", type: "FREE", audiences: ALL, sort: 50, test: false, months: 3, perMonth: 8, perWeek: 2,
      title: { ka: "ჯვარედინი ქარგვა", en: "Cross-stitch", de: "Kreuzstich" },
      summary: { ka: "ჯვარედინი ქარგვის ტექნიკა და ნიმუშის წაკითხვა.", en: "Cross-stitch technique and reading a pattern.", de: "Kreuzstich-Technik und Musterlesen." },
      groups: [{ key: "cross-stitch-1", label: { ka: "ძირითადი ჯგუფი", en: "Main group", de: "Hauptgruppe" }, fee: null, minutes: 60, test: false }],
    },
    {
      key: "ai", slug: "khelovnuri-inteleqti", type: "FREE", audiences: ALL, sort: 60, test: false, months: 3, perMonth: 8, perWeek: 2,
      title: { ka: "ხელოვნური ინტელექტის (AI) კურსი", en: "Artificial intelligence (AI) course", de: "Kurs Künstliche Intelligenz (KI)" },
      summary: {
        ka: "როგორ გამოვიყენოთ AI ხელსაწყოები ყოველდღიურ ცხოვრებასა და საქმეში — კომპიუტერთან მუშაობის წინასწარი ცოდნა არ არის საჭირო.",
        en: "How to use AI tools in everyday life and work — no prior computer skills assumed.",
        de: "KI-Werkzeuge im Alltag und Beruf nutzen — keine Computerkenntnisse vorausgesetzt.",
      },
      groups: [{ key: "ai-1", label: { ka: "ძირითადი ჯგუფი", en: "Main group", de: "Hauptgruppe" }, fee: null, minutes: 90, test: false }],
    },
  ];
  const tba: [string, string, T][] = [
    ["office", "kompiuteruli-programebi", { ka: "კომპიუტერული საოფისე პროგრამები", en: "Computer office programs", de: "Büroprogramme am Computer" }],
    ["project-writing", "proeqtebis-tsera", { ka: "პროექტების წერა", en: "Project writing", de: "Projektanträge schreiben" }],
    ["photo-video", "foto-da-videografia", { ka: "ფოტო და ვიდეოგრაფია", en: "Photo & videography", de: "Foto & Video" }],
    ["social-media", "sotsialuri-mediis-martva", { ka: "სოციალური მედიის მართვა", en: "Social media management", de: "Social-Media-Management" }],
    ["accounting", "bughalteria", { ka: "ბუღალტერია", en: "Accounting", de: "Buchhaltung" }],
  ];
  tba.forEach(([key, slug, title], i) =>
    courses.push({
      key, slug, type: "FREE", audiences: ALL, sort: 100 + i * 10, test: false, months: null, perMonth: null, perWeek: null, title,
      summary: { ka: "ცხრილი დაზუსტდება.", en: "Schedule to be announced.", de: "Stundenplan wird bekannt gegeben." }, groups: [],
    }),
  );

  for (const c of courses) {
    const course = await db.course.upsert({
      where: { seedKey: c.key },
      update: {},
      create: {
        seedKey: c.key, slug: c.slug, type: c.type, audiences: c.audiences, title: c.title, summary: c.summary, outcomes: c.outcomes,
        notes: c.type === "PAID" ? paidNote : freeNote, durationMonths: c.months, meetingsPerMonth: c.perMonth, sessionsPerWeek: c.perWeek,
        requiresPlacementTest: c.test, sortOrder: c.sort, published: true, refFeeMin: c.ref?.[0], refFeeMax: c.ref?.[1], needsReview: true, outcomesReviewed: false,
        teachingLanguage: { ka: "ქართული", en: "Georgian", de: "Georgisch" },
      },
    });
    for (const [i, g] of c.groups.entries()) {
      await db.courseGroup.upsert({
        where: { seedKey: g.key },
        update: {},
        create: {
          seedKey: g.key, courseId: course.id, label: g.label, feeMonthly: g.fee, sessionLengthMin: g.minutes,
          minGrade: g.minGrade, maxGrade: g.maxGrade, requiresPlacementTest: g.test, intakeState: "DRAFT", sortOrder: i,
          audienceNote: c.type === "PAID" ? { ka: "სკოლის მოსწავლეები (V–XII კლასი)", en: "School pupils (grades 5–12)", de: "Schüler/innen (Klassen 5–12)" } : undefined,
        },
      });
    }
  }

  // ── Settlements (to be verified by staff) ─────────────────────────────
  const villages: [string, string, string][] = [
    ["keda", "დაბა ქედა", "Keda (town)"], ["agara", "აგარა", "Agara"], ["zvare", "ზვარე", "Zvare"], ["dandalo", "დანდალო", "Dandalo"],
    ["makhuntseti", "მახუნცეთი", "Makhuntseti"], ["merisi", "მერისი", "Merisi"], ["tskhmorisi", "ცხმორისი", "Tskhmorisi"], ["vaio", "ვაიო", "Vaio"],
  ];
  for (const [i, [key, ka, en]] of villages.entries()) {
    await db.settlement.upsert({ where: { seedKey: key }, update: {}, create: { seedKey: key, name: { ka, en, de: en }, sortOrder: i, verified: false } });
  }

  // ── Projects ───────────────────────────────────────────────────────────
  const projects = [
    { key: "mercy-corps", partner: "Mercy Corps", years: "2026", ben: 141,
      title: { ka: "ახალგაზრდული მეწარმეობა სოფლის განვითარებისთვის", en: "Youth Entrepreneurship for Rural Development", de: "Jugendunternehmertum für ländliche Entwicklung" } },
    { key: "green-education", partner: null, years: "2025–2026", ben: 143, title: { ka: "მწვანე განათლება", en: "Green Education", de: "Grüne Bildung" } },
    { key: "voice-of-democracy", partner: null, years: "2024–2025", ben: 751, title: { ka: "დემოკრატიის ხმა", en: "Voice of Democracy", de: "Stimme der Demokratie" } },
    { key: "her-voice", partner: null, years: "2024", ben: 587, title: { ka: "მისი ხმა", en: "Her Voice", de: "Ihre Stimme" },
      desc: {
        ka: "პროექტის ფარგლებში შეიქმნა ქედის სათემო რადიო — პოდკასტები ქედელ ქალებსა და გენდერულ თანასწორობაზე.",
        en: "Created Keda Community Radio with podcasts about the women of Keda and gender equality.",
        de: "Gründung des Gemeinschaftsradios Keda mit Podcasts über die Frauen von Keda und Geschlechtergerechtigkeit.",
      } },
  ];
  for (const [i, p] of projects.entries()) {
    await db.project.upsert({
      where: { seedKey: p.key }, update: {},
      create: { seedKey: p.key, title: p.title, partner: p.partner, years: p.years, beneficiaries: p.ben, description: (p as { desc?: T }).desc, sortOrder: i },
    });
  }

  // ── Activities ─────────────────────────────────────────────────────────
  const youth: T[] = [
    { ka: "სპორტული ღონისძიებები (ჭადრაკის ტურნირი, ფრენბურთი)", en: "Sports events (chess tournament, volleyball)", de: "Sportveranstaltungen (Schachturnier, Volleyball)" },
    { ka: "ახალგაზრდების წარმატების ისტორიები", en: "Success stories of young people", de: "Erfolgsgeschichten junger Menschen" },
    { ka: "ფილმის ჩვენება და განხილვა", en: "Film screening & discussion", de: "Filmvorführung & Diskussion" },
    { ka: "ეკო-აქციები და გარემოსდაცვითი ღონისძიებები", en: "Eco-actions and environmental events", de: "Öko-Aktionen und Umweltveranstaltungen" },
    { ka: "სამაგიდო თამაშები", en: "Board games", de: "Brettspiele" },
    { ka: "ხელოვნური ინტელექტის დადებითი და უარყოფითი მხარეები", en: "Pros and cons of AI", de: "Vor- und Nachteile von KI" },
    { ka: "გაცვლითი პროგრამები", en: "Exchange programs", de: "Austauschprogramme" },
    { ka: "ბულინგი და მისი პრევენცია", en: "Bullying and its prevention", de: "Mobbing und Prävention" },
    { ka: "პირველადი დახმარების საფუძვლები", en: "First-aid basics", de: "Grundlagen der Ersten Hilfe" },
  ];
  const socio: T[] = [
    { ka: "წიგნების პრეზენტაციები", en: "Book presentations", de: "Buchpräsentationen" },
    { ka: "ლიტერატურული საუბრები", en: "Literature talks", de: "Literaturgespräche" },
    { ka: "ბიზნეს-პროექტების წერა", en: "Business project writing", de: "Businesspläne schreiben" },
    { ka: "ფესტივალები („გენდერი“, „შემოდგომა ქედაში“)", en: "Festivals (“Gender”, “Autumn in Keda”)", de: "Festivals („Gender“, „Herbst in Keda“)" },
    { ka: "წარმატებული ქალების ისტორიები", en: "Stories of successful women", de: "Geschichten erfolgreicher Frauen" },
    { ka: "ანიმაციის შექმნა", en: "Animation creation", de: "Animationen gestalten" },
    { ka: "„შეხვედრა ერთ ფინჯან ჩაიზე“ პოეტებთან და მწერლებთან", en: "“Meeting over a cup of tea” with poets and writers", de: "„Treffen bei einer Tasse Tee“ mit Dichter/innen und Schriftsteller/innen" },
    { ka: "მიკროსესხების კონსულტაციები", en: "Micro-loan consultations", de: "Mikrokredit-Beratung" },
    { ka: "დროშებისა და ლოგოების ისტორია", en: "History of flags and logos", de: "Geschichte von Flaggen und Logos" },
  ];
  for (const [i, a] of youth.entries())
    await db.activity.upsert({ where: { seedKey: `youth-${i}` }, update: {}, create: { seedKey: `youth-${i}`, category: "YOUTH", title: a, sortOrder: i } });
  for (const [i, a] of socio.entries())
    await db.activity.upsert({ where: { seedKey: `socio-${i}` }, update: {}, create: { seedKey: `socio-${i}`, category: "SOCIO_CULTURAL", title: a, sortOrder: i } });

  // ── Partners (logos added by staff) ───────────────────────────────────
  const partners: [string, T, string | null][] = [
    ["dvv", { ka: "DVV International", en: "DVV International", de: "DVV International" }, "https://www.dvv-international.ge"],
    ["gaen", { ka: "საქართველოს ზრდასრულთა განათლების ქსელი (GAEN)", en: "Georgian Adult Education Network (GAEN)", de: "Georgisches Netzwerk für Erwachsenenbildung (GAEN)" }, null],
    ["keda-municipality", { ka: "ქედის მუნიციპალიტეტის მერია", en: "Keda Municipality City Hall", de: "Stadtverwaltung der Gemeinde Keda" }, null],
    ["mercy-corps", { ka: "Mercy Corps", en: "Mercy Corps", de: "Mercy Corps" }, null],
  ];
  for (const [i, [key, name, url]] of partners.entries())
    await db.partner.upsert({ where: { seedKey: key }, update: {}, create: { seedKey: key, name, url, sortOrder: i } });

  // ── Year statistics ────────────────────────────────────────────────────
  const stats: [number, number, number, T | null][] = [
    [2016, 415, 1105, null], [2017, 407, 1468, null], [2018, 472, 891, null], [2019, 185, 517, null], [2020, 117, 181, null],
    [2021, 376, 805, null], [2022, 148, 597, { ka: "8 თვის მონაცემი", en: "8 months of data", de: "Daten für 8 Monate" }],
    [2023, 209, 893, null], [2024, 168, 935, null], [2025, 154, 768, null],
    [2026, 68, 191, { ka: "7 თვის მონაცემი", en: "7 months of data", de: "Daten für 7 Monate" }],
  ];
  for (const [year, trained, participants, note] of stats)
    await db.yearStat.upsert({ where: { year }, update: {}, create: { year, trained, participants, note: note ?? undefined } });

  // ── Historical certificates (strategic plan; admin-editable) ───────────
  const muni: T = { ka: "ქედის მუნიციპალიტეტი", en: "Keda Municipality", de: "Gemeinde Keda" };
  const certs: [string, string, T, number, T | null][] = [
    ["2021-office", "2021", { ka: "საოფისე პროგრამები", en: "Office programs", de: "Büroprogramme" }, 12, null],
    ["2021-finance", "2021", { ka: "ფინანსური განათლება", en: "Financial education", de: "Finanzbildung" }, 12, null],
    ["2021-legal", "2021", { ka: "იურიდიული კონსულტაცია", en: "Legal advice", de: "Rechtsberatung" }, 12, null],
    ["2022-legal", "2022", { ka: "იურიდიული კონსულტაცია", en: "Legal advice", de: "Rechtsberatung" }, 10, null],
    ["2023-cross-stitch", "2023", { ka: "ჯვარედინი ქარგვა", en: "Cross-stitch", de: "Kreuzstich" }, 6, null],
    ["2023-sewing", "2023", { ka: "კერვა", en: "Sewing", de: "Nähen" }, 1, null],
    ["2024-knitting", "2024", { ka: "ქსოვა", en: "Knitting", de: "Stricken" }, 6, null],
    ["2024-cross-stitch", "2024", { ka: "ჯვარედინი ქარგვა", en: "Cross-stitch", de: "Kreuzstich" }, 5, null],
    ["muni-accounting", "2023–2025", { ka: "ბუღალტერია", en: "Accounting", de: "Buchhaltung" }, 10, muni],
    ["muni-knitting", "2023–2025", { ka: "ქსოვა", en: "Knitting", de: "Stricken" }, 5, muni],
    ["muni-upcycling", "2023–2025", { ka: "ნივთების ხელახალი გამოყენება (აფსაიკლინგი)", en: "Upcycling", de: "Upcycling" }, 5, muni],
    ["muni-yarn-toys", "2023–2025", { ka: "სათამაშოების დამზადება ძაფისგან", en: "Toy-making from yarn", de: "Spielzeug aus Garn" }, 5, muni],
    ["muni-social-media", "2023–2025", { ka: "სოციალური მედიის მართვა", en: "Social media management", de: "Social-Media-Management" }, 5, muni],
  ];
  for (const [i, [key, period, course, count, fundedBy]] of certs.entries())
    await db.historicalCertificate.upsert({
      where: { seedKey: key },
      update: {},
      create: { seedKey: key, period, course, count, fundedBy: fundedBy ?? undefined, sortOrder: i },
    });

  // ── Mado knowledge base (admin-editable) ──────────────────────────────
  const faq: [string, T, T][] = [
    ["what-to-bring", { ka: "რა უნდა მოვიტანო რეგისტრაციის შემდეგ?", en: "What should I bring after registering?", de: "Was muss ich nach der Anmeldung mitbringen?" },
      { ka: "ცენტრში მოიტანეთ პირადობის მოწმობა ან დაბადების მოწმობა და შეავსეთ განაცხადის ფორმა ადგილზე. არასრულწლოვნის შემთხვევაში ფორმას ავსებს მშობელი.",
        en: "Bring an ID card or birth certificate to the center and fill in the application form on site. For minors, a parent fills it in.",
        de: "Bring einen Personalausweis oder eine Geburtsurkunde ins Zentrum und fülle das Formular vor Ort aus. Bei Minderjährigen füllt es ein Elternteil aus." }],
    ["placement-test", { ka: "როგორ ხდება ჩარიცხვა ფასიან კურსებზე?", en: "How does admission to paid courses work?", de: "Wie funktioniert die Aufnahme in kostenpflichtige Kurse?" },
      { ka: "ფასიან კურსებზე ჩარიცხვა ხდება შესარჩევი ტესტით. ცენტრი დაგიკავშირდებათ ტესტის თარიღის შესახებ.",
        en: "Admission to paid courses is by placement test. The center will contact you with the test date.",
        de: "Die Aufnahme erfolgt über einen Einstufungstest. Das Zentrum teilt dir den Termin mit." }],
    ["who-free", { ka: "ვისთვის არის უფასო კურსები?", en: "Who are the free courses for?", de: "Für wen sind die kostenlosen Kurse?" },
      { ka: "უფასო კურსები ღიაა ყველასთვის — ადგილობრივი მოსახლეობისა და დევნილებისთვის, ყველა ასაკისთვის.",
        en: "Free courses are open to everyone — locals and internally displaced people, of all ages.",
        de: "Die kostenlosen Kurse sind offen für alle — Einheimische und Binnenvertriebene jeden Alters." }],
  ];
  for (const [i, [key, q, a]] of faq.entries())
    await db.madoKnowledge.upsert({ where: { seedKey: key }, update: {}, create: { seedKey: key, question: q, answer: a, sortOrder: i } });

  // ── First admin from env ──────────────────────────────────────────────
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const exists = await db.user.findUnique({ where: { email } });
    if (!exists) {
      await db.user.create({ data: { email, name: "ადმინისტრატორი", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) } });
      console.log("✓ admin user created");
    }
  } else {
    console.warn("! ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin user created");
  }
  console.log("✓ seed complete");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
