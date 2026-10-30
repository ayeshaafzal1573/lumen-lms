import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import { Card, Cover, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { AwardIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Certificates" };

export default async function CertificatesPage() {
  const user = await requireUserPage();
  const { t, fmt } = await getI18n();
  const done = await prisma.enrollment.findMany({ where: { userId: user.id, completedAt: { not: null } }, include: { course: true }, orderBy: { completedAt: "desc" } });
  return (
    <>
      <PageHeader title={t("nav.certificates")} description={t("certs.subtitle")} />
      {done.length === 0 ? (
        <EmptyState icon={<AwardIcon />} title={t("certs.empty")} description={t("certs.emptyHint")} action={<LinkButton href="/my-courses">{t("nav.myCourses")}</LinkButton>} />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {done.map((e) => (
            <Card key={e.id} className="overflow-hidden">
              <div className="relative">
                <Cover color={e.course.coverColor} title={e.course.title} image={e.course.coverImage} className="h-32" />
                <span className="absolute end-4 -bottom-6 flex size-12 items-center justify-center rounded-full bg-butter text-butter-ink shadow-float ring-4 ring-card"><AwardIcon /></span>
              </div>
              <div className="p-5">
                <div className="text-xs font-bold tracking-wider text-butter-ink uppercase">{t("cert.title")}</div>
                <h3 className="mt-1 font-display font-bold">{e.course.title}</h3>
                <p className="text-sm text-muted">{t("certs.completedOn", { date: fmt.date(e.completedAt!) })}</p>
                <LinkButton href={`/verify/${e.id}`} size="sm" className="mt-4">{t("certs.view")}</LinkButton>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
