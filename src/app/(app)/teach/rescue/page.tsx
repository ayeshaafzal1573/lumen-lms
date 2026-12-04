"use client";
import { useEffect, useState } from "react";

export default function InstructorRescuePage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [courseId, setCourseId] = useState("");
  const [queue, setQueue] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/teach/courses", { credentials: "include" }).then((r) => r.json()).then((d) => setCourses(d.courses ?? [])).catch(() => {});
  }, []);

  async function loadQueue() {
    if (!courseId) return;
    setLoading(true);
    const r1 = await fetch(`/api/rescue/cases?courseId=${courseId}`, { credentials: "include" });
    const d1 = await r1.json();
    setQueue(d1.cases ?? []);
    const r2 = await fetch(`/api/rescue/course-summary?courseId=${courseId}`, { credentials: "include" });
    const d2 = await r2.json();
    setSummary(d2);
    setLoading(false);
  }

  async function runScan() {
    if (!courseId) return;
    await fetch("/api/rescue/scan", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ course_id: courseId }) });
    loadQueue();
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Intervention center</h1>
      <div className="flex gap-2 items-center flex-wrap">
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="border rounded px-2 py-1">
          <option value="">Select course…</option>
          {courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <button onClick={loadQueue} className="px-3 py-1.5 rounded-md border text-sm">Load</button>
        <button onClick={runScan} className="px-3 py-1.5 rounded-md bg-indigo-600 text-white text-sm">Run scan</button>
      </div>

      {loading && <p>Loading…</p>}

      {summary && (
        <div className="rounded-xl border p-4">
          <p className="font-medium">Case counts</p>
          <pre className="text-xs">{JSON.stringify(summary.caseCounts, null, 2)}</pre>
          <p className="font-medium mt-2">Concept heatmap</p>
          <ul className="text-sm">
            {(summary.heatmap ?? []).map((h: any) => (
              <li key={h.conceptId}>{h.title}: mastered {h.mastered}, developing {h.developing}, emerging {h.emerging}, unknown {h.unknown}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        {queue.map((c: any) => (
          <div key={c.id} className="rounded-xl border p-4">
            <p className="font-medium">{c.student?.name ?? c.studentId}</p>
            <p className="text-xs text-muted-foreground">Status: {c.status} · Score: {c.supportScore ?? "n/a"}</p>
            <div className="flex gap-2 mt-2">
              <button onClick={async () => {
                await fetch(`/api/rescue/cases/${c.id}/propose`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({}) });
                loadQueue();
              }} className="px-3 py-1.5 rounded-md border text-sm">Propose</button>
              <button onClick={async () => {
                await fetch(`/api/rescue/cases/${c.id}/review`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "dismiss", expectedVersion: c.version }) });
                loadQueue();
              }} className="px-3 py-1.5 rounded-md border text-sm">Dismiss</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}