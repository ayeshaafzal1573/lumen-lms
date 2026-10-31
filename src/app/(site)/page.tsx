import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { IMAGES, PORTRAITS, ytThumb } from "@/lib/images";
import { CourseCard } from "@/components/course-card";
import { Phone } from "@/components/phone";
import { PhoneHome, PhoneParent, PhoneTimetable } from "@/components/mobile-screens";
import { LiteVideo } from "@/components/video";
import { Card, IconTile, LinkButton, Ring, type Tone } from "@/components/ui";
import {
  ArrowRightIcon,
  AwardIcon,
  BellIcon,
  BuildingIcon,
  CalendarIcon,
  CapIcon,
  ChartIcon,
  ChatIcon,
  CheckIcon,
  ClipboardIcon,
  DocIcon,
  GlobeIcon,
  HeartIcon,
  MoonIcon,
  PhoneIcon,
  SchoolIcon,
  SparkIcon,
  TableIcon,
} from "@/components/icons";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const { t } = await getI18n();
  const [courses, counts] = await Promise.all([
    prisma.course.findMany({
      where: { status: "PUBLISHED" },
      include: { instructor: { select: { name: true, avatarUrl: true } }, _count: { select: { enrollments: true } } },
      orderBy: { enrollments: { _count: "desc" } },
      take: 3,
    }),
    Promise.all([prisma.course.count({ where: { status: "PUBLISHED" } }), prisma.user.count(), prisma.lesson.count(), prisma.attendance.count()]),
  ]);

  const segments: { key: "SCHOOL" | "COLLEGE" | "UNIVERSITY"; icon: React.ReactNode; tone: Tone; image: string; points: MessageKey[] }[] = [
    { key: "SCHOOL", icon: <SchoolIcon />, tone: "butter", image: IMAGES.schoolKids, points: ["seg.school.1", "seg.school.2", "seg.school.3", "seg.school.4"] },
    { key: "COLLEGE", icon: <BuildingIcon />, tone: "sky", image: IMAGES.collegeStudents, points: ["seg.college.1", "seg.college.2", "seg.college.3", "seg.college.4"] },
    { key: "UNIVERSITY", icon: <CapIcon />, tone: "mint", image: IMAGES.lectureHall, points: ["seg.uni.1", "seg.uni.2", "seg.uni.3", "seg.uni.4"] },
  ];

  const features: { icon: React.ReactNode; tone: Tone; title: MessageKey; body: MessageKey; wide?: boolean }[] = [
    { icon: <SparkIcon />, tone: "mint", title: "feat.resume.t", body: "feat.resume.b", wide: true },
    { icon: <ClipboardIcon />, tone: "butter", title: "feat.attendance.t", body: "feat.attendance.b" },
    { icon: <TableIcon />, tone: "sky", title: "feat.timetable.t", body: "feat.timetable.b" },
    { icon: <DocIcon />, tone: "lilac", title: "feat.assign.t", body: "feat.assign.b" },
    { icon: <CheckIcon />, tone: "mint", title: "feat.quiz.t", body: "feat.quiz.b" },
    { icon: <ChartIcon />, tone: "peach", title: "feat.risk.t", body: "feat.risk.b", wide: true },
    { icon: <HeartIcon />, tone: "peach", title: "feat.parent.t", body: "feat.parent.b" },
    { icon: <ChatIcon />, tone: "sky", title: "feat.discuss.t", body: "feat.discuss.b" },
    { icon: <AwardIcon />, tone: "butter", title: "feat.cert.t", body: "feat.cert.b" },
    { icon: <GlobeIcon />, tone: "lilac", title: "feat.i18n.t", body: "feat.i18n.b" },
    { icon: <MoonIcon />, tone: "sky", title: "feat.dark.t", body: "feat.dark.b" },
    { icon: <BellIcon />, tone: "mint", title: "feat.notify.t", body: "feat.notify.b", wide: true },
  ];

  const personas = [
    { img: PORTRAITS.sara, name: "Sara", role: t("role.STUDENT"), tone: "mint" as Tone, text: t("persona.student") },
    { img: PORTRAITS.omar, name: "Dr. Omar", role: t("role.INSTRUCTOR"), tone: "sky" as Tone, text: t("persona.teacher") },
    { img: PORTRAITS.parent, name: "Mr. Ahmed", role: t("role.PARENT"), tone: "butter" as Tone, text: t("persona.parent") },
  ];

  const faqs: [MessageKey, MessageKey][] = [
    ["faq.1.q", "faq.1.a"],
    ["faq.2.q", "faq.2.a"],
    ["faq.3.q", "faq.3.a"],
    ["faq.4.q", "faq.4.a"],
  ];

  return (
    <>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 -start-40 size-[520px] rounded-full bg-mint/35 blur-3xl dark:opacity-30" />
        <div className="pointer-events-none absolute -top-20 end-0 size-[420px] rounded-full bg-sky/35 blur-3xl dark:opacity-30" />
        <div className="pointer-events-none absolute top-80 start-1/3 size-[360px] rounded-full bg-butter/40 blur-3xl dark:opacity-20" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-mint-ink shadow-card">
              <SparkIcon className="size-4" /> {t("hero.badge")}
            </span>
            <h1 className="mt-6 font-display text-4xl leading-[1.1] font-extrabold tracking-tight text-ink sm:text-6xl">
              {t("hero.title1")} <span className="relative whitespace-nowrap"><span className="absolute inset-x-0 bottom-1 -z-0 h-4 rounded-full bg-butter/80 sm:h-5 dark:bg-butter/35" /><span className="relative">{t("hero.title2")}</span></span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted">{t("hero.subtitle")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/login" size="lg">
                {t("hero.cta")} <ArrowRightIcon className="size-4" />
              </LinkButton>
              <LinkButton href="/courses" size="lg" variant="secondary">
                {t("hero.browse")}
              </LinkButton>
            </div>
            <div className="mt-8 flex items-center gap-4">
              <div className="flex -space-x-3 rtl:space-x-reverse">
                {Object.values(PORTRAITS).slice(0, 5).map((src) => (
                  <Image key={src} src={src} alt="" width={40} height={40} className="rounded-full ring-3 ring-page" />
                ))}
              </div>
              <p className="text-sm text-muted">{t("hero.social", { u: counts[1], c: counts[0] })}</p>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] shadow-float sm:aspect-[5/5]">
              <Image src={IMAGES.heroStudents} alt={t("hero.imageAlt")} fill priority sizes="(max-width: 1024px) 100vw, 560px" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
            </div>
            <Card className="animate-float absolute -start-4 top-10 flex items-center gap-3 p-3 sm:-start-10">
              <Ring value={96} size={52} />
              <div>
                <div className="text-xs text-muted">{t("mock.attendance")}</div>
                <div className="text-sm font-bold">{t("hero.cardAttendance")}</div>
              </div>
            </Card>
            <Card className="animate-float absolute -end-3 bottom-24 flex items-center gap-3 p-3 [animation-delay:1.5s] sm:-end-8">
              <IconTile tone="butter"><AwardIcon /></IconTile>
              <div>
                <div className="text-sm font-bold">{t("hero.cardGrade")}</div>
                <div className="text-xs text-muted">{t("hero.cardGradeSub")}</div>
              </div>
            </Card>
            <Card className="absolute start-6 -bottom-6 flex items-center gap-3 p-3 sm:start-10">
              <IconTile tone="sky"><CalendarIcon /></IconTile>
              <div>
                <div className="text-xs text-muted">{t("hero.cardNext")}</div>
                <div className="text-sm font-bold">CS101 · 10:00</div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="grid grid-cols-2 gap-4 rounded-3xl border border-line bg-card p-6 shadow-card sm:grid-cols-4 sm:p-8">
          {[
            [counts[0], t("stats.courses"), "text-mint-ink"],
            [counts[1], t("stats.people"), "text-sky-ink"],
            [counts[2], t("stats.lessons"), "text-lilac-ink"],
            [counts[3], t("stats.attendance"), "text-butter-ink"],
          ].map(([v, l, c]) => (
            <div key={String(l)} className="text-center">
              <div className={`font-display text-3xl font-extrabold sm:text-4xl ${c}`}>{v}</div>
              <div className="mt-1 text-sm text-muted">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Solutions ── */}
      <section id="solutions" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-sm font-bold text-mint-ink">{t("site.solutions")}</span>
          <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">{t("seg.title")}</h2>
          <p className="mt-3 text-muted">{t("seg.subtitle")}</p>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {segments.map((s) => (
            <Card key={s.key} className="group overflow-hidden">
              <div className="relative h-48 overflow-hidden">
                <Image src={s.image} alt="" fill sizes="(max-width: 1024px) 100vw, 380px" className="object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute start-4 top-4">
                  <IconTile tone={s.tone}>{s.icon}</IconTile>
                </span>
              </div>
              <div className="p-6">
                <h3 className="font-display text-xl font-bold">{t(`inst.${s.key}` as MessageKey)}</h3>
                <p className="mt-1 text-sm text-muted">{t(`seg.${s.key}` as MessageKey)}</p>
                <ul className="mt-4 space-y-2.5">
                  {s.points.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-sm">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-mint-soft text-mint-ink">
                        <CheckIcon className="size-3" />
                      </span>
                      {t(p)}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* ── Features bento ── */}
      <section id="features" className="scroll-mt-20 bg-card py-24">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-bold text-sky-ink">{t("site.features")}</span>
            <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">{t("feat.title")}</h2>
            <p className="mt-3 text-muted">{t("feat.subtitle")}</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className={`rounded-3xl border border-line bg-page p-6 transition hover:-translate-y-1 hover:shadow-card ${f.wide ? "lg:col-span-2" : ""}`}>
                <IconTile tone={f.tone}>{f.icon}</IconTile>
                <h3 className="mt-4 font-display font-bold">{t(f.title)}</h3>
                <p className="mt-1.5 text-sm text-muted">{t(f.body)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Mobile ── */}
      <section id="mobile" className="relative scroll-mt-20 overflow-hidden py-24">
        <div className="pointer-events-none absolute end-0 top-10 size-[420px] rounded-full bg-mint/30 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <IconTile tone="mint" size="lg"><PhoneIcon /></IconTile>
            <h2 className="mt-5 font-display text-3xl font-extrabold sm:text-4xl">{t("mobile.title")}</h2>
            <p className="mt-3 text-muted">{t("mobile.subtitle")}</p>
            <ul className="mt-6 space-y-3">
              {(["mobile.1", "mobile.2", "mobile.3", "mobile.4"] as MessageKey[]).map((k) => (
                <li key={k} className="flex items-center gap-3 text-sm font-medium">
                  <span className="flex size-6 items-center justify-center rounded-full bg-mint text-on-mint"><CheckIcon className="size-3.5" /></span>
                  {t(k)}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              {[
                ["iOS", t("mobile.ios")],
                ["Android", t("mobile.android")],
              ].map(([os, label]) => (
                <Link key={os} href="/login" className="flex items-center gap-3 rounded-2xl bg-ink px-5 py-3 text-page transition hover:opacity-90">
                  <PhoneIcon />
                  <span className="text-start leading-tight">
                    <span className="block text-[10px] opacity-70">{label}</span>
                    <span className="block font-bold">{os}</span>
                  </span>
                </Link>
              ))}
            </div>
            <p className="mt-3 text-xs text-faint">{t("mobile.pwa")}</p>
          </div>
          <div className="flex justify-center gap-5 [direction:ltr]">
            <Phone className="hidden translate-y-10 -rotate-6 sm:block"><PhoneTimetable t={t} /></Phone>
            <Phone className="z-10"><PhoneHome t={t} /></Phone>
            <Phone className="hidden translate-y-10 rotate-6 md:block"><PhoneParent t={t} /></Phone>
          </div>
        </div>
      </section>

      {/* ── Video & personas ── */}
      <section className="bg-card py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-2">
          <div>
            <span className="text-sm font-bold text-lilac-ink">{t("video.eyebrow")}</span>
            <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">{t("video.title")}</h2>
            <p className="mt-3 text-muted">{t("video.subtitle")}</p>
            <div className="mt-8 space-y-4">
              {personas.map((p) => (
                <div key={p.name} className="flex gap-4 rounded-2xl border border-line bg-page p-4">
                  <Image src={p.img} alt="" width={48} height={48} className="size-12 rounded-full object-cover" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{p.name}</span>
                      <span className="rounded-full bg-soft px-2 py-0.5 text-xs text-muted">{p.role}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted">{p.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-4 -z-0 rotate-2 rounded-[2.5rem] bg-gradient-to-br from-mint/50 via-sky/40 to-butter/50" />
            <LiteVideo embedUrl="https://www.youtube-nocookie.com/embed/kqtD5dpn9C8" thumbnail={ytThumb("kqtD5dpn9C8")} title="Python for Beginners — Programming with Mosh" className="relative rounded-[2rem] shadow-float" />
            <p className="relative mt-6 text-center text-xs text-faint">{t("video.caption")}</p>
          </div>
        </div>
      </section>

      {/* ── Comparison ── */}
      <section className="mx-auto max-w-3xl px-4 py-24">
        <h2 className="text-center font-display text-3xl font-extrabold">{t("compare.title")}</h2>
        <p className="mt-2 text-center text-muted">{t("compare.subtitle")}</p>
        <Card className="mt-8 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-soft text-muted">
              <tr>
                <th className="px-5 py-3 text-start font-semibold">{t("compare.capability")}</th>
                <th className="px-5 py-3 text-center font-bold text-mint-ink">Lumen</th>
                <th className="px-5 py-3 text-center font-semibold">{t("compare.legacy")}</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["compare.1", true, false],
                  ["compare.2", true, false],
                  ["compare.3", true, "partial"],
                  ["compare.4", true, false],
                  ["compare.5", true, "partial"],
                  ["compare.6", true, false],
                  ["compare.7", true, true],
                ] as [MessageKey, boolean, boolean | "partial"][]
              ).map(([label, a, b]) => (
                <tr key={label} className="border-t border-line">
                  <td className="px-5 py-3">{t(label)}</td>
                  {[a, b].map((v, i) => (
                    <td key={i} className="px-5 py-3 text-center">
                      {v === true ? (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-mint-soft text-mint-ink"><CheckIcon className="size-3.5" /></span>
                      ) : v === false ? (
                        <span className="text-faint">—</span>
                      ) : (
                        <span className="rounded-full bg-butter-soft px-2 py-0.5 text-xs font-semibold text-butter-ink">{t("compare.partial")}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      {/* ── Popular courses ── */}
      {courses.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-24">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-3xl font-extrabold">{t("home.popular")}</h2>
            <Link href="/courses" className="inline-flex items-center gap-1 text-sm font-bold text-mint-ink">
              {t("common.viewAll")} <ArrowRightIcon className="size-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <CourseCard key={c.id} course={c} t={t} />
            ))}
          </div>
        </section>
      )}

      {/* ── FAQ ── */}
      <section className="mx-auto max-w-3xl px-4 pb-24">
        <h2 className="text-center font-display text-3xl font-extrabold">{t("faq.title")}</h2>
        <div className="mt-8 space-y-3">
          {faqs.map(([q, a]) => (
            <details key={q} className="group rounded-2xl border border-line bg-card p-5 shadow-card">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                {t(q)}
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-soft text-muted transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm text-muted">{t(a)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="mx-auto max-w-6xl px-4 pb-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-mint via-sky to-lilac p-10 text-center sm:p-16">
          <div className="absolute -end-10 -top-10 size-48 rounded-full bg-butter/70" />
          <div className="absolute -bottom-16 -start-10 size-56 rounded-full bg-white/30" />
          <h2 className="relative font-display text-3xl font-extrabold text-[#0e2e20] sm:text-4xl">{t("cta.title")}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-[#1d2a33]/80">{t("cta.subtitle")}</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/login" className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#1d2a33] px-6 font-semibold text-white transition hover:opacity-90">
              {t("hero.cta")} <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="/register" className="inline-flex h-12 items-center rounded-xl bg-white/70 px-6 font-semibold text-[#1d2a33] transition hover:bg-white">
              {t("site.getStarted")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
