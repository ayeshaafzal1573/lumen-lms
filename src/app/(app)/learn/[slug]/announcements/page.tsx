import { postAnnouncement } from "@/actions/teach";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { requireCourseView } from "@/lib/courses";
import { getI18n } from "@/lib/i18n/server";
import { Markdown } from "@/components/markdown";
import { ActionForm, SubmitButton } from "@/components/form";
import { Avatar, Card, CardHeader, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { BellIcon } from "@/components/icons";

export default async function AnnouncementsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const { course, canManage } = await requireCourseView(slug, user);
  const items = await prisma.announcement.findMany({ where: { courseId: course.id }, include: { author: { select: { name: true, avatarUrl: true } } }, orderBy: { createdAt: "desc" } });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {canManage && (
        <Card>
          <CardHeader title={t("ann.post")} subtitle={t("ann.postHint")} />
          <ActionForm action={postAnnouncement} className="space-y-3 p-5" resetOnSuccess>
            <input type="hidden" name="courseId" value={course.id} />
            <Field label={t("common.title")}><Input name="title" required maxLength={160} /></Field>
            <Field label={t("common.message")} hint={t("common.markdown")}><Textarea name="body" required rows={4} /></Field>
            <SubmitButton pending={t("common.posting")}>{t("ann.send")}</SubmitButton>
          </ActionForm>
        </Card>
      )}
      {items.length === 0 ? (
        <EmptyState icon={<BellIcon />} title={t("ann.empty")} />
      ) : (
        items.map((a) => (
          <Card key={a.id} className="p-6">
            <div className="flex items-center gap-3">
              <Avatar name={a.author.name} src={a.author.avatarUrl} />
              <div className="text-sm">
                <div className="font-bold">{a.author.name}</div>
                <div className="text-xs text-muted">{fmt.dateTime(a.createdAt)}</div>
              </div>
            </div>
            <h3 className="mt-4 font-display text-lg font-bold">{a.title}</h3>
            <Markdown source={a.body} className="prose mt-2 max-w-none" />
          </Card>
        ))
      )}
    </div>
  );
}
