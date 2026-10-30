import Image from "next/image";
import type { ReactNode } from "react";
import { IMAGES } from "@/lib/images";

/** Split-screen frame for sign-in and sign-up: form on one side, photography on the other. */
export function AuthShell({ children, quote, caption }: { children: ReactNode; quote: string; caption: string }) {
  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md">{children}</div>
      <div className="relative hidden h-[640px] overflow-hidden rounded-[2.5rem] shadow-float lg:block">
        <Image src={IMAGES.library} alt="" fill sizes="560px" className="object-cover" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-8 bottom-8 rounded-3xl bg-white/15 p-6 text-white backdrop-blur-md">
          <p className="font-display text-xl leading-snug font-bold">“{quote}”</p>
          <p className="mt-3 text-sm text-white/80">{caption}</p>
        </div>
      </div>
    </div>
  );
}
