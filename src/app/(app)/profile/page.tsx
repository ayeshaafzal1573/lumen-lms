import type { Metadata } from "next";
import { changePassword, updateProfile } from "@/actions/auth";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { ActionForm, SubmitButton } from "@/components/form";
import { LanguageSwitcher, ThemeToggle } from "@/components/preferences";
import { Avatar, Badge, Card, CardHeader, Field, Input, PageHeader, Textarea } from "@/components/ui";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUserPage();
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("nav.profile")} description={t("profile.subtitle")} />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Card className="overflow-hidden text-center">
            <div className="h-20 bg-gradient-to-br from-mint via-sky to-butter" />
            <div className="-mt-11 px-6 pb-6">
              <div className="flex justify-center"><Avatar name={user.name} src={user.avatarUrl} size="xl" className="ring-4" /></div>
              <div className="mt-3 font-display text-lg font-bold">{user.name}</div>
              <div className="text-sm text-muted">{user.email}</div>
              <Badge tone="mint" className="mt-3">{t(`role.${user.role}` as MessageKey)}</Badge>
            </div>
          </Card>
          <Card className="p-4">
            <div className="mb-2 text-sm font-bold">{t("menu.preferences")}</div>
            <div className="flex items-center justify-between rounded-xl bg-soft px-3 py-1">
              <span className="text-sm text-muted">{t("lang.label")}</span>
              <LanguageSwitcher />
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-soft px-3 py-1">
              <span className="text-sm text-muted">{t("theme.label")}</span>
              <ThemeToggle />
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title={t("profile.details")} />
            <ActionForm action={updateProfile} className="space-y-4 p-5">
              <Field label={t("auth.fullName")}>
                <Input name="name" defaultValue={user.name} required />
              </Field>
              <Field label={t("profile.bio")} hint={t("profile.bioHint")}>
                <Textarea name="bio" defaultValue={user.bio ?? ""} maxLength={500} />
              </Field>
              <SubmitButton>{t("common.save")}</SubmitButton>
            </ActionForm>
          </Card>
          <Card>
            <CardHeader title={t("profile.password")} />
            <ActionForm action={changePassword} className="space-y-4 p-5" resetOnSuccess>
              <Field label={t("profile.current")}>
                <Input name="current" type="password" autoComplete="current-password" required dir="ltr" />
              </Field>
              <Field label={t("profile.new")} hint={t("auth.passwordHint")}>
                <Input name="next" type="password" autoComplete="new-password" minLength={8} required dir="ltr" />
              </Field>
              <SubmitButton>{t("profile.updatePassword")}</SubmitButton>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
