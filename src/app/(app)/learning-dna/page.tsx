"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function LearningDnaPage() {
  const params = useSearchParams();
  const queryCourseId = params.get("courseId") ?? "";
  const [courses, setCourses] = useState<any[]>([]);
  const [courseId, setCourseId] = useState(queryCourseId);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/my-courses", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        const list = d.courses ?? [];
        setCourses(list);
        if (!courseId && list.length > 0) setCourseId(list[0].id);
        if (list.length === 0) setLoading(false);
      })
      .catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!courseId) { setLoading(false); return; }
    setLoading(true);
    fetch(`/api/learning-dna?courseId=${courseId}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [courseId]);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-semibold">Learning DNA</h1>
        <span className="text-xs rounded-full bg-amber-100 text-amber-800 px-2 py-1">AI generated · not an official record</span>
      </div>
      <p className="text-sm text-muted-foreground">
        Concept-level mastery estimate from your practice and quiz evidence. Not an official grade.
      </p>

      {courses.length > 0 && (
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="border rounded px-2 py-1"
        >
          {courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      )}

      {loading && <div className="p-6">Loading…</div>}
      {!loading && courses.length === 0 && (
        <div className="rounded-xl border p-6 text-center">
          <p>You are not enrolled in any course yet.</p>
        </div>
      )}
      {!loading && courseId && !data?.concepts && (
        <div className="p-6">No concept data for this course.</div>
      )}

      {!loading && data?.concepts && (
        <>
          <div className="grid gap-3">
            {data.concepts.map((c: any) => {
              const masteryMap: Map<string, any> = new Map((data.mastery ?? []).map((m: any) => [m.conceptId, m]));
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
        </>
      )}
    </div>
  );
}