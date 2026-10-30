import type { T } from "@/lib/i18n/server";
import { CATEGORIES, COVER_COLORS, coverClass } from "@/lib/utils";
import { Field, Input, Select, Textarea } from "@/components/ui";

type CourseValues = { title: string; summary: string; description: string; category: string; level: string; coverColor: string; code: string | null; term: string | null; coverImage: string | null };

/** Shared fields for creating and editing a course. */
export function CourseFields({ values, t }: { values?: CourseValues; t: T }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Field label={t("cf.title")}>
          <Input name="title" defaultValue={values?.title} required maxLength={120} placeholder={t("cf.titlePh")} />
        </Field>
        <Field label={t("cf.code")}>
          <Input name="code" defaultValue={values?.code ?? ""} maxLength={20} placeholder="CS101" dir="ltr" />
        </Field>
      </div>
      <Field label={t("cf.summary")} hint={t("cf.summaryHint")}>
        <Input name="summary" defaultValue={values?.summary} required maxLength={240} />
      </Field>
      <Field label={t("cf.description")} hint={t("common.markdown")}>
        <Textarea name="description" defaultValue={values?.description} required rows={7} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("cf.category")}>
          <Select name="category" defaultValue={values?.category ?? CATEGORIES[0]}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label={t("cf.level")}>
          <Select name="level" defaultValue={values?.level ?? "BEGINNER"}>
            <option value="BEGINNER">{t("level.BEGINNER")}</option>
            <option value="INTERMEDIATE">{t("level.INTERMEDIATE")}</option>
            <option value="ADVANCED">{t("level.ADVANCED")}</option>
          </Select>
        </Field>
        <Field label={t("cf.term")}>
          <Input name="term" defaultValue={values?.term ?? ""} maxLength={40} placeholder="Fall 2026" />
        </Field>
      </div>
      <Field label={t("cf.image")} hint={t("cf.imageHint")}>
        <Input name="coverImage" type="url" defaultValue={values?.coverImage ?? ""} placeholder="https://images.unsplash.com/…" dir="ltr" />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("cf.color")}</legend>
        <div className="flex flex-wrap gap-3">
          {Object.keys(COVER_COLORS).map((c) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" name="coverColor" value={c} defaultChecked={(values?.coverColor ?? "mint") === c} className="peer sr-only" />
              <span className={`block size-11 rounded-xl bg-gradient-to-br ${coverClass(c)} ring-offset-2 ring-offset-card peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2`} title={c} />
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
