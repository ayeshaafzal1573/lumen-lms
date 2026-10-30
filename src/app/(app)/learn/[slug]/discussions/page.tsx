import Link from "next/link";
import { createThread } from "@/actions/learn";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { ActionForm, SubmitButton } from "@/components/form";
import { Avatar, Badge, Card, CardHeader, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { ChatIcon } from "@/components/icons";

export default async function DiscussionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course } = await requireCourseView(slug, user);
  const threads = await prisma.thread.findMany({
    where: { courseId: course.id },
    include: { author: { select: { name: true, avatarUrl: true } }, _count: { select: { posts: true } } },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        {threads.length === 0 ? (
          <EmptyState icon={<ChatIcon />} title={t("disc.empty")} description={t("disc.emptyHint")} />
        ) : (
          threads.map((th) => (
            <Link key={th.id} href={`/learn/${slug}/discussions/${th.id}`}>
              <Card className="flex items-start gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-float sm:p-5">
                <Avatar name={th.author.name} src={th.author.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {th.pinned && <Badge tone="butter">📌 {t("disc.pinned")}</Badge>}
                    {th.resolved && <Badge tone="mint">{t("disc.resolved")}</Badge>}
                  </div>
                  <div className="mt-1 font-bold">{th.title}</div>
                  <p className="mt-0.5 line-clamp-1 text-sm text-muted">{th.body}</p>
                  <div className="mt-1.5 text-xs text-faint">{th.author.name} · {fmt.relative(th.createdAt)}</div>
                </div>
                <span className="flex items-center gap-1 rounded-full bg-sky-soft px-2.5 py-1 text-xs font-bold text-sky-ink"><ChatIcon className="size-3.5" /> {th._count.posts}</span>
              </Card>
            </Link>
          ))
        )}
      </div>
      <Card className="self-start lg:sticky lg:top-24">
        <CardHeader title={t("disc.start")} />
        <ActionForm action={createThread} className="space-y-3 p-5">
          <input type="hidden" name="courseId" value={course.id} />
          <Field label={t("common.title")}><Input name="title" required maxLength={160} placeholder={t("disc.titlePh")} /></Field>
          <Field label={t("disc.details")} hint={t("common.markdown")}><Textarea name="body" required rows={5} /></Field>
          <SubmitButton className="w-full" pending={t("common.posting")}>{t("disc.post")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
