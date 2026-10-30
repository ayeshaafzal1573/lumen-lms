import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { demoLogin, login } from "@/actions/auth";
import { getI18n } from "@/lib/i18n/server";
import { PORTRAITS } from "@/lib/images";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/form";
import { Field, Input } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "" } = await searchParams;
  const { t } = await getI18n();
  const demo = [
    { email: "student@lumen.demo", label: t("role.STUDENT"), who: "Sara Ahmed", img: PORTRAITS.sara, tone: "bg-mint-soft" },
    { email: "instructor@lumen.demo", label: t("role.INSTRUCTOR"), who: "Dr. Omar Khan", img: PORTRAITS.omar, tone: "bg-sky-soft" },
    { email: "parent@lumen.demo", label: t("role.PARENT"), who: "Mr. Tariq Ahmed", img: PORTRAITS.parent, tone: "bg-butter-soft" },
    { email: "admin@lumen.demo", label: t("role.ADMIN"), who: "Ayesha Malik", img: PORTRAITS.admin, tone: "bg-lilac-soft" },
  ];
  return (
    <AuthShell quote={t("auth.quote")} caption={t("auth.quoteBy")}>
      <h1 className="font-display text-3xl font-extrabold">{t("auth.welcome")}</h1>
      <p className="mt-2 text-muted">{t("auth.welcomeSub")}</p>

      <div className="mt-8">
        <p className="mb-3 text-sm font-bold">{t("auth.demoTitle")}</p>
        <div className="grid grid-cols-2 gap-2.5">
          {demo.map((d) => (
            <form key={d.email} action={demoLogin}>
              <input type="hidden" name="email" value={d.email} />
              <button className={`flex w-full items-center gap-3 rounded-2xl p-3 text-start transition hover:-translate-y-0.5 hover:shadow-card ${d.tone}`}>
                <Image src={d.img} alt="" width={40} height={40} className="size-10 rounded-full object-cover ring-2 ring-card" />
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">{d.label}</span>
                  <span className="block truncate text-xs text-muted">{d.who}</span>
                </span>
              </button>
            </form>
          ))}
        </div>
      </div>

      <div className="my-7 flex items-center gap-3 text-xs text-faint">
        <span className="h-px flex-1 bg-line" /> {t("auth.orEmail")} <span className="h-px flex-1 bg-line" />
      </div>

      <ActionForm action={login} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <Field label={t("auth.email")}>
          <Input name="email" type="email" autoComplete="email" required dir="ltr" />
        </Field>
        <Field label={t("auth.password")} hint={t("auth.demoPassword")}>
          <Input name="password" type="password" autoComplete="current-password" required dir="ltr" />
        </Field>
        <SubmitButton className="w-full" size="lg" pending={t("auth.signingIn")}>{t("auth.signIn")}</SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.newHere")}{" "}
        <Link href="/register" className="font-bold text-mint-ink hover:underline">
          {t("auth.createAccount")}
        </Link>
      </p>
    </AuthShell>
  );
}
