# Keda Community Education Center: Status Report

Prepared 2026-12-11, about 15:15 Asia/Tbilisi (UTC+4). Every fact below was checked on that date against production (https://kedacec.edu.ge), the Vercel project `keda-education-center`, the production database and the git repository. No code was changed while writing this report.

---

## 1. Deployment

| Item | Value |
|---|---|
| Production URL | https://kedacec.edu.ge (deployment URL `keda-education-center-1c5k542kh-raultsintsadze-cmds-projects.vercel.app`) |
| Deployment id | `dpl_3LQTHimpHfSVCRS5pj65RbtpnQ9h` |
| Commit | `bc3fa51a900b97f8c619fa6269f8f5fdd6b58ac8`: "Courses: heading for the course list (heading order); prod check script tweaks" |
| Created | 2026-12-11 14:42 Asia/Tbilisi |
| State | **READY** (production target, built automatically from a push to `main`) |
| Latest commit on `main` | `bc3fa51` (2026-12-11 14:42 +04:00). **Same as production.** |
| Uncommitted local changes | None before this report. `git status --short` was empty; `STATUS-REPORT.md` is the only new file. |
| Unpushed commits | None. `git log origin/main..HEAD` is empty. |
| Repository | `github.com/raultsintsadze-cmd/keda-education-center` (private). Pushes to `main` auto-deploy to production. |

Recent production deployments, all READY: `0e33ec8` (Stage 1 fixes, 14:33), `c062430` (language-switcher accessible name, 14:38), `bc3fa51` (course-list heading, 14:42).

### Domains

| Domain | Vercel status | Behaviour checked with curl |
|---|---|---|
| `kedacec.edu.ge` | verified, production domain | `https://kedacec.edu.ge` → `307 /ka` (locale redirect). Pages answer 200. |
| `www.kedacec.edu.ge` | verified, redirect to apex, **301** | `https://www.kedacec.edu.ge` → `301 Location: https://kedacec.edu.ge/` |
| `http://kedacec.edu.ge` | — | `308 Location: https://kedacec.edu.ge/` |
| `keda-education-center.vercel.app` | verified (default Vercel alias) | still reachable. Its canonical points to kedacec.edu.ge. |

- **DNS:** nameservers are `ns1/ns2.vercel-dns.com` and the zone is managed by Vercel.
- **TLS:** Let's Encrypt (issuer `YE1`) certificates for `kedacec.edu.ge` and `*.kedacec.edu.ge`, valid until 2027-03-11, with automatic renewal.
- **HSTS:** sent (`max-age=63072000; includeSubDomains; preload`).

---

## 2. Stage 1 fixes (review of the live site)

All 14 items are **done and live**. Each item was also checked in a real browser by `scripts/prod-check.mjs` (21/21 checks passed on production at about 14:50). The proofs below are `curl` output captured while writing this report. React inserts `<!-- -->` between text fragments; it is shown as-is.

### 1. Language switcher shows "ქა" with full-name labels: done & live
Files: `src/components/site/LanguageSwitcher.tsx`

The visible code is `aria-hidden`. The accessible name and the tooltip are the full language name. An earlier version used `aria-label`, which axe flagged as `label-content-name-mismatch` because "EN" is not part of "English".
```
$ curl -s https://kedacec.edu.ge/ka | grep -oE '<a [^>]*hrefLang="ka"[^>]*>.{0,160}</a>'
<a lang="ka" hrefLang="ka" title="ქართული" aria-current="true" class="… bg-forest text-white" href="/ka"><span aria-hidden="true">ქა</span><span class="sr-only">ქართული</span></a>
```

### 2. Stray "bA"/"აბA" characters removed from the hero: done & live
Files: `src/components/site/Illustrations.tsx`

The SVG `<text>` letters on the keyboard keys were replaced by drawn lines.
```
$ curl -s https://kedacec.edu.ge/ka | grep -c '<text '
0
```

### 3. Counters not duplicated: done & live
Files: `src/components/site/Counter.tsx`

There is one value in the DOM. A screen-reader-only copy exists only during the roughly 0.9 s count-up animation.
```
$ curl -s https://kedacec.edu.ge/ka | grep -oE '<dd class="font-serif text-5xl[^>]*>.{0,120}</dd>'
<dd class="font-serif text-5xl font-semibold text-forest-dark"><span><span>2,719</span></span></dd>
<dd class="font-serif text-5xl font-semibold text-forest-dark"><span><span>8,351</span></span></dd>
```
Achievements uses the same component. In a browser after the animation, the home `<dd>` text was `["2,719","8,351"]`.

### 4. Labelled link after "2016–2026 წლების მონაცემები": done & live
Files: `src/app/[locale]/page.tsx`, `messages/{ka,en,de}.json` (`home.allFigures`)

The "next gathering" button, which was a bare "→", now reads "ვრცლად" / "Read more" / "Mehr lesen" too.
```
$ curl -s https://kedacec.edu.ge/ka | grep -oE '[0-9]{4}–[0-9]{4} წლების მონაცემები.{0,120}'
2016–2026 წლების მონაცემები<!-- --> · <a class="link font-semibold" href="/ka/achievements">ყველა მონაცემი<!-- --> →</
```
In English the label is "All figures"; in German, "Alle Zahlen".

### 5. German uses informal "du"; og:image alt translated: done & live
Files:
- `messages/de.json` (all formal strings rewritten)
- `src/emails/templates.tsx`
- `prisma/seed.ts` and migration `20261211101738_stage1_review` (German FAQ answers for Mado)
- `src/app/[locale]/opengraph-image.tsx`: uses `generateImageMetadata`, so the alt text follows the locale.
```
$ for l in ka en de; do curl -s https://kedacec.edu.ge/$l | grep -oE '<meta property="og:image:alt"[^>]*>'; done
<meta property="og:image:alt" content="ქედის სათემო განათლების ცენტრი — არაფორმალური განათლება ქედაში, აჭარა"/>
<meta property="og:image:alt" content="Keda Community Education Center — non-formal education in Keda, Adjara"/>
<meta property="og:image:alt" content="Gemeinschaftliches Bildungszentrum Keda — non-formale Bildung in Keda, Adscharien"/>

$ curl -s https://kedacec.edu.ge/de/register | grep -oE 'Neue Gruppen öffnen bald[^<"]{0,80}'
Neue Gruppen öffnen bald. Ruf uns an — wir sagen dir, wann dein Wunschkurs beginnt, und helfen dir bei
```
A scan of the visible text of `/de`, `/de/register` and `/de/contact` found no formal forms. The only "Sie" left in the page source is "Sie bestätigt nur die Anmeldung". There it means "it" (the reference number), which is correct.

### 6. „ჯვარედინი ქარგვა“ rename, one transliteration scheme, 301s, sitemap: done & live
Files:
- `prisma/schema.prisma` (`Course.previousSlugs`)
- migration `20261211101738_stage1_review`
- `prisma/seed.ts`
- `next.config.ts` (`redirects()` reads old slugs from the database at build time)
- `src/lib/catalog.ts` (`currentSlugFor`)
- `src/app/[locale]/courses/[slug]/page.tsx` (runtime `permanentRedirect` fallback)
- `src/lib/admin-form.ts` (`slugify`)
- `src/app/admin/(panel)/courses/actions.ts` and `[id]/page.tsx` (changing a slug in admin keeps the old one)

The scheme is: ქ→q, კ→k, ყ→y, ფ→f, პ→p, თ/ტ→t, ჩ/ჭ→ch, ც/წ→ts, ხ→kh, ღ→gh, შ→sh, ჟ→zh, ძ→dz, ჯ→j, ჰ→h. Three slugs were renamed:
- `kseva` → `qsova`
- `jvarediani-qarguloba` → `jvaredini-qargva`
- `kartuli-ena` → `qartuli-ena`

The English title is "Cross-stitch" and the German title is "Kreuzstich".
```
$ curl -sI https://kedacec.edu.ge/ka/courses/jvarediani-qarguloba | grep -iE '^HTTP|^location'
HTTP/1.1 301 Moved Permanently
Location: /ka/courses/jvaredini-qargva
$ curl -sI https://kedacec.edu.ge/en/courses/kseva | grep -iE '^HTTP|^location'
HTTP/1.1 301 Moved Permanently
Location: /en/courses/qsova
$ curl -s https://kedacec.edu.ge/ka/courses/jvaredini-qargva | grep -oE '<h1[^>]*>[^<]*</h1>'
<h1 class="text-display">ჯვარედინი ქარგვა</h1>
$ curl -s https://kedacec.edu.ge/sitemap.xml | grep -oE '<loc>[^<]*/ka/courses/[^<]*</loc>'
…/ka/courses/khelovnuri-inteleqti  …/ka/courses/qsova  …/ka/courses/matematika  …/ka/courses/jvaredini-qargva
…/ka/courses/kompiuteruli-programebi  …/ka/courses/proeqtebis-tsera  …/ka/courses/foto-da-videografia
…/ka/courses/sotsialuri-mediis-martva  …/ka/courses/bughalteria  …/ka/courses/inglisuri-ena  …/ka/courses/qartuli-ena
```

### 7. Course filters: active state, removable, kept in the URL: done & live
Files: `src/components/courses/CourseCatalog.tsx`

Each chip has `aria-pressed` and shows a ✓ icon when active. Active filters are listed as removable chips with an × button and a "Clear filters" button. The state lives in the query string, for example `?type=free&for=school,adult`. It replaced `sessionStorage`.
```
$ curl -s https://kedacec.edu.ge/en/courses | grep -oE '<button type="button" class="chip" aria-pressed="[a-z]*">[^<]*</button>' | head -3
<button type="button" class="chip" aria-pressed="false">Paid</button>
<button type="button" class="chip" aria-pressed="false">Free</button>
<button type="button" class="chip" aria-pressed="false">School pupils</button>
```
The URL is read after hydration, so `curl` shows the default state. Browser check on production: clicking "Free" gives URL `…/en/courses?type=free` and `aria-pressed="true"`. Removing the filter gives `…/en/courses`. The e2e test `tests/e2e/stage1.spec.ts` covers the same flow.

### 8. Course detail: "no group" notice once, one tap-to-call: done & live
Files: `src/app/[locale]/courses/[slug]/page.tsx` (enrollment box rendered once and placed with CSS grid; previously two copies for mobile and desktop), `src/components/courses/GroupPicker.tsx`
```
$ curl -s https://kedacec.edu.ge/ka/courses/qsova | grep -o 'data-testid="enrollment-summary"' | wc -l
1
$ curl -s https://kedacec.edu.ge/ka/courses/qsova | grep -oE '<p class="mt-4">[^<]*</p>'
<p class="mt-4">ამ კურსზე ჯგუფი ჯერ არ არის დაგეგმილი. დაგვიკავშირდით და გაცნობებთ.</p>
```
- Browser check (visible text): the notice appears 1 time.
- The link "დამეხმარეთ რეგისტრაციაში" (`tel:+995599279562`) appears 1 time.
- The page has 2 `tel:` links in total: this button and the phone number in the site footer.

### 9. Fees on cards and the detail page: done & live
Files:
- `src/lib/dto.ts` (`coursePrice`: fees from non-draft groups first, else the course's reference price)
- `src/components/courses/Price.tsx` (new)
- `CourseCard.tsx`, `GroupPicker.tsx`
- schema `Course.refFeeMin/refFeeMax`, editable in admin under Courses → course; seeded from SPEC §6
```
$ curl -s https://kedacec.edu.ge/ka/courses | grep -oE '<span class="badge badge-(paid|free)">[^<]*</span>' | sort -u
<span class="badge badge-free">უფასო</span>
<span class="badge badge-paid">105 ₾ / თვე</span>
<span class="badge badge-paid">65–125 ₾ / თვე</span>
<span class="badge badge-paid">95–125 ₾ / თვე</span>
$ curl -s https://kedacec.edu.ge/ka/courses/inglisuri-ena | grep -oE "[0-9]+(–[0-9]+)? ₾ / თვე" | sort -u
95–125 ₾ / თვე
```

### 10. Register page: hidden honeypot; friendly state when nothing is open; "Next" disabled until a group is chosen: done & live
Files: `src/components/register/RegisterForm.tsx`, `src/app/[locale]/register/page.tsx`

All groups are currently DRAFT (see §5), so production shows the "nothing open" state:
```
$ curl -s https://kedacec.edu.ge/ka/register | grep -oE 'data-testid="registration-closed"|<h2 class="text-h2">[^<]*</h2>|<span class="badge badge-scheduled">[^<]*</span>|href="/ka/community/learn"[^>]*>[^<]*<' | sort | uniq -c
      1 <h2 class="text-h2">ამჟამად რეგისტრაცია არცერთ ჯგუფზე არ არის ღია</h2>
     11 <span class="badge badge-scheduled">რეგისტრაცია მალე გაიხსნება</span>
      1 data-testid="registration-closed"
      1 href="/ka/community/learn">რა გინდა ისწავლო შენს სოფელში?<
```
- The page also has a tap-to-call button, „დამეხმარეთ რეგისტრაციაში“.
- No form and no "Next" button are rendered in this state, so the honeypot is not in production HTML right now.
- **When a group is open**, two things apply. They are verified by `tests/e2e/stage1.spec.ts` locally, not on production, because opening a real group would be public:
  - The honeypot `website` input sits inside `<div aria-hidden="true" inert class="sr-only">`, with `tabindex="-1"`, `autocomplete="off"` and no visible label text.
  - "Next" is `disabled`, with a hint („გასაგრძელებლად აირჩიე მინიმუმ ერთი ჯგუფი.“) until a group is checked.

### 11. Achievements: admin-editable historical certificates table: done & live
Files:
- schema model `HistoricalCertificate`, with 13 seeded rows in migration `20261211101738_stage1_review` and `prisma/seed.ts`
- `src/app/[locale]/achievements/page.tsx`
- `src/lib/content-config.ts` (admin → Content → „სერტიფიკატები (არქივი 2021–2025)“)

The total is 64 (2021–2024) + 30 (municipality-funded, 2023–2025) = 94, plus certificates issued through the new system (currently 0).
```
$ curl -s https://kedacec.edu.ge/ka/achievements | grep -oE 'სულ</th>.{0,120}'
სულ</th><td class="py-2 pr-4 text-right tabular-nums">2,719</td><td class="py-2 pr-4 text-right tabular-nums">8,351</td><td></td   ← yearly stats table
სულ</th><td class="py-2 pr-4 text-right tabular-nums">94</td><td></td></tr></tbody></table>                                     ← certificates table
```

### 12. Partners: URL field, no invented URLs: done & live
Files: `src/lib/content-config.ts` (field hint "verified official address only"), `src/app/admin/(panel)/content/[kind]/[id]/page.tsx` (hints now rendered)

The DVV URL was in the original seed and is unchanged. GAEN, City Hall and Mercy Corps have no URL.
```
$ curl -s https://kedacec.edu.ge/en/about | grep -oE '(<a href="[^"]*" rel="noopener"[^>]*>DVV[^<]*</a>|<span class="font-semibold">[^<]*(GAEN|Mercy|City Hall)[^<]*</span>)'
<a href="https://www.dvv-international.ge" rel="noopener" class="font-semibold link">DVV International</a>
<span class="font-semibold">Georgian Adult Education Network (GAEN)</span>
<span class="font-semibold">Keda Municipality City Hall</span>
<span class="font-semibold">Mercy Corps</span>
```

### 13. Lighthouse (mobile) and axe on 5 pages: done
Production, 2026-12-11 about 14:45–14:55, Lighthouse 13.8.0 mobile with Edge headless, axe-core via `@axe-core/playwright` using WCAG 2.0/2.1/2.2 A+AA tags.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | axe violations |
|---|---|---|---|---|---|---|---|
| `/ka` | 100 | 100 | 100 | 100 | 1.2 s | 0 | 0 |
| `/ka/courses` | 100 | 100* | 100 | 100 | 1.1 s | 0 | 0 |
| `/ka/courses/qsova` | 100 | 100 | 100 | 100 | 1.1 s | 0 | 0 |
| `/ka/register` | 100 | 100 | 100 | 100 | 1.1 s | 0 | 0 |
| `/ka/contact` | 100 | 100 | 100 | 100 | 1.2 s | 0 | 0 |

\* Courses was 98 on the first run because of `heading-order`. Fixed in `bc3fa51` and re-measured at 100.

The first axe run found `label-content-name-mismatch` on the language switcher (all pages). It was fixed in `c062430`, and the re-run is clean. Remaining Lighthouse notes are informational only: unused JavaScript, legacy JavaScript and render-blocking CSS. Note that `/ka/register` was measured in the "nothing open" state, not with the form.

### 14. Screenshots: done
`screenshots/` holds 24 PNG files: {home, courses, course (`qsova`), register} × {ka, en, de} × {390 px, 1280 px}, full page. Names follow `<page>-<locale>-<width>.png`. They were taken from production after the fixes. They are kept locally and are no longer in git (5.2 MB, listed in .gitignore); `node scripts/prod-check.mjs` makes them again.

---

## 3. Feature status (SPEC.md + additions)

| Feature | Status | Notes |
|---|---|---|
| Public pages | **live** | Home, Courses, Course detail, Register, About, Programs, Achievements, News, Documents, Contact, Privacy, Community → Learn / Teach, 404 all return 200 on production. News has 0 posts. |
| ka / en / de | **live** | 313 message keys, consistent across locales (CI check `scripts/check-i18n.ts` runs in the Vercel build). The switcher keeps the current page. English and German course content comes from seed translations and is marked "needs review" where flagged. |
| Course / group model | **live** | 11 published courses. 8 groups, all **DRAFT** (not public). Intake states OPEN / SCHEDULED / CLOSED / FULL / DRAFT are computed per request from dates. |
| Registration flow | **partial (code live, not exercised on production)** | 3 steps, several courses per application, waiting list for full groups, minors with guardian details, idempotent retry, duplicate block, grade limits, rate limit stored in the database, honeypot. Verified by integration and e2e tests on the dev database. **0 applications on production** because no group is open. |
| Emails (applicant + center) | **partial** | Templates in ka/en/de and an outbox with retry are built, and the personal ID is never included. **SMTP is not configured on Vercel**, so emails are recorded as SKIPPED. Delivery has never been tested on production. |
| Admin auth & roles | **live** | Auth.js credentials. ADMIN and STAFF roles; STAFF cannot open users, settings or audit. Lockout after failed attempts, password change page. 1 admin user on production. |
| Admin courses / groups incl. open/close dates, "open now / close now" | **live** | Scheduled windows in Asia/Tbilisi time, validation (close must be after open), "open now / close now" overrides with audit, "duplicate for new term", reference price fields, and previous-slug tracking. A daily cron (`/api/cron`, 02:00 UTC) records automatic transitions. Public state does not depend on it. |
| Registrations: list / detail / statuses / manual creation / export | **live** | Filters, status changes, walk-in registration with paper consent, CSV/XLSX export without personal IDs (session required). Tested by e2e on the dev database. |
| Anonymized donor report | **live** | `/admin/report`: aggregated counts (age band, gender, IDP status, settlement, course), with no personal data. |
| Certificates registry | **partial** | Per-enrollment "certificate issued" + number + date. Exported, and counted on Achievements. Historical archive table (94) added in Stage 1. Public certificate verification and PDF generation are phase 2 per SPEC. |
| Community forms + staff inbox | **live** | "What would you like to learn in your village?" and "Let's teach each other in Keda" go to `/admin/inbox` (e2e tested). |
| Content admin (news, team, partners, documents, stats) | **live** | Generic editor for news/events, activities, projects, team, partners (URL + logo), documents (Blob upload), yearly stats, settlements, historical certificates, Mado knowledge. No partner logos uploaded yet. |
| Settings | **live** | Organization name, phone, email, address, retention, etc. in `/admin/settings`. |
| Audit log | **live** | Admin actions and automatic intake transitions. 0 entries on production (no admin activity yet). |
| PII encryption | **live** | The personal ID (never asked online; staff enter it in admin at the center) is encrypted with `PII_ENCRYPTION_KEY`; lookups use a keyed hash (`PII_LOOKUP_KEY`). Never shown in emails or exports. Unit and integration tested. |
| Privacy policy | **live, pending legal review** | `/privacy` in 3 languages, consent version `privacy-2026-12-v1`. Not yet reviewed by a lawyer for the Georgian Law on Personal Data Protection. |
| SEO (sitemap, hreflang, JSON-LD) | **live** | `sitemap.xml` with all locales; `hreflang` ka/en/de/x-default. JSON-LD types `EducationalOrganization`, `Organization`, `PostalAddress` and `Course` (with `CourseInstance` when groups exist). `robots.txt` disallows `/admin`, `/api`. Canonical URLs on kedacec.edu.ge. Lighthouse SEO 100. |
| Mado assistant | **partial (built, switched off)** | Code, admin knowledge base, limits, a PII filter and grounding in live course and intake data are built and unit tested. Production `/api/mado` returns **503** and the button is hidden, because no AI key is set (§4). |

---

## 4. Environment variables on Vercel (production), names only

**Set on production:**
- `NEXT_PUBLIC_SITE_URL`, `AUTH_URL`, `AUTH_TRUST_HOST`, `AUTH_SECRET`
- `DATABASE_URL`, `DATABASE_URL_UNPOOLED`
- `PII_ENCRYPTION_KEY`, `PII_LOOKUP_KEY`
- `ADMIN_EMAIL`, `ADMIN_NOTIFY_EMAIL`, `MAIL_FROM`
- `BLOB_READ_WRITE_TOKEN`
- `AI_PROVIDER`, `AI_MODEL`
- `CRON_SECRET`

Also present, added automatically by the Neon and Vercel integrations and not read by the app:
- `PGDATABASE`, `PGHOST`, `PGHOST_UNPOOLED`, `PGPASSWORD`, `PGUSER`
- `POSTGRES_*` (7)
- `NEON_PROJECT_ID`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_DATA_API_URL`, `VITE_NEON_AUTH_URL`
- `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_ENDPOINT_URL_S3`

**Missing:**

| Name | Needed for | Required? |
|---|---|---|
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | All outgoing email (applicant confirmation, center notification) | **Required for launch** |
| `ANTHROPIC_API_KEY` (or `AI_GATEWAY_API_KEY` if `AI_PROVIDER=gateway`) | Mado assistant | Required only to switch Mado on |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile on the register form | Optional (honeypot + rate limit already active) |
| `ADMIN_PASSWORD` | Only for the seed script, not needed at runtime | Not required |

---

## 5. Database (production, Neon database `neondb`)

Read-only queries, run 2026-12-11.

| Item | Value |
|---|---|
| Migrations applied | 3/3, all finished, none rolled back: `20261208083518_init`, `20261208090000_active_enrollment_unique`, `20261211101738_stage1_review`. Migrations run automatically in the Vercel build (`prisma migrate deploy`). |
| Seed state | Seeded: 11 courses (all published), 8 groups (all **DRAFT**), 11 yearly stats (2016–2026; totals 2,719 trained / 8,351 participants), 13 historical certificate rows (total 94), 4 partners (1 with URL), 8 settlements (0 marked "spelling verified"), 3 Mado knowledge entries, 0 news posts |
| Courses | 11 |
| Groups | 8, all DRAFT |
| Registrations | 0 applications, 0 enrollments |
| Admin users | 1 (role ADMIN, active). No STAFF users. |
| Email outbox | empty |
| Audit log | 0 entries |

The dev and test database is a separate database on the same Neon host. All automated tests use the dev database with synthetic data.

---

## 6. Tests

| Suite | What it covers | Last run (2026-12-11) |
|---|---|---|
| Unit: `npm test` (Vitest; `tests/unit/core.test.ts`, `step2.test.ts`, `mado.test.ts`) | Intake states, Tbilisi time, phone format, age bands, registration schema (minors, consent, honeypot), PII encryption, Mado PII filter and grounding | **27/27 passed** |
| Integration: `npm run test:integration` (Vitest + dev DB; `tests/integration/registration.test.ts`) | Multi-course application, idempotency, duplicate block, siblings sharing a phone, phone-only registration, full group → waiting list, two staff members racing for the last seat (only one succeeds), grade limits, closed group + admin override, ID encryption, SMTP failure → retry without duplicates, no personal ID in emails | **13/13 passed** |
| End-to-end: `npm run test:e2e` (Playwright, desktop + Pixel 7; `tests/e2e/site.spec.ts`, `more.spec.ts`, `stage1.spec.ts`) | 3 languages, 404, Mado hidden without key, full registration, minors, waiting list, scheduled/automatic open and close, stale page rejected, admin open/close + audit, schedule validation, community forms → inbox, two-course application, duplicate, admin status change + export, export without session refused, walk-in registration, STAFF restrictions, language switch on all pages, no horizontal scroll at 360 px, plus the Stage 1 checks (old-slug 301, URL filters, single enrollment box, disabled Next + honeypot, counters + labels) | **28/28 passed** (full run about 14:28). After the switcher change, the 2 affected tests were re-run and passed. |
| Production check: `node scripts/prod-check.mjs` | The 14 Stage 1 items, axe scan, screenshots | **21/21 checks passed, 0 axe violations** |
| Build checks | TypeScript (`tsc --noEmit`), i18n key consistency, `next build` in the Vercel pipeline | Passing. The latest production build is READY. |

**Lighthouse, mobile, production:**

| Page | Perf | A11y | BP | SEO |
|---|---|---|---|---|
| Home `/ka` | 100 | 100 | 100 | 100 |
| Courses `/ka/courses` | 100 | 100 | 100 | 100 |
| Register `/ka/register` (closed state) | 100 | 100 | 100 | 100 |

---

## 7. Known bugs and risks

1. **No email delivery.** SMTP is not configured, so applicants and the center get no emails. The confirmation reference is still shown on screen.
2. **Registration has never run end-to-end on production.** All 8 groups are DRAFT, so the public site is in the "registration opens soon" state. The first real registration will also be the first production test of the form, the database writes and the emails. Test with one group as soon as one is opened.
3. **Mado is switched off** (no AI key). Its real answers have not been evaluated by a person yet.
4. **The initial admin password** was generated during setup and is stored only in a local, uncommitted env file. It must be changed at `/admin/password` and the local copy deleted. I cannot confirm from here whether it has been changed.
5. **Legal review is pending:** privacy policy, consent texts, processing of minors' data, retention periods, and data sent to the AI provider by Mado.
6. **Content gaps:**
   - no news posts
   - no partner logos
   - 8 settlement names are not marked as spelling-verified
   - group dates, venues and timetables are not filled in
   - 3 of 11 courses have no group at all
   - English and German course texts are machine-assisted and partly marked "needs review"
7. **Dependency advisories:** `npm audit --omit=dev` reports 18 (6 moderate, 12 high) in transitive packages, including `nodemailer`, `zod`, `uuid`, `glob`, `unzipper` and `effect`. These have not been triaged.
8. **Old-slug redirects:**
   - They are generated at build time from the database. A slug changed in admin after a deploy is redirected by the page itself with a 308 (not 301) until the next deploy.
   - If the database is unreachable during a build, the redirect list is empty for that build (the build does not fail).
9. **Local setup risk:** the developer machine's default `.env.local` points at the **production** database. A local `next build` or ad-hoc script uses production unless the dev env file is chosen. Tests use the dev database explicitly.
10. **No CAPTCHA.** Turnstile keys are not set, so spam protection is the honeypot plus a database-backed rate limit.
11. **Cron is daily only** (Vercel plan). Public intake state is computed on every request, so this affects only the audit record of automatic transitions, which is written once a day.
12. **Screenshots are committed** to the repository (5.2 MB). This is harmless, but it grows the repository if repeated.
13. **Unused integration variables** (AWS_*, NEON_AI_GATEWAY_*, Neon Auth) exist in the Vercel project. Removing them, or confirming they are needed, would reduce secret sprawl.

---

## 8. What I need from you (checklist)

- [ ] **SMTP credentials:** host, port, user, password, and a confirmed sender address for `MAIL_FROM`. Or a Resend/Postmark account; the DNS records (SPF/DKIM) can then be added in Vercel DNS.
- [ ] **Decision on Mado:** switch it on or not. If yes, add `ANTHROPIC_API_KEY` (or use the Vercel AI Gateway) and approve the cost and limits.
- [ ] **Change the admin password** and confirm, so the local copy can be deleted. Say whether a STAFF account should be created and for whom.
- [ ] **Group details for the first intake:** dates, timetables, venues, instructors, fees, seat limits, registration window. Or enter them in admin.
- [ ] **Verify settlement names** (8) and add missing villages.
- [ ] **Partner URLs and logos:** official URLs for GAEN, Keda City Hall and Mercy Corps, plus logo files.
- [ ] **Legal review** of `/privacy` and the consent texts by a lawyer.
- [ ] **A person to proofread** the English and German texts, and confirm the "du" tone for German.
- [ ] **Optional:** Cloudflare Turnstile keys.
- [ ] **Optional:** news and events content, team photos, documents (PDF).

---

## 9. Recommended next 5 steps (in priority order)

1. **Configure SMTP and send a test email:** set the variables, add SPF/DKIM in Vercel DNS, and check that applicant and center emails arrive (ka/en/de).
2. **Open one real group and do a supervised production registration:** fill in one group's dates and details, open it, register with a test person, check the admin list, statuses, export and emails, then remove or mark the test entry.
3. **Secure admin access:** change the initial password, delete the local copy, create STAFF accounts, and review the audit log after the first actions.
4. **Triage dependency advisories and remove unused env variables:** update `nodemailer`, `zod` and the other flagged packages where safe, re-run all test suites, and drop the integration secrets the app does not use.
5. **Finish launch content and the legal check:** legal review of privacy and consent, verified settlements and partner URLs/logos, proofread English and German. Then decide on Mado, and turn it on with a key and a short evaluation of its answers.
