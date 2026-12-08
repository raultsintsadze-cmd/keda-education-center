# Keda Community Education Center — Website + Course Registration + Admin Panel

Act as a senior full-stack engineer, Georgian-first editorial and interaction designer, and adult/community education specialist. You own delivery of the production website of **Keda Community Education Center** (ქედის სათემო განათლების ცენტრი), a non-profit adult/community education center in Keda Municipality, Adjara, Georgia. Founded with support from DVV International Georgia; member of GAEN (Georgian Adult Education Network); partners with Keda Municipality City Hall.

Launch scope: a polished, mobile-first, trilingual (Georgian / English / German) site where people browse courses, register for one or more courses, receive an immediate reference and an email confirmation when an address is supplied, and where staff manage everything from a full admin panel. Deploy to Vercel on the custom domain.

Work in this order and do not stop to ask unless blocked by a missing secret: **audit → plan → design a working public flow → implement data, registration and staff workflows → seed → test → deploy**. Keep a running checklist in `PROGRESS.md`.

---

## 0. Before writing code

1. If this folder already contains a project (an earlier Next.js/TypeScript/Postgres build for this center may exist, possibly with an AI assistant called "მადო"/Mado), audit it first: list what works, what to keep, what to replace. Reuse what is solid; do not rewrite for its own sake. If the folder is empty, scaffold fresh.
2. Write a short plan in `PROGRESS.md` (phases + checklist), then execute it.
3. Use git, commit after each working milestone with clear messages. Author: `Raul Tsintsadze <raultsintsadze@gmail.com>`.

## 1. Stack (use exactly this unless the existing project already uses an equivalent)

- **Next.js (latest stable, App Router) + TypeScript (strict)**
- **Tailwind CSS** + shadcn/ui components (accessible, consistent)
- **next-intl** for i18n — locales `ka` (default), `en`, `de`; URL prefix routing `/ka`, `/en`, `/de`; `/` redirects by Accept-Language, falling back to `ka`. Language switcher in header keeps the current page.
- **PostgreSQL** via **Neon** (Vercel Marketplace integration) + **Prisma** ORM, with migrations
- **Auth.js (NextAuth v5)** credentials provider for admin login (bcrypt hashed passwords), JWT sessions, middleware protecting `/admin/**`
- **Email**: Nodemailer over SMTP, provider-agnostic via env vars. Launch default = Gmail SMTP with an App Password on the center's Gmail; must be swappable to Resend/other SMTP by env only. Use **React Email** for templates.
- **Vercel Blob** for images uploaded from the admin panel (course covers, news, gallery)
- **Zod** for all validation (shared between client and server), **React Hook Form** on forms
- Server Actions / Route Handlers for mutations; never expose DB to the client
- Deploy on **Vercel**

## 2. Organization facts (use these; do not invent other contact data)

- Name (ka): ქედის სათემო განათლების ცენტრი — legal form: non-commercial legal entity (ა(ა)იპ)
- EN: Keda Community Education Center · DE: Gemeinschaftliches Bildungszentrum Keda
- Address: Agara village, Keda Municipality, on the Batumi–Akhaltsikhe highway (Adjara, Georgia)
- Phone: +995 599 27 95 62 · Email: aec.keda@gmail.com · ID code: 446759026
- Put all of these in a DB-backed **Settings** table editable from admin (contacts, social links, map coordinates, opening hours), seeded with the values above.

**Mission:** support non-formal education by delivering services tailored to learners' needs and grounded in local experience.
**Vision:** a highly trusted, locally recognized organization offering a wide range of non-formal education services.
**Values:** objectivity, transparency, impartiality, cooperation, development & innovation.

Partners/programs to show (logos as placeholders until provided): DVV International, GAEN, Keda Municipality City Hall, Mercy Corps ("Youth Entrepreneurship for Rural Development" — 2026, 141 beneficiaries), Green Education (2025–2026, 143), Voice of Democracy (2024–2025, 751), Her Voice (2024, 587 — created Keda Community Radio with podcasts about women of Keda and gender equality).

