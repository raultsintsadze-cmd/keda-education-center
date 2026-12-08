import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { str } from "@/lib/admin-form";
import { Flash, SubmitButton } from "@/components/admin/ui";

async function change(fd: FormData) {
  "use server";
  const me = await requireUser();
  const current = str(fd, "current") ?? "";
  const next = str(fd, "next") ?? "";
  const confirm = str(fd, "confirm") ?? "";
  const u = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await bcrypt.compare(current, u.passwordHash))) redirect(`/admin/password?error=${encodeURIComponent("მიმდინარე პაროლი არასწორია.")}`);
  if (next.length < 12) redirect(`/admin/password?error=${encodeURIComponent("ახალი პაროლი უნდა იყოს მინიმუმ 12 სიმბოლო.")}`);
  if (next !== confirm) redirect(`/admin/password?error=${encodeURIComponent("პაროლები არ ემთხვევა.")}`);
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(next, 12) } });
  await audit({ userId: me.id, action: "user.changePassword", entity: "User", entityId: me.id });
  redirect("/admin/password?ok=1");
}

export default async function PasswordPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  return (
    <div className="max-w-md">
      <h1 className="mb-4 font-serif text-3xl font-semibold">პაროლის შეცვლა</h1>
      <Flash ok={sp.ok ? "პაროლი შეიცვალა." : undefined} error={sp.error} />
      <form action={change} className="space-y-4">
        <div><label htmlFor="current" className="field-label">მიმდინარე პაროლი</label><input id="current" name="current" type="password" autoComplete="current-password" className="input" required /></div>
        <div><label htmlFor="next" className="field-label">ახალი პაროლი (მინ. 12 სიმბოლო)</label><input id="next" name="next" type="password" autoComplete="new-password" minLength={12} className="input" required /></div>
        <div><label htmlFor="confirm" className="field-label">გაიმეორეთ</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" className="input" required /></div>
        <SubmitButton>შეცვლა</SubmitButton>
      </form>
    </div>
  );
}
