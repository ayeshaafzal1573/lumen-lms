import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUserPage, type CurrentUser } from "@/lib/auth/user";
import { attendanceSummary, getChildren, getCurriculum, getDeadlines, getGradebook, getStudentReport, getTimetable, progressByCourse } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { IMAGES } from "@/lib/images";
import { percent, weekdayIndex } from "@/lib/utils";
import { CourseCard } from "@/components/course-card";
import { DeadlineList } from "@/components/deadline-list";
import { Avatar, Badge, Card, CardHeader, Cover, EmptyState, IconTile, LinkButton, Progress, Ring, StatCard } from "@/components/ui";
import { AlertIcon, ArrowRightIcon, AwardIcon, BookIcon, CheckIcon, ClipboardIcon, ClockIcon, HeartIcon, MapPinIcon, PlayIcon, PlusIcon, TableIcon, UsersIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Dashboard" };

type I18n = Awaited<ReturnType<typeof getI18n>>;

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? "dash.morning" : h < 18 ? "dash.afternoon" : "dash.evening";
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUserPage();
  const i18n = await getI18n();
  const { denied } = await searchParams;
  return (
    <>
      {denied && <div className="mb-4 rounded-2xl bg-butter-soft px-4 py-3 text-sm font-semibold text-butter-ink">{i18n.t("dash.denied")}</div>}
      {user.role === "STUDENT" ? <StudentDashboard user={user} i18n={i18n} /> : user.role === "PARENT" ? <ParentDashboard user={user} i18n={i18n} /> : <StaffDashboard user={user} i18n={i18n} />}
    </>
  );
}

/** Greeting banner shared by every role: pastel gradient with a photo. */
function Hero({ title, subtitle, i18n, action, image = IMAGES.studying }: { title: string; subtitle: string; i18n: I18n; action?: React.ReactNode; image?: string }) {
  return (
    <div className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-mint-soft via-sky-soft to-butter-soft p-6 sm:p-8">
      <div className="relative z-10 max-w-lg">
        <div className="text-sm font-bold text-mint-ink">{i18n.t(greetingKey())} 👋</div>
        <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">{title}</h1>
        <p className="mt-2 text-muted">{subtitle}</p>
        {action && <div className="mt-5">{action}</div>}
      </div>
      <div className="absolute inset-y-0 end-0 hidden w-2/5 md:block">
        <Image src={image} alt="" fill sizes="400px" className="object-cover [mask-image:linear-gradient(to_left,black_55%,transparent)] rtl:[mask-image:linear-gradient(to_right,black_55%,transparent)]" />
      </div>
    </div>
  );
}

