import type { InstitutionType } from "@/generated/prisma/enums";

export type Locale = "en" | "ur";
export const LOCALES: { code: Locale; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ur", label: "اردو" },
];

/*
 * Words that change with the kind of institution, so the same app reads naturally for a
 * school ("subjects", "teachers", "term"), a college or a university ("courses", "professors", "semester").
 * Dictionary strings reference them as {course}, {Courses}, {teacher}, {Term}…
 */
type Terms = { course: string; courses: string; teacher: string; teachers: string; term: string; student: string; students: string };

const TERMS: Record<Locale, Record<InstitutionType, Terms>> = {
  en: {
    SCHOOL: { course: "subject", courses: "subjects", teacher: "teacher", teachers: "teachers", term: "term", student: "student", students: "students" },
    COLLEGE: { course: "course", courses: "courses", teacher: "lecturer", teachers: "lecturers", term: "session", student: "student", students: "students" },
    UNIVERSITY: { course: "course", courses: "courses", teacher: "instructor", teachers: "instructors", term: "semester", student: "student", students: "students" },
  },
  ur: {
    SCHOOL: { course: "مضمون", courses: "مضامین", teacher: "استاد", teachers: "اساتذہ", term: "ٹرم", student: "طالب علم", students: "طلبہ" },
    COLLEGE: { course: "کورس", courses: "کورسز", teacher: "لیکچرر", teachers: "لیکچررز", term: "سیشن", student: "طالب علم", students: "طلبہ" },
    UNIVERSITY: { course: "کورس", courses: "کورسز", teacher: "انسٹرکٹر", teachers: "انسٹرکٹرز", term: "سمسٹر", student: "طالب علم", students: "طلبہ" },
  },
};

export function termsFor(locale: Locale, type: InstitutionType) {
  const base = TERMS[locale][type];
  const cap = (s: string) => (locale === "en" ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) {
    out[k] = v;
    out[k.charAt(0).toUpperCase() + k.slice(1)] = cap(v);
  }
  return out;
}

export function interpolate(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
