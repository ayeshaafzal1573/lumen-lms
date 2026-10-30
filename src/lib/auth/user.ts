import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { readSession } from "@/lib/auth/session";

export const getCurrentUser = cache(async () => {
  const session = await readSession();
  const user = session?.user;
  if (!user || !user.isActive) return null;
  return { id: user.id, email: user.email, name: user.name, role: user.role, bio: user.bio, avatarUrl: user.avatarUrl };
});
export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** For pages: redirects to login (or the dashboard when the role is not allowed). */
export async function requireUserPage(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/dashboard?denied=1");
  return user;
}

export class AuthError extends Error {}

/** For server actions: throws instead of redirecting. */
export async function requireUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Your session has expired. Please sign in again.");
  if (roles && !roles.includes(user.role)) throw new AuthError("You do not have permission to do that.");
  return user;
}
