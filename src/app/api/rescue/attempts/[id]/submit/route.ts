import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/user";
import { isSameOriginRequest, jsonResponse } from "@/lib/ai/http";
import { prisma } from "@/lib/db";
import { scoreAttempt } from "@/lib/rescue/diagnostic-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.strictObject({ answers: z.record(z.string(), z.string()) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const requestId = crypto.randomUUID();
  const user = await getCurrentUser();
  if (!user) return jsonResponse({ requestId, error: "unauthorized" }, 401);
  if (!isSameOriginRequest(request)) return jsonResponse({ requestId, error: "cross_origin" }, 403);
  const { id } = await params;

  const attempt = await prisma.diagnosticAttempt.findUnique({ where: { id } });
  if (!attempt) return jsonResponse({ requestId, error: "not_found" }, 404);
  if (attempt.studentId !== user.id) return jsonResponse({ requestId, error: "forbidden" }, 403);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ requestId, error: "invalid_request" }, 400);

  try {
    const result = await scoreAttempt(id, parsed.data.answers);
    return jsonResponse({ requestId, ...result });
  } catch (e) {
    return jsonResponse({ requestId, error: "unexpected" }, 500);
  }
}