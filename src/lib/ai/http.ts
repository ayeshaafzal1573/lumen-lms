/*
 * HTTP helpers for the AI routes: same-origin enforcement and no-store JSON.
 *
 * These endpoints are POST-only and called by our own client component. Browsers send an
 * Origin header on cross-site *and* same-origin POSTs, so requiring a matching Origin rejects
 * form-based CSRF while a normal fetch from the app keeps working.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
