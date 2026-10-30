import Image from "next/image";
import { getI18n } from "@/lib/i18n/server";
import { IMAGES } from "@/lib/images";
import { LinkButton } from "@/components/ui";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center px-4 text-center">
      <div className="relative size-40 overflow-hidden rounded-full ring-8 ring-mint-soft">
        <Image src={IMAGES.libraryAisle} alt="" fill sizes="160px" className="object-cover" />
      </div>
      <p className="mt-6 font-display text-6xl font-extrabold text-mint-ink">404</p>
      <h1 className="mt-2 font-display text-xl font-bold">{t("nf.title")}</h1>
      <p className="mt-1 text-muted">{t("nf.body")}</p>
      <LinkButton href="/dashboard" className="mt-6">{t("nf.back")}</LinkButton>
    </div>
  );
}