Statistics (show as animated counters + a simple yearly bar chart on the "Achievements" page):
- Trained in courses per year: 2016 415 · 2017 407 · 2018 472 · 2019 185 · 2020 117 · 2021 376 · 2022 148 (8 months) · 2023 209 · 2024 168 · 2025 154 · 2026 68 (7 months) → **total 2,719**
- Participants in socio-cultural & youth activities: 2016 1105 · 2017 1468 · 2018 891 · 2019 517 · 2020 181 · 2021 805 · 2022 597 (8 mo) · 2023 893 · 2024 935 · 2025 768 · 2026 191 (7 mo) → **total 8,351**
- Store these in a `YearStat` table editable in admin (not hard-coded), with an optional note per row (e.g. "8 months of data").

## 3. Public site — pages (all in 3 languages)

1. **Home** — hero with clear CTA "კურსზე რეგისტრაცია" / "Register for a course"; open courses (cards); key numbers; upcoming activities/news; partners strip; contact block.
2. **Courses** (`/courses`) — filter chips: All / Paid / Free; and by audience (school pupils, youth 18–35, adults 36+, everyone). Card shows title, short description, free/price badge, duration, schedule summary, seats left, "Registration open/closed". Multi-select: an "Add to my registration" toggle on each card + sticky bottom bar on mobile ("2 courses selected → Continue").
3. **Course detail** (`/courses/[slug]`) — full description, who it's for, price per month (GEL) or "Free", duration, meetings per month, sessions per week, session length, schedule, instructor, start date, seats, notes (e.g. "Paid courses: admission by placement test"). CTA to register.
4. **Register** (`/register`) — see §4.
5. **About** — history, mission, vision, values, team (admin-managed), partners.
6. **Programs & Activities** — youth & socio-cultural activities and completed projects (admin-managed list; seed from §6).
7. **Achievements** — statistics from §2, certificates issued.
8. **News & Events** — admin-managed posts with cover image, date, optional event date/location.
9. **Transparency / Documents** — downloadable documents (strategic plan 2025–2029, annual reports) uploaded via admin.
10. **Contact** — address, phone (tap-to-call), email, WhatsApp link, embedded map (OpenStreetMap/Leaflet or Google Maps embed), simple contact form (stores to DB + emails the center; honeypot + rate limit).
11. **Privacy Policy** — personal-data processing notice (see §8). Footer links to it everywhere.
12. 404 and error pages in all languages.

### Two community entry points
„რა გინდა ისწავლო შენს სოფელში?“ asks for topic, village and preferred time, with optional callback details. „ქედაში ერთმანეთს ვასწავლით“ lets residents propose a workshop, audience and a contact method. Store both as typed items in the staff inbox. Let staff filter by village/topic, add a note and mark reviewed. Keep submissions private and show a receipt. Apply validation, anti-spam and localized feedback to both forms.

### Learning design and course groups
For each course, store editable learning outcomes, prerequisites, learner level and materials in three languages. Describe outcomes as practical tasks; staff must review examples before publication. Do not assume prior computer skills. Distinguish a Course (evergreen learning content) from a Group (course offering for a term). Each group owns its eligible audience/grades, fee, session length, delivery format, instructor, venue or online meeting instructions, timetable in Asia/Tbilisi, capacity, start date, placement-test requirement and intake state. Keep private online meeting links out of public content. An applicant selects groups. Admin manages groups under the course and can duplicate an offering for a new term without copying learners. Migrate existing records without losing enrollment history.

## 4. Registration flow (core feature)

**Step 1 – Choose courses:** one or more eligible groups of the selected courses (from the Courses page selection or chosen inside the form). Show which are paid (test required) vs free.

