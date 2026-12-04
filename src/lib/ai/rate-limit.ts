/*
 * Very small per-user quota for model calls. It is in-memory, so it is per server instance
 * (best-effort on serverless); the real cost guard is the tool/turn budget in the agent loop.
 */
const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 20;

const hits = new Map<string, number[]>();

export function consumeAiQuota(userId: string, now = Date.now()): boolean {
  const recent = (hits.get(userId) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(userId, recent);
    return false;
  }
  recent.push(now);
  hits.set(userId, recent);
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (times.every((at) => now - at >= WINDOW_MS)) hits.delete(key);
    }
  }
  return true;
}
