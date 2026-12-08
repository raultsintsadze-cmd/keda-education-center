import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { auth, signIn } from "@/auth";
import { ipKey, rateLimit } from "@/lib/rate-limit";

export const metadata = { title: "შესვლა" };

async function login(formData: FormData) {
  "use server";
  if (!(await rateLimit("login", await ipKey(), 20, 900))) redirect("/admin/login?error=rate");
  try {
    await signIn("credentials", {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirectTo: "/admin",
    });
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code;
      redirect(`/admin/login?error=${code === "locked" ? "locked" : "invalid"}`);
    }
    throw e;
  }
}

const messages: Record<string, string> = {
  invalid: "ელფოსტა ან პაროლი არასწორია.",
  locked: "ანგარიში დროებით დაბლოკილია რამდენიმე წარუმატებელი მცდელობის გამო. სცადეთ 15 წუთში.",
  rate: "ძალიან ბევრი მცდელობა. სცადეთ მოგვიანებით.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if (session?.user) redirect("/admin");
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <h1 className="text-h2">ადმინ პანელში შესვლა</h1>
      <p className="mt-1 text-muted">ქედის სათემო განათლების ცენტრი</p>
      {error && (
        <p role="alert" className="mt-4 rounded-md border-l-4 border-danger bg-danger-tint p-3">
          {messages[error] ?? messages.invalid}
        </p>
      )}
      <form action={login} className="mt-6 space-y-4 rounded-lg border border-line bg-white p-6">
        <div>
          <label htmlFor="email" className="field-label">ელფოსტა</label>
          <input id="email" name="email" type="email" autoComplete="username" required className="input" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">პაროლი</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </div>
        <button type="submit" className="btn btn-primary w-full">შესვლა</button>
      </form>
    </main>
  );
}
