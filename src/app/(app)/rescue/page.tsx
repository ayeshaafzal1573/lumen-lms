"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export default function RescuePage() {
  const [cases, setCases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/rescue/cases", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setCases(d.cases ?? []); setLoading(false); })
      .catch(() => { setError("Failed to load."); setLoading(false); });
  }, []);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Rescue workspace</h1>
      <p className="text-sm text-muted-foreground">Evidence-backed academic support. Nothing here changes your official grades.</p>

      {loading && <p>Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}

      {!loading && cases.length === 0 && (
        <div className="rounded-xl border p-6 text-center">
          <p>No active support cases. Keep up the good work!</p>
          <Link href="/learning-dna" className="text-indigo-600 underline mt-2 inline-block">View Learning DNA</Link>
        </div>
      )}

      {cases.map((c) => (
        <div key={c.id} className="rounded-xl border p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-medium">{c.course?.title ?? "Course"}</h2>
              <p className="text-xs text-muted-foreground">Status: {c.status} · Score: {c.supportScore ?? "n/a"}</p>
            </div>
            <span className="text-xs rounded-full bg-slate-100 px-2 py-1">{c.status}</span>
          </div>
          {c.evidence?.[0] && (
            <div className="text-sm">
              <p className="font-medium">Why this appeared</p>
              <ul className="list-disc pl-5">
                {(JSON.parse(c.evidence[0].reasonCodes || "[]") as string[]).map((r, i) => <li key={i}>{r}</li>)}
              </ul>
              <p className="text-xs text-muted-foreground mt-1">Data as of {new Date(c.evidence[0].asOf).toLocaleString()}</p>
            </div>
          )}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={async () => {
                const r = await fetch(`/api/rescue/cases/${c.id}/diagnostic`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ phase: "BASELINE" }) });
                const d = await r.json();
                if (d.attemptId) alert(`Diagnostic started: ${d.attemptId}`);
              }}
              className="px-3 py-1.5 rounded-md bg-indigo-600 text-white text-sm"
            >
              Start diagnostic
            </button>
            <button
              onClick={async () => {
                const r = await fetch(`/api/rescue/cases/${c.id}/propose`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({}) });
                const d = await r.json();
                if (d.planId) alert(`Plan proposed: ${d.planId}`);
              }}
              className="px-3 py-1.5 rounded-md border text-sm"
            >
              Propose plan
            </button>
            <Link href={`/learning-dna?courseId=${c.courseId}`} className="px-3 py-1.5 rounded-md border text-sm">Learning DNA</Link>
          </div>
        </div>
      ))}
    </div>
  );
}