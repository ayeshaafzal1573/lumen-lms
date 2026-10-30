import type { Metadata } from "next";
import { updateSettings } from "@/actions/admin";
import { requireUserPage } from "@/lib/auth/user";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/dictionaries";
import { ActionForm, SubmitButton } from "@/components/form";
import { Card, CardHeader, Field, Input, PageHeader } from "@/components/ui";
import { BuildingIcon, CapIcon, SchoolIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Institution" };

export default async function SettingsPage() {
  await requireUserPage(["ADMIN"]);
  const { t, settings } = await getI18n();
  const types = [
    { value: "SCHOOL", icon: <SchoolIcon />, on: "peer-checked:bg-butter-soft peer-checked:ring-butter" },
    { value: "COLLEGE", icon: <BuildingIcon />, on: "peer-checked:bg-sky-soft peer-checked:ring-sky" },
    { value: "UNIVERSITY", icon: <CapIcon />, on: "peer-checked:bg-mint-soft peer-checked:ring-mint" },
  ];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("nav.institution")} description={t("settings.subtitle")} />
      <Card>
        <CardHeader title={t("settings.profile")} />
        <ActionForm action={updateSettings} className="space-y-6 p-5">
          <Field label={t("settings.name")}>
            <Input name="institutionName" defaultValue={settings.institutionName} required maxLength={80} />
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{t("settings.type")}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {types.map((ty) => (
                <label key={ty.value} className="cursor-pointer">
                  <input type="radio" name="institutionType" value={ty.value} defaultChecked={settings.institutionType === ty.value} className="peer sr-only" />
                  <span className={`flex h-full flex-col gap-2 rounded-2xl bg-card p-4 ring-1 ring-line transition peer-checked:ring-2 peer-focus-visible:ring-2 ${ty.on}`}>
                    {ty.icon}
                    <span className="font-bold">{t(`inst.${ty.value}` as MessageKey)}</span>
                    <span className="text-xs text-muted">{t(`settings.${ty.value}` as MessageKey)}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">{t("settings.typeHint")}</p>
          </fieldset>
          <SubmitButton>{t("common.save")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
