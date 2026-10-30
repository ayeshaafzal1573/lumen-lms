import type { T } from "@/lib/i18n/server";
import { Field, Input, Select, Textarea } from "@/components/ui";

type LessonValues = { title: string; type: string; content: string; videoUrl: string | null; durationMin: number };

export function LessonFields({ values, t }: { values?: LessonValues; t: T }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_140px_110px]">
        <Field label={t("lf.title")}>
          <Input name="title" defaultValue={values?.title} required maxLength={160} />
        </Field>
        <Field label={t("lf.type")}>
          <Select name="type" defaultValue={values?.type ?? "TEXT"}>
            <option value="TEXT">{t("lesson.reading")}</option>
            <option value="VIDEO">{t("lesson.video")}</option>
          </Select>
        </Field>
        <Field label={t("lf.minutes")}>
          <Input name="durationMin" type="number" min={1} max={600} defaultValue={values?.durationMin ?? 10} required />
        </Field>
      </div>
      <Field label={t("lf.video")} hint={t("lf.videoHint")}>
        <Input name="videoUrl" type="url" defaultValue={values?.videoUrl ?? ""} placeholder="https://www.youtube.com/watch?v=…" dir="ltr" />
      </Field>
      <Field label={t("lf.content")} hint={t("lf.contentHint")}>
        <Textarea name="content" defaultValue={values?.content} rows={values ? 16 : 5} className="font-mono text-[13px]" dir="auto" />
      </Field>
    </div>
  );
}
