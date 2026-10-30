import Link from "next/link";
import { notFound } from "next/navigation";
import { replyToThread } from "@/actions/learn";
import { moderateThread } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";
import { Markdown } from "@/components/markdown";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Avatar, Badge, Button, Card, Textarea } from "@/components/ui";
import { ArrowLeftIcon } from "@/components/icons";

export default async function ThreadPage({ params }: { params: Promise<{ slug: string; threadId: string }> }) {
  const { slug, threadId } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course, canManage } = await requireCourseView(slug, user);
  const thread = await prisma.thread.findFirst({
    where: { id: threadId, courseId: course.id },
    include: {
      author: { select: { id: true, name: true, avatarUrl: true } },
      posts: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true, avatarUrl: true } } } },
    },
  });
  if (!thread) notFound();
  const staff = (id: string) => id === course.instructorId && <Badge tone="sky">{t("role.INSTRUCTOR")}</Badge>;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={`/learn/${slug}/discussions`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeftIcon className="size-4" /> {t("disc.all")}</Link>
      <Card className="p-6">
        <div className="flex flex-wrap gap-2">
          {thread.pinned && <Badge tone="butter">📌 {t("disc.pinned")}</Badge>}
          {thread.resolved && <Badge tone="mint">{t("disc.resolved")}</Badge>}
        </div>
        <h2 className="mt-2 font-display text-2xl font-extrabold">{thread.title}</h2>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <Avatar name={thread.author.name} src={thread.author.avatarUrl} size="sm" />
          <span className="font-semibold">{thread.author.name}</span>
          {staff(thread.author.id)}
          <span className="text-faint">· {fmt.dateTime(thread.createdAt)}</span>
        </div>
        <Markdown source={thread.body} className="prose mt-4 max-w-none" />
        {canManage && (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            {(["pin", "resolve"] as const).map((op) => (
              <form key={op} action={moderateThread}>
                <input type="hidden" name="threadId" value={thread.id} />
                <input type="hidden" name="op" value={op} />
                <Button variant="secondary" size="sm">{op === "pin" ? (thread.pinned ? t("disc.unpin") : t("disc.pin")) : thread.resolved ? t("disc.unresolve") : t("disc.resolve")}</Button>
              </form>
            ))}
            <form action={moderateThread}>
              <input type="hidden" name="threadId" value={thread.id} />
              <input type="hidden" name="op" value="delete" />
              <ConfirmButton message={t("disc.deleteConfirm")}>{t("common.delete")}</ConfirmButton>
            </form>
          </div>
        )}
      </Card>

      <h3 className="px-1 pt-2 text-sm font-bold text-muted">{t("disc.replies", { n: thread.posts.length })}</h3>
      {thread.posts.map((p) => (
        <Card key={p.id} className={cn("p-5", p.author.id === course.instructorId && "border-sky bg-sky-soft/40")}>
          <div className="flex items-center gap-2 text-sm">
            <Avatar name={p.author.name} src={p.author.avatarUrl} size="sm" />
            <span className="font-semibold">{p.author.name}</span>
            {staff(p.author.id)}
            <span className="text-faint">· {fmt.relative(p.createdAt)}</span>
          </div>
          <Markdown source={p.body} className="prose prose-sm mt-3 max-w-none" />
        </Card>
      ))}

      <Card className="p-5">
        <ActionForm action={replyToThread} className="space-y-3" resetOnSuccess>
          <input type="hidden" name="threadId" value={thread.id} />
          <Textarea name="body" required rows={4} placeholder={t("disc.replyAs", { name: user.name })} aria-label={t("disc.reply")} />
          <SubmitButton pending={t("common.posting")}>{t("disc.reply")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
