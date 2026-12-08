import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { audit } from "@/lib/audit";
import { str } from "@/lib/admin-form";
import { fmtAdmin } from "@/lib/admin-labels";
import { Flash, SubmitButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

/** Readable temporary password, shown once to the admin who created/reset it. */
function tempPassword() {
  return randomBytes(9).toString("base64url");
}

async function addUser(fd: FormData) {
  "use server";
  const admin = await requireUser("ADMIN");
  const email = str(fd, "email")?.toLowerCase();
  const name = str(fd, "name");
  const role = str(fd, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  if (!email || !name || !/^\S+@\S+\.\S+$/.test(email)) redirect(`/admin/users?error=${encodeURIComponent("მიუთითეთ სახელი და სწორი ელფოსტა.")}`);
  if (await db.user.findUnique({ where: { email: email! } })) redirect(`/admin/users?error=${encodeURIComponent("ეს ელფოსტა უკვე გამოყენებულია.")}`);
  const pw = tempPassword();
  const u = await db.user.create({ data: { email: email!, name: name!, role, passwordHash: await bcrypt.hash(pw, 12) } });
  await audit({ userId: admin.id, action: "user.create", entity: "User", entityId: u.id, details: { role } });
  await flashTemp(email!, pw);
  redirect("/admin/users?temp=1");
}

/** Temporary passwords travel in a 2-minute httpOnly cookie, never in the URL (URLs end up in logs). */
async function flashTemp(email: string, pw: string) {
  (await cookies()).set("keda_temp_pw", JSON.stringify({ email, pw }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin/users",
    maxAge: 120,
  });
}

async function toggleUser(fd: FormData) {
  "use server";
  const admin = await requireUser("ADMIN");
  const id = str(fd, "id")!;
  if (id === admin.id) redirect(`/admin/users?error=${encodeURIComponent("საკუთარ ანგარიშს ვერ გათიშავთ.")}`);
  const u = await db.user.findUniqueOrThrow({ where: { id } });
  await db.user.update({ where: { id }, data: { active: !u.active } });
  await audit({ userId: admin.id, action: u.active ? "user.disable" : "user.enable", entity: "User", entityId: id });
  redirect("/admin/users?ok=1");
}

async function resetPassword(fd: FormData) {
  "use server";
  const admin = await requireUser("ADMIN");
  const id = str(fd, "id")!;
  const pw = tempPassword();
  const u = await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(pw, 12), failedLogins: 0, lockedUntil: null } });
  await audit({ userId: admin.id, action: "user.resetPassword", entity: "User", entityId: id });
  await flashTemp(u.email, pw);
  redirect("/admin/users?temp=1");
}

export default async function Users({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; temp?: string }> }) {
  const me = await requireUser("ADMIN");
  const sp = await searchParams;
  const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  let temp: { email: string; pw: string } | null = null;
  if (sp.temp) {
    try {
      temp = JSON.parse((await cookies()).get("keda_temp_pw")?.value ?? "null");
    } catch {
      temp = null;
    }
  }
  return (
    <div className="max-w-4xl">
      <h1 className="mb-4 font-serif text-3xl font-semibold">მომხმარებლები</h1>
      <Flash ok={sp.ok ? "შენახულია." : undefined} error={sp.error} />
      {temp && (
        <div role="status" className="mb-4 rounded-md border-l-4 border-ochre bg-ochre-tint p-3">
          <p>დროებითი პაროლი ({temp.email}): <code className="font-mono text-lg">{temp.pw}</code></p>
          <p className="text-sm">გადაეცით პირადად. ეს პაროლი მეტად აღარ გამოჩნდება; მომხმარებელმა შესვლის შემდეგ შეცვალოს.</p>
        </div>
      )}
      <ul className="mb-8 divide-y divide-line rounded-lg border border-line bg-white">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div>
              <p className="font-semibold">{u.name} {!u.active && <span className="badge badge-closed">გათიშული</span>}</p>
              <p className="text-sm text-muted">
                {u.email} · {u.role === "ADMIN" ? "ადმინისტრატორი" : "თანამშრომელი"} · დამატებულია {fmtAdmin(u.createdAt)}
                {u.lockedUntil && u.lockedUntil > new Date() ? " · დროებით დაბლოკილია" : ""}
              </p>
            </div>
            {u.id !== me.id && (
              <div className="flex flex-wrap gap-2">
                <form action={resetPassword}>
                  <input type="hidden" name="id" value={u.id} />
                  <SubmitButton className="btn btn-ghost" confirm="შეიქმნას ახალი დროებითი პაროლი?">პაროლის განულება</SubmitButton>
                </form>
                <form action={toggleUser}>
                  <input type="hidden" name="id" value={u.id} />
                  <SubmitButton className="btn btn-secondary" confirm={u.active ? "გავთიშოთ ეს ანგარიში?" : "გავააქტიუროთ ეს ანგარიში?"}>
                    {u.active ? "გათიშვა" : "გააქტიურება"}
                  </SubmitButton>
                </form>
              </div>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mb-2 font-serif text-xl font-semibold">ახალი მომხმარებელი</h2>
      <form action={addUser} className="grid gap-3 rounded-lg border border-line bg-white p-4 sm:grid-cols-3">
        <div><label htmlFor="name" className="field-label">სახელი</label><input id="name" name="name" className="input" required /></div>
        <div><label htmlFor="email" className="field-label">ელფოსტა</label><input id="email" name="email" type="email" className="input" required /></div>
        <div>
          <label htmlFor="role" className="field-label">როლი</label>
          <select id="role" name="role" className="input" defaultValue="STAFF">
            <option value="STAFF">თანამშრომელი</option>
            <option value="ADMIN">ადმინისტრატორი</option>
          </select>
        </div>
        <div className="sm:col-span-3"><SubmitButton>დამატება</SubmitButton></div>
      </form>
    </div>
  );
}
