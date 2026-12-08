/**
 * Detects and redacts personal data typed into the Mado chat, so it is neither sent to the
 * model nor stored in logs. Shared by client (warning) and server (redaction).
 */
const PATTERNS: { kind: string; re: RegExp }[] = [
  // Georgian personal ID: 11 digits (allow spaces)
  { kind: "personalId", re: /(?<!\d)\d(?:[ ]?\d){10}(?!\d)/g },
  // Dates such as 12.03.2008, 12/03/2008, 2008-03-12
  { kind: "date", re: /\b(?:\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}|(?:19|20)\d{2}-\d{1,2}-\d{1,2})\b/g },
  // Email addresses
  { kind: "email", re: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
  // Phone numbers (Georgian mobile and +country formats)
  { kind: "phone", re: /(?:\+?995[\s-]?)?(?<!\d)5\d{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?\d{2}(?!\d)|\+\d[\d\s-]{7,14}\d/g },
  // Street addresses with a house number (ka/en/de)
  { kind: "address", re: /(?:ქ\.|ქუჩა|გამზ\.|გამზირი|street|str\.|straße|strasse)\s*[^\n,]{0,40}\d+/giu },
  // Date of birth phrases
  { kind: "dob", re: /(?:დავიბადე|დაბადების თარიღი|born on|geboren am)[^\n]{0,30}/giu },
];

export function detectPII(text: string): string[] {
  const kinds = new Set<string>();
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    if (p.re.test(text)) kinds.add(p.kind);
  }
  return [...kinds];
}

export function redactPII(text: string): string {
  let out = text;
  for (const p of PATTERNS) out = out.replace(p.re, "[REDACTED]");
  return out;
}
