/**
 * Normalize phone numbers. Georgian numbers become +995XXXXXXXXX.
 * Accepts: 599279562, 599 27 95 62, 0599..., 995599..., +995 599..., and foreign +<country> numbers.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  const hasPlus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  if (hasPlus) {
    if (digits.startsWith("995")) return georgian(digits.slice(3));
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
    if (digits.startsWith("995")) return georgian(digits.slice(3));
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.startsWith("995") && digits.length === 12) return georgian(digits.slice(3));
  if (digits.startsWith("0") && digits.length === 10) digits = digits.slice(1);
  return georgian(digits);
}

function georgian(national: string): string | null {
  // Mobile: 5XX XXX XXX; landline: area code + number, 9 digits in total.
  if (/^\d{9}$/.test(national)) return `+995${national}`;
  return null;
}

export function formatPhone(e164: string): string {
  const m = /^\+995(\d{3})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return m ? `+995 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : e164;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
