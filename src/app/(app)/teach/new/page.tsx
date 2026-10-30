import type { Metadata } from "next";
import { createCourse } from "@/actions/teach";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import { CourseFields } from "@/components/course-form";
import { ActionForm, SubmitButton } from "@/components/form";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  await requireUserPage(["ADMIN", "INSTRUCTOR"]);
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("teach.createTitle")} description={t("teach.createSub")} />
      <Card className="p-6">
        <ActionForm action={createCourse}>
          <CourseFields t={t} />
          <SubmitButton className="mt-6" pending={t("teach.creating")}>{t("teach.create")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
