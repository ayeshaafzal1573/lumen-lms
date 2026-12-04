"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function LearningDnaPage() {
  const params = useSearchParams();
  const courseId = params.get("courseId") ?? "";
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!courseId) { setLoading(false); return; }
    fetch(`/api/learning-dna?courseId=${courseId}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [courseId]);

  if (!courseId) return <div className="p-6">Provide a courseId query param.</div>;
  if (loading) return <div className="p-6">Loading…</div>;
  if (!data?.concepts) return <div className="p-6">No concept data.</div>;

  const masteryMap: Map<string, any> = new Map((data.mastery ?? []).map((m: any) => [m.conceptId, m]));

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Learning DNA</h1>
      <div className="grid gap-3">
        {data.concepts.map((c: any) => {
          const m = masteryMap.get(c.id);
          return (
            <div key={c.id} className="rounded-xl border p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-medium">{c.title}</h2>
                <span className="text-xs rounded-full bg-slate-100 px-2 py-1">{m?.status ?? "UNKNOWN"}</span>
              </div>
              {m?.score !== null && m?.score !== undefined && (
                <p className="text-sm text-muted-foreground">Score: {Math.round(m.score * 100)}% · Evidence: {m.evidenceCount}</p>
              )}
              {c.lessonId && <a href={`/learn/${c.lessonId}`} className="text-xs text-indigo-600 underline">Open lesson</a>}
            </div>
          );
        })}
      </div>
      {data.edges?.length > 0 && (
        <div className="text-sm text-muted-foreground">
          <p className="font-medium">Prerequisites</p>
          <ul className="list-disc pl-5">
            {data.edges.map((e: any, i: number) => <li key={i}>{e.conceptId} ← {e.prerequisiteId}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}