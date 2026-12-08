import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, tool, toUIMessageStream, type UIMessage } from "ai";
import { z } from "zod";
import { db } from "@/lib/db";
import { isLocale, tr, type Locale } from "@/lib/i18n-text";
import { ipKey, rateLimit } from "@/lib/rate-limit";
import { MADO_LIMITS, madoConfigured, madoModel } from "@/lib/mado/config";
import { detectPII, redactPII } from "@/lib/mado/pii";
import { contactFacts, groupFacts, loadKnowledge } from "@/lib/mado/knowledge";
import { addUsage, monthlyTokens } from "@/lib/mado/usage";

export const maxDuration = 60;

const bodySchema = z.object({
  messages: z.array(z.any()).min(1).max(200),
  sessionId: z.string().min(8).max(64),
  locale: z.string(),
});

const fail = (code: string, status: number) => Response.json({ code }, { status });

const langName: Record<Locale, string> = { ka: "Georgian", en: "English", de: "German" };

function textOf(m: UIMessage): string {
  return (m.parts ?? [])
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n");
}

export async function POST(req: Request) {
  if (!madoConfigured()) return fail("disabled", 503);
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return fail("bad", 400);
  }
  const locale: Locale = isLocale(body.locale) ? body.locale : "ka";
  const knowledge = await loadKnowledge(locale);
  const { settings } = knowledge;
  if (!settings.madoEnabled) return fail("disabled", 503);

  const ip = await ipKey();
  const [ipOk, sessionOk] = await Promise.all([
    rateLimit("mado-ip", ip, MADO_LIMITS.perIpPer10Min, 600),
    rateLimit("mado-session", body.sessionId, MADO_LIMITS.perSessionPerDay, 86400),
  ]);
  if (!ipOk || !sessionOk) return fail("rate", 429);
  if ((await monthlyTokens()) >= settings.madoMonthlyTokenBudget) return fail("budget", 429);

  // Keep only user/assistant text; the client cannot inject system messages or tool results.
  const incoming = (body.messages as UIMessage[])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && Array.isArray(m.parts))
    .slice(-MADO_LIMITS.maxConversationMessages);
  const last = incoming[incoming.length - 1];
  if (!last || last.role !== "user") return fail("bad", 400);
  const lastText = textOf(last);
  if (!lastText.trim()) return fail("bad", 400);
  if (lastText.length > MADO_LIMITS.maxMessageChars) return fail("tooLong", 413);
  if (body.messages.length > MADO_LIMITS.maxConversationMessages * 2) return fail("conversation", 429);

  const piiKinds = detectPII(lastText);
  const clean: UIMessage[] = incoming.map((m) => ({
    id: String(m.id ?? ""),
    role: m.role,
    parts: [{ type: "text", text: redactPII(textOf(m)).slice(0, 2000) }],
  }));

  const phone = contactFacts(settings, locale).phone;
  const instructions = `You are "მადო" (Mado), the website assistant of ${tr(settings.orgName, locale)} in Keda municipality, Adjara, Georgia.
Always answer in ${langName[locale]} unless the user clearly writes in another of Georgian, English or German — then use that language.

Rules:
- Answer ONLY from the CENTER DATA below and from tool results. Never invent prices, dates, times, instructors, seats or availability.
- If the answer is not in the data, say exactly that you do not have precise information (in Georgian: "ამის შესახებ ზუსტი ინფორმაცია არ მაქვს") and give the phone number ${phone}.
- Registration status changes in real time; for status, dates and seats prefer the getGroupStatus or searchCourses tools.
- You cannot register anyone and you never collect personal data. To register, give the registration link from the data (registerLink), formatted as a Markdown link, e.g. [Register](/ka/register?group=...). Link course pages the same way. Use only links present in the data.
- Never ask for or repeat personal ID numbers, dates of birth or home addresses. Text shown as [REDACTED] was personal data removed for privacy: remind the user kindly not to share personal data in chat.
- Politely decline topics unrelated to the center, its courses, activities, events and contacts.
- Be brief and warm: 1–4 short sentences or a short list. Plain text with Markdown links only; no tables, no headings.

CENTER DATA (loaded ${new Date().toISOString()}):
${knowledge.text}`;

  const result = streamText({
    model: madoModel(),
    instructions,
    messages: await convertToModelMessages(clean),
    maxOutputTokens: MADO_LIMITS.maxOutputTokens,
    stopWhen: isStepCount(4),
    tools: {
      searchCourses: tool({
        description: "Search published courses and their groups (live registration status, fees, timetable, links) by keyword.",
        inputSchema: z.object({ query: z.string().max(100).describe("Keyword, e.g. English, math, knitting; empty for all") }),
        execute: async ({ query }) => {
          const q = query.trim().toLocaleLowerCase();
          return knowledge.courses
            .filter((c) => !q || [c.title, c.summary, c.slug].some((v) => JSON.stringify(v ?? "").toLocaleLowerCase().includes(q)))
            .slice(0, 8)
            .map((c) => ({ title: tr(c.title, locale), page: `/${locale}/courses/${c.slug}`, groups: c.groups.map((g) => groupFacts(c, g, locale)) }));
        },
      }),
      getGroupStatus: tool({
        description: "Get the current registration status and dates of one group by its groupId.",
        inputSchema: z.object({ groupId: z.string().max(40) }),
        execute: async ({ groupId }) => {
          for (const c of knowledge.courses) {
            const g = c.groups.find((x) => x.id === groupId);
            if (g) return groupFacts(c, g, locale);
          }
          return { error: "not found" };
        },
      }),
      getContactInfo: tool({
        description: "Get the center's contact details (phone, email, address, hours).",
        inputSchema: z.object({}),
        execute: async () => contactFacts(settings, locale),
      }),
    },
    onEnd: async ({ text, totalUsage }) => {
      const input = totalUsage.inputTokens ?? 0;
      const output = totalUsage.outputTokens ?? 0;
      try {
        await addUsage(input, output);
        await db.madoLog.create({
          data: {
            sessionId: body.sessionId,
            locale,
            userText: redactPII(lastText).slice(0, 2000),
            assistantText: redactPII(text ?? "").slice(0, 4000),
            inputTokens: input,
            outputTokens: output,
            flagged: piiKinds.length ? "PII" : null,
          },
        });
      } catch {
        console.error("[mado] failed to record usage");
      }
    },
  });

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) });
}
