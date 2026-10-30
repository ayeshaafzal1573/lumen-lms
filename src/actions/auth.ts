"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { type ActionResult, emailField, fail, guard, ok, optionalText, parseForm, passwordField, requiredText } from "@/lib/action";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/user";

const loginSchema = z.object({ email: emailField, password: z.string().min(1, "Password is required") });

export async function login(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const { data, error } = parseForm(loginSchema, formData);
    if (error) return error;
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      await burnPasswordCheck(data.password);
      return fail("Incorrect email or password.");
    }
    if (!(await verifyPassword(data.password, user.passwordHash))) return fail("Incorrect email or password.");
    if (!user.isActive) return fail("This account has been deactivated. Contact your administrator.");
    await createSession(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } });
    const next = String(formData.get("next") ?? "");
    return ok(undefined, { redirectTo: next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard" });
  });
}

/** One-click sign-in for the demo accounts shown on the login page. */
export async function demoLogin(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  if (!email.endsWith("@lumen.demo")) return;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) return;
  await createSession(user.id);
  redirect("/dashboard");
}

const registerSchema = z.object({
  name: requiredText(80, "Name"),
  email: emailField,
  password: passwordField,
  role: z.enum(["STUDENT", "INSTRUCTOR", "PARENT"]).default("STUDENT"),
});

export async function register(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const { data, error } = parseForm(registerSchema, formData);
    if (error) return error;
    if (await prisma.user.findUnique({ where: { email: data.email } })) {
      return fail("An account with that email already exists.", { email: ["Already registered"] });
    }
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, role: data.role, passwordHash: await hashPassword(data.password) },
    });
    await prisma.notification.create({
      data: { userId: user.id, title: "Welcome to Lumen 👋", body: "Browse the catalog to enroll in your first course.", href: "/courses" },
    });
    await createSession(user.id);
    return ok(undefined, { redirectTo: "/dashboard" });
  });
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

const profileSchema = z.object({ name: requiredText(80, "Name"), bio: optionalText(500) });

export async function updateProfile(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser();
    const { data, error } = parseForm(profileSchema, formData);
    if (error) return error;
    await prisma.user.update({ where: { id: user.id }, data });
    revalidatePath("/", "layout");
    return ok("Profile saved.");
  });
}

const passwordSchema = z.object({ current: z.string().min(1, "Enter your current password"), next: passwordField });

export async function changePassword(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    const user = await requireUser();
    const { data, error } = parseForm(passwordSchema, formData);
    if (error) return error;
    const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(data.current, record.passwordHash))) return fail("Your current password is incorrect.");
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(data.next) } });
    return ok("Password updated.");
  });
}
