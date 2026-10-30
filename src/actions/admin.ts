"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/user";
import { type ActionResult, emailField, fail, guard, ok, parseForm, requiredText } from "@/lib/action";

export async function setUserRole(formData: FormData) {
  const admin = await requireUser(["ADMIN"]);
  const userId = String(formData.get("userId"));
  if (userId === admin.id) return; // admins cannot demote themselves
  const role = z.enum(["ADMIN", "INSTRUCTOR", "STUDENT", "PARENT"]).parse(formData.get("role"));
  await prisma.user.update({ where: { id: userId }, data: { role } });
  revalidatePath("/admin/users");
}

export async function toggleUserActive(formData: FormData) {
  const admin = await requireUser(["ADMIN"]);
  const userId = String(formData.get("userId"));
  if (userId === admin.id) return;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { isActive: !user.isActive } }),
    // Deactivating signs the user out everywhere.
    ...(user.isActive ? [prisma.session.deleteMany({ where: { userId } })] : []),
  ]);
  revalidatePath("/admin/users");
}

const settingsSchema = z.object({
  institutionName: requiredText(80, "Institution name"),
  institutionType: z.enum(["SCHOOL", "COLLEGE", "UNIVERSITY"]),
});

export async function updateSettings(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    await requireUser(["ADMIN"]);
    const { data, error } = parseForm(settingsSchema, formData);
    if (error) return error;
    await prisma.setting.upsert({ where: { id: "main" }, create: { id: "main", ...data }, update: data });
    revalidatePath("/", "layout");
    return ok("Settings saved — terminology updated across the app.");
  });
}

const linkSchema = z.object({ parentId: z.string().min(1), studentEmail: emailField, relation: requiredText(30, "Relation") });

export async function linkParent(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return guard(async () => {
    await requireUser(["ADMIN"]);
    const { data, error } = parseForm(linkSchema, formData);
    if (error) return error;
    const student = await prisma.user.findUnique({ where: { email: data.studentEmail } });
    if (!student || student.role !== "STUDENT") return fail("No student account uses that email.");
    await prisma.parentLink.upsert({
      where: { parentId_studentId: { parentId: data.parentId, studentId: student.id } },
      create: { parentId: data.parentId, studentId: student.id, relation: data.relation },
      update: { relation: data.relation },
    });
    revalidatePath("/admin/users");
    return ok(`Linked to ${student.name}.`);
  });
}

export async function unlinkParent(formData: FormData) {
  await requireUser(["ADMIN"]);
  await prisma.parentLink.deleteMany({ where: { id: String(formData.get("linkId")) } });
  revalidatePath("/admin/users");
}
