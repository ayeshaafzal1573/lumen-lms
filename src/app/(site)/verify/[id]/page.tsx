import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";
import { PrintButton } from "@/components/print-button";
import { Logo, AwardIcon, CheckIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Certificate" };

export default async function VerifyCertificate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t, fmt, settings } = await getI18n();
  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: { user: { select: { name: true } }, course: { include: { instructor: { select: { name: true } } } } },
  });
  if (!enrollment?.completedAt) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mint-soft px-5 py-4 text-sm font-semibold text-mint-ink">
        <span className="flex items-center gap-2"><CheckIcon className="size-4" /> {t("cert.verified")} · {enrollment.id}</span>
        <PrintButton label={t("cert.print")} />
      </div>
      <div className="relative aspect-[1.414] w-full overflow-hidden rounded-3xl bg-white p-6 text-center text-[#1d2a33] shadow-float sm:p-12">
        <div className="absolute -top-16 -start-16 size-56 rounded-full bg-[#e2f6ea]" />
        <div className="absolute -end-20 -bottom-20 size-64 rounded-full bg-[#fff6d8]" />
        <div className="absolute end-10 top-10 size-24 rounded-full bg-[#e3f1fc]" />
        <div className="absolute inset-4 rounded-2xl border-2 border-[#8edbb5]/60 sm:inset-6" />
        <div className="relative flex h-full flex-col items-center justify-between py-2">
          <div className="flex flex-col items-center gap-1">
            <Logo className="text-[#1d2a33]" />
            <span className="text-xs text-[#5f6f78]">{settings.institutionName}</span>
          </div>
          <div>
            <p className="text-[10px] font-bold tracking-[0.35em] text-[#5f6f78] uppercase sm:text-xs">{t("cert.title")}</p>
            <p className="mt-3 text-sm text-[#5f6f78] sm:mt-6">{t("cert.certifies")}</p>
            <p className="mt-2 font-display text-3xl font-extrabold sm:text-5xl">{enrollment.user.name}</p>
            <p className="mt-3 text-sm text-[#5f6f78] sm:mt-4">{t("cert.completed")}</p>
            <p className="mt-2 font-display text-lg font-bold text-[#1f6b4a] sm:text-2xl">{enrollment.course.title}</p>
          </div>
          <div className="grid w-full max-w-xl grid-cols-3 items-end gap-4 text-[10px] text-[#5f6f78] sm:text-sm">
            <div>
              <div className="border-t border-[#c9d3cc] pt-2 font-bold text-[#1d2a33]">{enrollment.course.instructor.name}</div>
              {t("role.INSTRUCTOR")}
            </div>
            <div className="flex justify-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-[#ffe28a] text-[#8a5d00] shadow-md sm:size-20">
                <AwardIcon className="size-7 sm:size-9" />
              </span>
            </div>
            <div>
              <div className="border-t border-[#c9d3cc] pt-2 font-bold text-[#1d2a33]">{fmt.date(enrollment.completedAt)}</div>
              {t("cert.issued")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
