import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "./db";

export type StaffUser = { id: string; name: string; email: string; role: "ADMIN" | "STAFF" };

/** Server-side guard for admin pages and every admin mutation. Re-checks the user is still active. */
export async function requireUser(role?: "ADMIN"): Promise<StaffUser> {
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login");
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user || !user.active) redirect("/admin/login");
  if (role === "ADMIN" && user.role !== "ADMIN") throw new Error("FORBIDDEN");
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
