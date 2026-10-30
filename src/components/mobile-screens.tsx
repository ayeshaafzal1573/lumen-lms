import Image from "next/image";
import type { T } from "@/lib/i18n/server";
import { IMAGES, PORTRAITS } from "@/lib/images";
import { Ring } from "@/components/ui";
import { BellIcon, CheckIcon, PlayIcon } from "@/components/icons";

/* Static, miniature renderings of real Lumen screens for the phone mockups on the landing page. */

export function PhoneHome({ t }: { t: T }) {
  return (
    <div className="space-y-3 text-[11px]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Image src={PORTRAITS.sara} alt="" width={28} height={28} className="rounded-full" />
          <div>
            <div className="text-[9px] text-muted">{t("mock.greeting")}</div>
            <div className="font-bold">Sara</div>
          </div>
        </div>
        <span className="flex size-7 items-center justify-center rounded-full bg-card shadow-card"><BellIcon className="size-3.5" /></span>
      </div>
      <div className="overflow-hidden rounded-2xl bg-card shadow-card">
        <div className="relative h-20">
          <Image src={IMAGES.coding} alt="" fill sizes="220px" className="object-cover" />
        </div>
        <div className="p-2.5">
          <div className="text-[9px] font-bold text-mint-ink uppercase">{t("dash.continue")}</div>
          <div className="font-bold">Loops: for and while</div>
          <div className="mt-1.5 h-1.5 rounded-full bg-soft"><div className="h-full w-3/5 rounded-full bg-mint" /></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-mint-soft p-2.5"><div className="text-[9px] text-mint-ink">{t("mock.attendance")}</div><div className="text-lg font-extrabold">96%</div></div>
        <div className="rounded-2xl bg-butter-soft p-2.5"><div className="text-[9px] text-butter-ink">{t("mock.grade")}</div><div className="text-lg font-extrabold">A−</div></div>
      </div>
      <div className="rounded-2xl bg-card p-2.5 shadow-card">
        <div className="mb-1.5 font-bold">{t("mock.dueSoon")}</div>
        {["Lab 2 — Grade calculator", "Big-O quiz"].map((x, i) => (
          <div key={x} className="flex items-center gap-2 py-1">
            <span className={`size-2 rounded-full ${i ? "bg-lilac" : "bg-sky"}`} />
            <span className="flex-1 truncate">{x}</span>
            <span className="rounded-full bg-butter-soft px-1.5 text-[9px] text-butter-ink">{i ? "2d" : "3d"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PhoneTimetable({ t }: { t: T }) {
  const rows = [
    ["08:30", "CS101", "Python", "bg-mint-soft text-mint-ink", "Lab 2"],
    ["10:00", "DS201", "Algorithms", "bg-sky-soft text-sky-ink", "Hall B"],
    ["12:30", "UX110", "UX Design", "bg-peach-soft text-peach-ink", "Studio"],
    ["14:00", "BA230", "SQL", "bg-butter-soft text-butter-ink", "Room 12"],
  ];
  return (
    <div className="space-y-3 text-[11px]">
      <div className="font-display text-base font-extrabold">{t("nav.timetable")}</div>
      <div className="flex gap-1">
        {["M", "T", "W", "T", "F"].map((d, i) => (
          <span key={i} className={`flex h-9 flex-1 flex-col items-center justify-center rounded-xl text-[10px] font-bold ${i === 1 ? "bg-mint text-on-mint" : "bg-card text-muted"}`}>
            {d}
            <span className="text-[9px] font-normal">{12 + i}</span>
          </span>
        ))}
      </div>
      {rows.map(([time, code, name, tone, room]) => (
        <div key={code} className="flex gap-2">
          <span className="w-9 pt-1 text-[9px] text-muted">{time}</span>
          <div className={`flex-1 rounded-xl p-2 ${tone}`}>
            <div className="font-bold">{name}</div>
            <div className="text-[9px] opacity-80">{code} · {room}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function PhoneParent({ t }: { t: T }) {
  return (
    <div className="space-y-3 text-[11px]">
      <div className="font-display text-base font-extrabold">{t("mock.childReport")}</div>
      <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-card">
        <Image src={PORTRAITS.sara} alt="" width={40} height={40} className="rounded-full" />
        <div className="flex-1">
          <div className="font-bold">Sara Ahmed</div>
          <div className="text-[9px] text-muted">Grade 10 · Section B</div>
        </div>
      </div>
      <div className="flex items-center justify-around rounded-2xl bg-card p-3 shadow-card">
        <div className="text-center"><Ring value={96} size={52} /><div className="mt-1 text-[9px] text-muted">{t("mock.attendance")}</div></div>
        <div className="text-center"><Ring value={88} size={52} tone="sky" /><div className="mt-1 text-[9px] text-muted">{t("mock.grade")}</div></div>
        <div className="text-center"><Ring value={64} size={52} tone="butter" /><div className="mt-1 text-[9px] text-muted">{t("mock.progress")}</div></div>
      </div>
      <div className="space-y-1.5 rounded-2xl bg-card p-3 shadow-card">
        {[
          ["Science quiz", "92%"],
          ["English essay", "A"],
          ["Maths homework", "18/20"],
        ].map(([a, b]) => (
          <div key={a} className="flex items-center gap-2">
            <span className="flex size-5 items-center justify-center rounded-full bg-mint-soft text-mint-ink"><CheckIcon className="size-3" /></span>
            <span className="flex-1">{a}</span>
            <span className="font-bold">{b}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-lilac-soft p-2.5 text-lilac-ink">
        <PlayIcon className="size-3.5" /> {t("mock.ptm")}
      </div>
    </div>
  );
}
