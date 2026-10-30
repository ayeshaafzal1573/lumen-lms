import type { Metadata } from "next";
import Link from "next/link";
import { register } from "@/actions/auth";
import { getI18n } from "@/lib/i18n/server";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/form";
import { Field, Input } from "@/components/ui";
import { ChalkIcon, HeartIcon, BookIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  const { t } = await getI18n();
  const roles = [
    { value: "STUDENT", label: t("auth.iLearn"), icon: <BookIcon />, tone: "peer-checked:bg-mint-soft peer-checked:ring-mint" },
    { value: "INSTRUCTOR", label: t("auth.iTeach"), icon: <ChalkIcon />, tone: "peer-checked:bg-sky-soft peer-checked:ring-sky" },
    { value: "PARENT", label: t("auth.iParent"), icon: <HeartIcon />, tone: "peer-checked:bg-butter-soft peer-checked:ring-butter" },
  ];
  return (
    <AuthShell quote={t("auth.quote2")} caption={t("auth.quoteBy2")}>
      <h1 className="font-display text-3xl font-extrabold">{t("auth.createTitle")}</h1>
      <p className="mt-2 text-muted">{t("auth.createSub")}</p>
      <ActionForm action={register} className="mt-8 space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t("auth.iAm")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {roles.map((r, i) => (
              <label key={r.value} className="cursor-pointer">
                <input type="radio" name="role" value={r.value} defaultChecked={i === 0} className="peer sr-only" />
                <span className={`flex flex-col items-center gap-1.5 rounded-2xl bg-card p-3 text-center text-xs font-bold ring-1 ring-line transition peer-focus-visible:ring-2 ${r.tone}`}>
                  {r.icon}
                  {r.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t("auth.fullName")}>
          <Input name="name" autoComplete="name" required />
        </Field>
        <Field label={t("auth.email")}>
          <Input name="email" type="email" autoComplete="email" required dir="ltr" />
        </Field>
        <Field label={t("auth.password")} hint={t("auth.passwordHint")}>
          <Input name="password" type="password" autoComplete="new-password" minLength={8} required dir="ltr" />
        </Field>
        <SubmitButton className="w-full" size="lg" pending={t("auth.creating")}>{t("auth.createAccount")}</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-bold text-mint-ink hover:underline">
          {t("auth.signIn")}
        </Link>
      </p>
    </AuthShell>
  );
}