function TodayClasses({ slots, i18n }: { slots: Awaited<ReturnType<typeof getTimetable>>; i18n: I18n }) {
  const { t } = i18n;
  const today = slots.filter((s) => s.day === weekdayIndex(new Date()));
  return (
    <Card>
      <CardHeader title={t("dash.today")} icon={<IconTile tone="sky" size="sm"><TableIcon className="size-4" /></IconTile>} action={<Link href="/timetable" className="text-sm font-bold text-mint-ink">{t("nav.timetable")}</Link>} />
      {today.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">{t("dash.noClasses")}</p>
      ) : (
        <ul className="space-y-2 p-3">
          {today.map((s) => (
            <li key={s.id}>
              <Link href={`/learn/${s.course.slug}`} className="flex items-center gap-3 rounded-xl bg-soft px-3 py-2.5 transition hover:bg-mint-soft">
                <span className="w-14 text-xs font-bold text-muted" dir="ltr">{s.start}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{s.course.title}</span>
                  <span className="flex items-center gap-1 text-xs text-muted">{s.course.code} {s.room && <><MapPinIcon className="size-3" />{s.room}</>}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function StudentDashboard({ user, i18n }: { user: CurrentUser; i18n: I18n }) {
  const { t, fmt } = i18n;
  const enrollments = await prisma.enrollment.findMany({
    where: { userId: user.id },
    include: { course: { include: { instructor: { select: { name: true, avatarUrl: true } } } } },
    orderBy: { enrolledAt: "desc" },
  });
  const courseIds = enrollments.map((e) => e.courseId);
  const now = new Date();
  const [progress, deadlines, announcements, graded, lastProgress, slots, attendance] = await Promise.all([
    progressByCourse(user.id, courseIds),
    getDeadlines(user, { from: new Date(now.getTime() - 7 * 86_400_000), to: new Date(now.getTime() + 14 * 86_400_000) }),
    prisma.announcement.findMany({
      where: { courseId: { in: courseIds } },
      include: { course: { select: { title: true, slug: true } }, author: { select: { name: true, avatarUrl: true } } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.submission.findMany({ where: { userId: user.id, score: { not: null } }, include: { assignment: { select: { points: true } } } }),
    prisma.lessonProgress.findFirst({
      where: { userId: user.id, lesson: { module: { courseId: { in: courseIds } } } },
      orderBy: { completedAt: "desc" },
      select: { lesson: { select: { module: { select: { courseId: true } } } } },
    }),
    getTimetable(user),
    attendanceSummary({ userIds: [user.id], courseIds }),
  ]);

  // "Continue learning" picks the course the learner touched most recently that is not finished yet.
  const resumeEnrollment = enrollments.find((e) => e.courseId === lastProgress?.lesson.module.courseId && !e.completedAt) ?? enrollments.find((e) => !e.completedAt);
  const resumeCourse = resumeEnrollment?.course;
  const resume = resumeCourse ? await getCurriculum(resumeCourse.id, user.id) : null;

  const avg = graded.length ? percent(graded.reduce((s, g) => s + g.score!, 0), graded.reduce((s, g) => s + g.assignment.points, 0)) : null;
  const pending = deadlines.filter((d) => !d.done && d.dueAt >= now);
  const overdue = deadlines.filter((d) => !d.done && d.dueAt < now);
  const att = attendance.forUser(user.id);

  return (
    <>
      <Hero title={user.name.split(" ")[0]!} subtitle={t("dash.studentSub", { n: pending.length })} i18n={i18n} />

      {resumeCourse && resume?.nextLesson && (
        <Card className="mb-6 overflow-hidden sm:flex">
          <Cover color={resumeCourse.coverColor} title={resumeCourse.title} image={resumeCourse.coverImage} className="h-36 sm:h-auto sm:w-64" />
          <div className="flex flex-1 flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <Badge tone="mint">{t("dash.continue")}</Badge>
              <h2 className="mt-2 truncate font-display text-xl font-bold">{resume.nextLesson.title}</h2>
              <p className="text-sm text-muted">{resumeCourse.title} · {resume.nextLesson.moduleTitle}</p>
              <div className="mt-3 flex items-center gap-3">
                <Progress value={resume.pct} className="max-w-xs" />
                <span className="text-xs font-bold">{resume.pct}%</span>
              </div>
            </div>
            <LinkButton href={`/learn/${resumeCourse.slug}/lessons/${resume.nextLesson.id}`} size="lg">
              <PlayIcon className="size-4" /> {t("dash.resume")}
            </LinkButton>
          </div>
        </Card>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={t("dash.enrolled")} value={enrollments.length} icon={<BookIcon className="size-4" />} tone="mint" hint={t("dash.completedN", { n: enrollments.filter((e) => e.completedAt).length })} />
        <StatCard label={t("mock.attendance")} value={att.pct === null ? "—" : `${att.pct}%`} icon={<ClipboardIcon className="size-4" />} tone="sky" hint={t("dash.attendanceHint", { p: att.present + att.late, n: att.counted })} />
        <StatCard label={t("dash.dueSoon")} value={pending.length} icon={<ClockIcon className="size-4" />} tone="butter" hint={overdue.length ? <span className="font-semibold text-peach-ink">{t("dash.overdueN", { n: overdue.length })}</span> : t("dash.next14")} />
        <StatCard label={t("dash.average")} value={avg === null ? "—" : `${avg}%`} icon={<AwardIcon className="size-4" />} tone="lilac" hint={t("dash.gradedN", { n: graded.length })} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t("nav.myCourses")}</h2>
              <Link href="/my-courses" className="inline-flex items-center gap-1 text-sm font-bold text-mint-ink">{t("common.viewAll")} <ArrowRightIcon className="size-4" /></Link>
            </div>
            {enrollments.length === 0 ? (
              <EmptyState title={t("dash.notEnrolled")} description={t("dash.notEnrolledHint")} action={<LinkButton href="/courses">{t("hero.browse")}</LinkButton>} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {enrollments.slice(0, 4).map((e) => (
                  <CourseCard key={e.id} course={e.course} href={`/learn/${e.course.slug}`} progress={progress.get(e.courseId)?.pct ?? 0} t={t} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <TodayClasses slots={slots} i18n={i18n} />
          <Card>
            <CardHeader title={t("dash.upcoming")} action={<Link href="/calendar" className="text-sm font-bold text-mint-ink">{t("nav.calendar")}</Link>} />
            <DeadlineList items={[...overdue, ...pending].slice(0, 5)} empty={t("dash.nothingDue")} t={t} fmt={fmt} />
          </Card>
          <Card>
            <CardHeader title={t("nav.announcements")} />
            {announcements.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">{t("ann.empty")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {announcements.map((a) => (
                  <li key={a.id}>
                    <Link href={`/learn/${a.course.slug}/announcements`} className="flex gap-3 px-5 py-3 hover:bg-soft">
                      <Avatar name={a.author.name} src={a.author.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{a.title}</div>
                        <div className="truncate text-xs text-muted">{a.course.title} · {fmt.relative(a.createdAt)}</div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

async function ParentDashboard({ user, i18n }: { user: CurrentUser; i18n: I18n }) {
  const { t, fmt } = i18n;
  const children = await getChildren(user.id);
  const reports = await Promise.all(children.map(async (c) => ({ child: c, report: await getStudentReport(c.id) })));
  const deadlines = children[0] ? await getDeadlines(user, { from: new Date(), to: new Date(Date.now() + 14 * 86_400_000), subjectId: children[0].id }) : [];

  return (
    <>
      <Hero title={user.name} subtitle={t("parent.sub", { n: children.length })} i18n={i18n} image={IMAGES.schoolKids} />
      {children.length === 0 ? (
        <EmptyState icon={<HeartIcon />} title={t("parent.noChildren")} description={t("parent.noChildrenHint")} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {reports.map(({ child, report }) => {
              const avgs = report.courses.filter((c) => c.average !== null).map((c) => c.average!);
              const overall = avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null;
              const prog = report.courses.length ? Math.round(report.courses.reduce((a, c) => a + c.lessonPct, 0) / report.courses.length) : 0;
              return (
                <Card key={child.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-4 border-b border-line p-5">
                    <Avatar name={child.name} src={child.avatarUrl} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-lg font-bold">{child.name}</div>
                      <div className="text-sm text-muted">{child.relation} · {t("parent.lastActive", { when: child.lastSeenAt ? fmt.relative(child.lastSeenAt) : "—" })}</div>
                    </div>
                    <LinkButton href={`/children/${child.id}`} variant="secondary" size="sm">{t("parent.fullReport")} <ArrowRightIcon className="size-4" /></LinkButton>
                  </div>
                  <div className="grid grid-cols-3 gap-4 p-5 text-center">
                    <div><Ring value={report.attendance.pct ?? 0} size={76} label={report.attendance.pct === null ? "—" : undefined} /><div className="mt-2 text-xs font-semibold text-muted">{t("mock.attendance")}</div></div>
                    <div><Ring value={overall ?? 0} size={76} tone="sky" label={overall === null ? "—" : undefined} /><div className="mt-2 text-xs font-semibold text-muted">{t("dash.average")}</div></div>
                    <div><Ring value={prog} size={76} tone="butter" /><div className="mt-2 text-xs font-semibold text-muted">{t("mock.progress")}</div></div>
                  </div>
                  <ul className="divide-y divide-line border-t border-line">
                    {report.courses.map((c) => (
                      <li key={c.course.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                        <Cover color={c.course.coverColor} title={c.course.title} image={c.course.coverImage} className="size-10 shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1 truncate font-semibold">{c.course.title}</span>
                        <Badge tone={c.attendance.pct !== null && c.attendance.pct < 75 ? "peach" : "mint"}>{c.attendance.pct ?? "—"}%</Badge>
                        <span className="w-12 text-end font-bold">{c.average === null ? "—" : `${c.average}%`}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
          <div className="space-y-6">
            <Card>
              <CardHeader title={t("parent.upcomingFor", { name: children[0]!.name.split(" ")[0]! })} />
              <DeadlineList items={deadlines.slice(0, 6)} empty={t("dash.nothingDue")} t={t} fmt={fmt} />
            </Card>
            <Card className="bg-lilac-soft p-5">
              <div className="font-bold text-lilac-ink">{t("parent.tipTitle")}</div>
              <p className="mt-1 text-sm text-lilac-ink/80">{t("parent.tip")}</p>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

async function StaffDashboard({ user, i18n }: { user: CurrentUser; i18n: I18n }) {
  const { t, fmt } = i18n;
  const courses = await prisma.course.findMany({
    where: user.role === "ADMIN" ? {} : { instructorId: user.id },
    include: { _count: { select: { enrollments: true } }, instructor: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
  });
  const courseIds = courses.map((c) => c.id);
  const published = courses.filter((c) => c.status === "PUBLISHED");
  const [toGrade, totalToGrade, deadlines, books, slots] = await Promise.all([
    prisma.submission.findMany({
      where: { score: null, assignment: { courseId: { in: courseIds } } },
      include: { user: { select: { name: true, avatarUrl: true } }, assignment: { select: { id: true, title: true, courseId: true } } },
      orderBy: { submittedAt: "asc" },
      take: 5,
    }),
    prisma.submission.count({ where: { score: null, assignment: { courseId: { in: courseIds } } } }),
    getDeadlines(user, { from: new Date(), to: new Date(Date.now() + 14 * 86_400_000) }),
    Promise.all(published.map(async (c) => ({ course: c, book: await getGradebook(c.id) }))),
    getTimetable(user),
  ]);
  const allRows = books.flatMap((b) => b.book.rows.map((r) => ({ ...r, course: b.course })));
  const atRisk = allRows.filter((r) => r.atRisk && !r.completedAt).slice(0, 5);
  const avgCompletion = allRows.length ? Math.round(allRows.reduce((s, r) => s + r.lessonPct, 0) / allRows.length) : 0;

  return (
    <>
      <Hero
        title={user.name}
        subtitle={user.role === "ADMIN" ? t("dash.adminSub") : t("dash.teacherSub", { n: totalToGrade })}
        i18n={i18n}
        image={IMAGES.seminar}
        action={<LinkButton href="/teach/new"><PlusIcon className="size-4" /> {t("teach.newCourse")}</LinkButton>}
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={t("nav.coursesTerm")} value={courses.length} icon={<BookIcon className="size-4" />} tone="mint" hint={t("dash.publishedN", { n: published.length })} />
        <StatCard label={t("dash.students")} value={courses.reduce((s, c) => s + c._count.enrollments, 0)} icon={<UsersIcon className="size-4" />} tone="sky" />
        <StatCard label={t("dash.toGrade")} value={totalToGrade} icon={<CheckIcon className="size-4" />} tone="butter" hint={t("dash.waiting")} />
        <StatCard label={t("dash.avgCompletion")} value={`${avgCompletion}%`} icon={<ClockIcon className="size-4" />} tone="lilac" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title={t("dash.needsGrading")} subtitle={t("dash.oldestFirst")} />
            {toGrade.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">{t("dash.caughtUp")} ✨</p>
            ) : (
              <ul className="divide-y divide-line">
                {toGrade.map((s) => (
                  <li key={s.id}>
                    <Link href={`/teach/${s.assignment.courseId}/assignments/${s.assignment.id}?s=${s.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-soft">
                      <Avatar name={s.user.name} src={s.user.avatarUrl} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{s.user.name}</div>
                        <div className="truncate text-xs text-muted">{s.assignment.title}</div>
                      </div>
                      <span className="text-xs text-faint">{fmt.relative(s.submittedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title={t("nav.teach")} action={<Link href="/teach" className="text-sm font-bold text-mint-ink">{t("common.viewAll")}</Link>} />
            <ul className="divide-y divide-line">
              {courses.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link href={`/teach/${c.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-soft">
                    <Cover color={c.coverColor} title={c.title} image={c.coverImage} className="size-12 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{c.title}</div>
                      <div className="text-xs text-muted">{c.code && `${c.code} · `}{t("course.enrolledCount", { n: c._count.enrollments })}</div>
                    </div>
                    <Badge tone={c.status === "PUBLISHED" ? "mint" : c.status === "DRAFT" ? "butter" : "neutral"}>{t(`status.${c.status}` as MessageKey)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <TodayClasses slots={slots} i18n={i18n} />
          <Card>
            <CardHeader title={t("dash.atRisk")} subtitle={t("dash.atRiskHint")} icon={<IconTile tone="peach" size="sm"><AlertIcon className="size-4" /></IconTile>} />
            {atRisk.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">{t("dash.noRisk")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {atRisk.map((r) => (
                  <li key={`${r.course.id}-${r.student.id}`}>
                    <Link href={`/teach/${r.course.id}/students?filter=risk`} className="flex items-center gap-3 px-5 py-3 hover:bg-soft">
                      <Avatar name={r.student.name} src={r.student.avatarUrl} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{r.student.name}</div>
                        <div className="truncate text-xs text-muted">{r.course.title}</div>
                      </div>
                      <Badge tone="peach">{r.lessonPct}%</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title={t("dash.upcomingDeadlines")} />
            <DeadlineList items={deadlines.slice(0, 5)} empty={t("dash.noDeadlines")} staff t={t} fmt={fmt} />
          </Card>
        </div>
      </div>
    </>
  );
}