**Step 2 – Personal data form:**
- First name, last name (required)
- Phone required, normalized to +995 for Georgian numbers; email optional. Provide phone-assisted registration and on-screen confirmation for learners without email.
- Ask for an age band (<18, 18–35, 36+) and school grade where eligibility depends on it. For minors collect guardian name, phone and guardian consent. Explain the in-person approval step. Store the consent wording version. Never infer age from school grade.
- Village/settlement plus “Other” where relevant. Maintain the settlement list in admin; use verified names. Ask date of birth, personal ID, exact address, school name or other detailed fields only at the stage where the center has confirmed a program-specific need, normally during on-site verification. Distinguish an ID document checked flag from retaining its number. Donor demographics (gender, IDP status) optional, with an explicit skip choice. Do not require the same information twice.
- How did you hear about us? (optional)
- Comment (optional)
- Consent checkbox (required): agree to processing of personal data per the Privacy Policy (link)

**Step 3 – Review & submit** → success screen with a reference number (e.g. `KCE-2026-00042`) and next steps:
- Bring an ID card or birth certificate to the center to fill in the on-site application form (minors: a parent fills it in)
- Paid courses: admission is based on a placement test — the center will contact you with the date
- Contact info

**Emails (in the language the user registered in):**
- To applicant when email supplied: confirmation with reference number, selected courses with schedule, next steps above, contact details. **Never include the personal ID number in any email.**
- To the center (admin notification address from Settings): new registration summary + link to it in admin.
- Admin can resend the confirmation, and status changes optionally notify the applicant (checkbox "notify by email" when changing status) using templates for: test scheduled (with date/time), accepted, waitlisted, rejected.

**Rules:**
- One registration record per applicant per group (a multi-course submission creates one `Application` with several `Enrollment` rows).
- Enforce one active enrollment per verified learner and group with a database constraint. Before identity verification, flag likely matches for staff using name and contact. A shared household phone is insufficient to reject siblings. Make submission retries idempotent. Never disclose another learner’s record.
- Count ACCEPTED and ENROLLED toward capacity. NEW and TEST_SCHEDULED do not reserve a seat. Use an atomic capacity check on status changes; simultaneous acceptances cannot oversubscribe. When full, permit an explicitly labelled WAITLIST request and staff promotion when a seat opens. A receipt confirms an application only. Save the application before queuing email; retries must not duplicate enrollments or notifications.
- Server-side validation with Zod, rate limiting per IP, honeypot field, and Cloudflare Turnstile (or hCaptcha) if a key is provided via env (skip gracefully if not).

## 5. Admin panel (`/admin`, Georgian UI; responsive and usable on a phone)

