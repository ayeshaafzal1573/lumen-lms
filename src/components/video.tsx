"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Click-to-load video: shows the thumbnail and only loads the heavy YouTube/Vimeo iframe
 * when the learner presses play, which keeps lesson pages fast.
 */
export function LiteVideo({ embedUrl, title, thumbnail, className }: { embedUrl: string; title: string; thumbnail?: string | null; className?: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-black", className)}>
      {playing ? (
        <iframe
          src={`${embedUrl}${embedUrl.includes("?") ? "&" : "?"}autoplay=1`}
          title={title}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0" aria-label={`Play: ${title}`}>
          {thumbnail && <Image src={thumbnail} alt="" fill sizes="(max-width: 1024px) 100vw, 800px" className="object-cover opacity-90 transition group-hover:scale-[1.02] group-hover:opacity-100" />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          <span className="absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-mint text-on-mint shadow-float transition group-hover:scale-110 sm:size-20">
            <svg viewBox="0 0 24 24" className="ms-1 size-7 sm:size-8" fill="currentColor" aria-hidden>
              <path d="M7 4v16l13-8z" />
            </svg>
          </span>
          <span className="absolute start-4 bottom-4 max-w-[80%] truncate text-start text-sm font-semibold text-white">{title}</span>
        </button>
      )}
    </div>
  );
}
