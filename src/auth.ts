import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
let DUMMY_HASH: string | undefined;

class LockedError extends CredentialsSignin {
  code = "locked";
}

declare module "next-auth" {
  interface Session {
    user: { id: string; name: string; email: string; role: "ADMIN" | "STAFF" };
  }
  interface User {
    role?: "ADMIN" | "STAFF";
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/admin/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = z.object({ email: z.email(), password: z.string().min(1).max(200) }).safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.toLowerCase();
        const user = await db.user.findUnique({ where: { email } });
        if (!user || !user.active) {
          await bcrypt.compare(parsed.data.password, (DUMMY_HASH ??= bcrypt.hashSync("timing-equaliser", 10)));
          return null;
        }
        if (user.lockedUntil && user.lockedUntil > new Date()) throw new LockedError();
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) {
          const fails = user.failedLogins + 1;
          const lock = fails >= MAX_FAILS;
          await db.user.update({
            where: { id: user.id },
            data: { failedLogins: lock ? 0 : fails, lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null },
          });
          if (lock) await audit({ userId: user.id, action: "user.locked", entity: "User", entityId: user.id });
          return null;
        }
        await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
        await audit({ userId: user.id, action: "user.login", entity: "User", entityId: user.id });
        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as "ADMIN" | "STAFF";
      return session;
    },
  },
});