- **Auth:** login page, roles `ADMIN` (everything incl. users & settings) and `STAFF` (courses, registrations, content). Seed first admin from env `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Password change page. Lockout after repeated failed logins.
- **Dashboard:** counts of new registrations (today / 7 days / total), per-course fill rate (enrolled/capacity), status breakdown, latest 10 registrations.
- **Courses:** CRUD with a tab per language (ka required; en/de with a "missing translation" warning). Fields: slug, type (PAID/FREE), audience tags, price per month (GEL, null if free), price variants (e.g. different price for abiturients vs grades 9–11 — implement as distinct selectable group offerings with translated labels), duration in months, meetings per month, sessions per week, session length, schedule text, instructor, start date, capacity, registration open toggle, requires placement test toggle, cover image (Blob upload), sort order, published toggle. Duplicate-course action for new semesters.
- **Registrations:** table with search (name, phone, personal ID, reference), filters (course, status, date range, age group, paid/free), sort, pagination. Detail view with all data, per-course status, internal notes timeline, audit history (who changed what, when).
  - Status per enrollment: `NEW → CONTACTED → TEST_SCHEDULED → ACCEPTED → ENROLLED → COMPLETED`, plus `WAITLIST`, `REJECTED`, `CANCELLED`.
  - Fields for on-site steps: "on-site application form signed" checkbox, "ID document checked" checkbox, "questionnaire completed" checkbox, test score / test date.
  - **Create registration manually** (walk-in / phone): same form as public, but admin can skip email and consent is recorded as "collected on paper".
  - Bulk actions: change status, export.
  - **Export** to CSV and Excel (.xlsx) — full list and per course; plus an **anonymized report** export (counts by course, age group, gender, IDP status, year) for donors (DVV/GAEN/municipality).
  - Mark `COMPLETED` + "certificate issued" with certificate number and date (this builds the learner/certificate registry the center currently lacks).
- **Content:** News/Events, Activities & Programs, Team members, Partners (logo + link), Documents (file upload), Year statistics, Home hero text — all with ka/en/de fields.
- **Contact messages** inbox.
- **Settings:** contacts, social links, notification email(s), map coordinates.
- **Users** (ADMIN only): add/disable staff, reset password.

For fields described above as course settings but owned by a group, edit them in the group editor. Calculate availability per group and aggregate only for reports. Preserve completed cohorts in historical reports. Keep personal data out of anonymized exports; suppress small cells according to the center’s approved reporting threshold.

## 6. Seed data (ka source text from the center's strategic plan; you write EN and DE translations, mark them `needsReview=true`)

Paid courses (target: school pupils grades 5–12; admission by placement test; 1st semester = 4 months, 8 meetings/month, 2×/week):
- **English language** — abiturients: 125 GEL/month, 1 h 20 min per session; grades 9–11: 95 GEL/month, 1 h per session
- **Mathematics** — abiturients: 105 GEL/month, 1 h 30 min per session
- **Georgian language** — abiturients: 125 GEL/month, 1 h 30 min; grades 5–11: 65 GEL/month, 1 h

Free courses (open to everyone — locals and IDPs, all ages):
- Knitting — 3 months, 8 meetings/month, 2×/week, 1 h
- Cross-stitch embroidery — 3 months, 8/month, 2×/week, 1 h
- Artificial Intelligence (AI) course — 3 months, 8/month, 2×/week, 1 h 30 min
- Computer office programs · Project writing · Photo & videography · Social media management · Accounting — create as published but with `registrationOpen=false` and schedule "TBA" until the admin fills them in.

Youth activities: sports events (chess tournament, volleyball), success stories of young people, film screening & discussion, eco-actions/environmental events, board games, pros and cons of AI, exchange programs, bullying and its prevention, first-aid basics.
Socio-cultural activities: book presentations, literature talks, business project writing, festivals ("Gender", "Autumn in Keda"), stories of successful women, animation creation, "Meeting over a cup of tea" with poets and writers, micro-loan consultations, history of flags and logos.

Leave unknown dates, instructors, capacities, coordinates, document files and accessibility information unset. Publish a course description separately from opening intake. Open a group only after its essential enrollment details have been verified. Re-running seeds must preserve staff edits.

Also seed: the 4 projects and the year statistics from §2, the mission/vision/values text, and settings.

## 7. Art direction and screen composition

Design a contemporary Georgian community learning publication. Aim for a recognisable home page even with the logo covered. The visual anchor is a documentary image showing hands learning a skill, with an editorial headline beside it. Use an ivory canvas (#FAF8F2), ink (#172622), forest green (#155849), and ochre (#E8B968) sparingly for emphasis with dark text. Verify rendered contrast in every interactive state. Build a small reusable token system for spacing, type, colour, focus and radii. Use a restrained line motif inspired by a notebook margin or weaving in one place. Avoid generic dashboard cards on the home page, glass effects, looping hero video, fabricated testimonials and decorative labels.

- **Home, desktop.** On a 12-column grid pair a five-column text block with a seven-column photograph. Suggested editable Georgian headline: „რა გინდა ისწავლო ქედაში?“ Supporting line: „იპოვე პრაქტიკული კურსი, შეუერთდი შეხვედრას ან შემოგვთავაზე თემა შენი სოფლისთვის.“ Primary action „იპოვე კურსი“ opens the catalogue. Follow with three open learning opportunities, the next scheduled gathering if one exists, a village suggestion block, then verified impact figures with their reporting years. Keep organizational history one level deeper.
- **Home, phone.** Put the headline, action and compact image in that order. The first screen must communicate what the center offers and how to find a course. Keep the menu simple. Display the full center name legibly without forcing the language switch onto the logo.
- **Course catalogue.** Show title and real-world outcome first, then audience, next available group, price and registration state. Include text labels for all states, removable filters and a clear empty-state action. Show a group picker when multiple variants exist. Keep choices when navigating back.
- **Course detail.** Put outcomes, audience and prerequisites next to an enrollment summary on desktop. On phones put group choice and fee near the title. Show duration, timetable, teaching language if known, materials to bring, meeting location, accessibility details when verified, and the next action. Use „განაცხადის გაგზავნა“ for applications, „მოლოდინის სიაში ჩაწერა“ for a full group. Show a tap-to-call „დამეხმარეთ რეგისტრაციაში“ alongside.
- **Forms and admin.** Use a calm single-column form with visible labels and a textual step indicator. The mobile action bar must never hide errors, keyboard focus or the final control. Use a denser visual rhythm in admin: clear row labels, mobile list views, deliberate confirmation for bulk changes and persistent filters after editing.
- **Imagery and typography.** Use consent-cleared center photos if available. Otherwise use locally bundled, original subject illustrations (thread, keyboard keys, notebook) with intentional crops and dimensions. Never present invented scenes as documentary photos. Use Georgian sentence case, comfortable 1.5–1.65 body line height and responsive headlines; test long Georgian course names and German compounds. Accent motion should be brief, optional and respect reduced-motion settings. Charts need readable table alternatives.
- **Design milestone.** Before expanding to all pages, implement Home → Courses → Course detail → Register with representative data. Review rendered screenshots at 390px and 1280px, including the longest title. Fix clipping, weak hierarchy and inconsistent spacing in components first. Record the visual decisions and continue through the remaining phases. Keep sample content clearly separated from production.

## 7a. Design & UX acceptance

- **Mobile-first**; test at 360px, 390px, 768px, 1280px. Thumb-friendly: min 44px tap targets, sticky header with language switch, sticky bottom "Register" CTA on mobile course pages.
- Modern, warm, trustworthy look for a community education center in the mountains of Adjara: generous whitespace, rounded cards, one strong accent color (deep green or teal) + warm secondary (amber), excellent contrast (WCAG AA).
- Georgian typography: **Noto Sans Georgian** (or FiraGO) via `next/font`, with a Latin pairing that matches; check Georgian text never overflows buttons (Georgian words are long — allow wrapping, test all 3 languages).
- Use real photos when provided; until then tasteful placeholders (no stock photos of identifiable people).
- Fast: Lighthouse mobile ≥ 90 on Performance, Accessibility, Best Practices, SEO. `next/image`, static generation + revalidation for public pages (revalidate on admin save).
- Accessibility: semantic HTML, labels, keyboard navigation, focus states, form errors announced.
- Forms: inline validation messages in the active language, preserve input on error, loading states, no double submit.

## 8. Personal data, security, legal

On-site enrollment may collect personal IDs, and some learners are minors — treat it seriously:
- HTTPS only; secure headers (CSP, HSTS, X-Frame-Options, Referrer-Policy).
- Encrypt the personal ID number at rest (AES-256-GCM, key in env `PII_ENCRYPTION_KEY`) and store a separate keyed hash for duplicate checks/search. Mask it in lists (`•••••••1234`), reveal only in detail view for logged-in staff (log each reveal in audit).
- Store consent: timestamp, privacy policy version, language, IP. For minors store parent consent fields.
- Privacy Policy page (3 languages) drafted in plain language: who the controller is (the center, contacts above), what data, why (course admission, contacting, anonymized statistics for donors/partners), center-reviewed legal basis for each purpose, including guardian procedures, retention (e.g. delete or anonymize applicant data N years after course completion — make N a setting, proposed default 3 pending center review), rights (access, correction, deletion), contact. Add a visible note in `PROGRESS.md` that the center should have this text reviewed against the Law of Georgia on Personal Data Protection.
- Admin: CSRF-safe server actions, role checks on every mutation server-side, audit log table.
- Never log PII to console/Vercel logs.

## 9. SEO & sharing

- Per-locale metadata, `hreflang` alternates, sitemap.xml, robots.txt, Open Graph images (generated with the center name), JSON-LD `EducationalOrganization` + `Course` for each course.
- Clean slugs (Latin transliteration for Georgian titles).

## 10. Environment variables (create `.env.example`, document each)

```
DATABASE_URL=
AUTH_SECRET=
ADMIN_EMAIL=
ADMIN_PASSWORD=
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=aec.keda@gmail.com
SMTP_PASS=            # Gmail App Password
MAIL_FROM="Keda Community Education Center <aec.keda@gmail.com>"
ADMIN_NOTIFY_EMAIL=aec.keda@gmail.com
BLOB_READ_WRITE_TOKEN=
PII_ENCRYPTION_KEY=   # base64-encoded 32-byte key
PII_LOOKUP_KEY=       # independent secret for keyed lookup
TURNSTILE_SITE_KEY=   # optional
TURNSTILE_SECRET_KEY= # optional
NEXT_PUBLIC_SITE_URL=https://<DOMAIN>
```

If a secret is missing locally, keep building with a dev fallback (e.g. use a local mail sink with synthetic test data) and list what's missing in `PROGRESS.md`.

## 11. Testing before deploy

- Unit tests for Zod schemas (personal ID, phone, age/minor logic, duplicate rule).
- Playwright end-to-end: register for 2 courses as an adult; register as a minor (parent fields enforced); duplicate blocked; full course → waitlist; admin login; admin changes status and exports CSV; admin creates a manual registration; language switching on every public page.
- Run Lighthouse on mobile for Home, Courses, Register.
- Also test phone-only registration, siblings sharing a phone, one full and one open group, two staff accepting the last seat, a failed SMTP delivery and retry, staff role restrictions, age 35/36 and all three languages on narrow screens. Check both community submissions reach the staff inbox.
- Check every page in ka/en/de for untranslated keys (fail the build on missing keys in `ka`).

## 12. Deployment and handover

1. Push to a GitHub repo (`keda-education-center`).
2. Create a Vercel project, add Neon Postgres and Vercel Blob through the Vercel Marketplace, set env vars, run `prisma migrate deploy` and the seed on production.
3. Add the custom domain `<DOMAIN>` (and `www.` redirect) in Vercel; print the exact DNS records I need to set at my registrar.
4. Use a controlled smoke-test group, synthetic applicant data and authorized test inboxes on production. Confirm delivery to applicant and center where inbox access exists, mark unverified delivery explicitly (check spam; if Gmail SMTP lands in spam, note SPF/DKIM steps for switching to Resend on the domain).
5. Final report in `PROGRESS.md`: live URL, admin URL, how to add a staff user, what's done, what's in phase 2.

Report in Georgian with commands actually run, test results, preview/live links and any external setup still needed. If hosting, DNS or email credentials are unavailable, finish and verify all independent work. Do not report a production launch based on a local build.

## 13. Phase 2 (do NOT build today; list in PROGRESS.md)

- Online learner satisfaction surveys after course completion + results dashboard (strategic plan goal 3)
- Public certificate verification by certificate number
- Applicant consultation / career guidance booking
- Mado AI assistant (if it exists in the old code, keep it disabled behind a feature flag unless it already works reliably)
- SMS notifications, online payments for paid courses, photo gallery, newsletter