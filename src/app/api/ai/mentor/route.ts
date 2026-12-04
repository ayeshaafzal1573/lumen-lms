import { z } from "zod";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/user";
import { readAiConfig } from "@/lib/ai/config";
import { createChatModel, AiUnavailableError, AiTimeoutError } from "@/lib/ai/provider";
import { AiOutputError, runMentor } from "@/lib/ai/mentor";
import { prismaStudentData } from "@/lib/ai/lms-data";
import { prismaStaffData } from "@/lib/ai/staff-data";
import { createPlanProposal } from "@/lib/ai/plans";
import { consumeAiQuota } from "@/lib/ai/rate-limit";
import { logAiEvent } from "@/lib/ai/audit";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * POST /api/ai/mentor
 *
 * Identity comes from the session cookie — never from the request body. The body carries only
 * the question and an optional course id, which is checked against what this role may see:
 * students must be enrolled, instructors must teach it, admins may use any course, and
 * guardians cannot scope a question to a course at all.
 */
const bodySchema = z
  .strictObject({
    message: z.string().trim().min(2, "Ask a slightly longer question.").max(1000),
    course_id: z.string().min(1).max(64).nullish(),
  });

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();

  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);

  const config = readAiConfig();
  if (!config) return jsonResponse({ requestId, error: "ai_unavailable" }, 503);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  const courseId = parsed.data.course_id ?? null;
  if (courseId && !(await canUseCourse(user.role, user.id, courseId))) {
    return jsonResponse({ requestId, error: "course_forbidden" }, 403);
  }

  if (!consumeAiQuota(user.id)) return jsonResponse({ requestId, error: "rate_limited" }, 429);

  try {
    const answer = await runMentor({
      userId: user.id,
      userName: user.name,
      role: user.role,
      locale: await readLocale(),
      request: { message: parsed.data.message, courseId },
      data: prismaStudentData(),
      staff: prismaStaffData(),
      model: createChatModel(config),
      maxSteps: config.maxSteps,
      audit: (event) => logAiEvent({ userId: user.id, requestId, type: "tool.call", tool: event.tool, ok: event.ok }),
    });

    // Plans are a student feature: only a student can confirm one, so only a student gets one.
    let proposalId: string | null = null;
    if (user.role === "STUDENT" && answer.plan && answer.plan.tasks.length > 0) {
      proposalId = await createPlanProposal({
        userId: user.id,
        courseId,
        title: answer.plan.title,
        summary: answer.plan.summary,
        tasks: answer.plan.tasks,
      });
    }

    await logAiEvent({
      userId: user.id,
      requestId,
      type: "mentor.request",
      ok: true,
      detail: `role=${user.role} tools=${answer.toolCalls.length} plan=${proposalId ? "proposed" : "none"}`,
    });

    return jsonResponse({
      requestId,
      answer: answer.answer,
      weakTopics: answer.weakTopics,
      plan: answer.plan,
      sources: answer.sources,
      limitations: answer.limitations,
      proposalId,
      requiresConfirmation: Boolean(proposalId),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "UnknownError";
    await logAiEvent({ userId: user.id, requestId, type: "mentor.request", ok: false, detail: name });
    if (error instanceof AiTimeoutError) return jsonResponse({ requestId, error: "model_timeout" }, 504);
    if (error instanceof AiOutputError) return jsonResponse({ requestId, error: "invalid_model_output" }, 502);
    if (error instanceof AiUnavailableError) return jsonResponse({ requestId, error: "model_unavailable" }, 503);
    console.error("ai mentor failed", name);
    return jsonResponse({ requestId, error: "unexpected" }, 500);
  }
}

type Role = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>["role"];

/** Role-aware course access, checked in the database rather than trusted from the body. */
async function canUseCourse(role: Role, userId: string, courseId: string): Promise<boolean> {
  switch (role) {
    case "ADMIN":
      return true;
    case "INSTRUCTOR":
      return Boolean(await prisma.course.findFirst({ where: { id: courseId, instructorId: userId }, select: { id: true } }));
    case "STUDENT":
      return Boolean(
        await prisma.enrollment.findUnique({ where: { userId_courseId: { userId, courseId } }, select: { id: true } }),
      );
    default:
      return false;
  }
}

/** Same "lang" cookie the rest of the app reads, so the agent answers in the UI's language. */
async function readLocale(): Promise<"en" | "ur"> {
  const jar = await cookies();
  return jar.get("lang")?.value === "ur" ? "ur" : "en";
}
