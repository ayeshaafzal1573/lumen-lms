import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

// Rounded stroke icons on a 24px grid, drawn inline so no icon library is needed.
function Icon({ d, className, ...props }: SVGProps<SVGSVGElement> & { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
      aria-hidden
      {...props}
    >
      <path d={d} />
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;
export const HomeIcon = (p: P) => <Icon {...p} d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />;
export const BookIcon = (p: P) => <Icon {...p} d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zm0 0A2 2 0 0 0 6 22h14" />;
export const CompassIcon = (p: P) => <Icon {...p} d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm3.5-12.5-2 5-5 2 2-5z" />;
export const CalendarIcon = (p: P) => <Icon {...p} d="M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />;
export const TableIcon = (p: P) => <Icon {...p} d="M4 5h16v14H4zM4 10h16M9 5v14m6-14v14" />;
export const BellIcon = (p: P) => <Icon {...p} d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16zm-8 4a2 2 0 0 0 4 0" />;
export const UserIcon = (p: P) => <Icon {...p} d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" />;
export const UsersIcon = (p: P) => <Icon {...p} d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 10a7 7 0 0 1 14 0m1-10a3 3 0 1 0 0-6m5 16a6 6 0 0 0-4-5.7" />;
export const ChalkIcon = (p: P) => <Icon {...p} d="M3 4h18v12H3zm5 16 4-4 4 4M7 8h6m-6 4h4" />;
export const AwardIcon = (p: P) => <Icon {...p} d="M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zm-3.5-1L7 22l5-3 5 3-1.5-8" />;
export const ShieldIcon = (p: P) => <Icon {...p} d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />;
export const CheckIcon = (p: P) => <Icon {...p} d="m5 12 5 5L20 7" />;
export const PlayIcon = (p: P) => <Icon {...p} d="M7 4v16l13-8z" />;
export const DocIcon = (p: P) => <Icon {...p} d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zm0 0v5h5M9 13h6m-6 4h6" />;
export const ClockIcon = (p: P) => <Icon {...p} d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4l3 2" />;
export const ChatIcon = (p: P) => <Icon {...p} d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />;
export const ChartIcon = (p: P) => <Icon {...p} d="M4 20V10m6 10V4m6 16v-7m4 7H2" />;
export const PlusIcon = (p: P) => <Icon {...p} d="M12 5v14M5 12h14" />;
export const LogoutIcon = (p: P) => <Icon {...p} d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4m-4 4h12" />;
export const AlertIcon = (p: P) => <Icon {...p} d="M12 9v4m0 4h.01M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />;
export const SparkIcon = (p: P) => <Icon {...p} d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z" />;
export const SunIcon = (p: P) => <Icon {...p} d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-14v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />;
export const MoonIcon = (p: P) => <Icon {...p} d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />;
export const MonitorIcon = (p: P) => <Icon {...p} d="M3 4h18v12H3zm5 17h8m-4-5v5" />;
export const GlobeIcon = (p: P) => <Icon {...p} d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" />;
export const SearchIcon = (p: P) => <Icon {...p} d="m21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z" />;
export const MenuIcon = (p: P) => <Icon {...p} d="M4 6h16M4 12h16M4 18h16" />;
export const ArrowRightIcon = ({ className, ...p }: P) => <Icon {...p} className={cn("rtl:-scale-x-100", className)} d="M5 12h14m-6-6 6 6-6 6" />;
export const ArrowLeftIcon = ({ className, ...p }: P) => <Icon {...p} className={cn("rtl:-scale-x-100", className)} d="M19 12H5m6 6-6-6 6-6" />;
export const ClipboardIcon = (p: P) => <Icon {...p} d="M9 4h6v3H9zM7 5H5v16h14V5h-2M9 13l2 2 4-4" />;
export const HeartIcon = (p: P) => <Icon {...p} d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />;
export const SettingsIcon = (p: P) => <Icon {...p} d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" />;
export const SchoolIcon = (p: P) => <Icon {...p} d="M3 21h18M5 21V10l7-5 7 5v11M10 21v-5h4v5M12 5V2l3 1.5L12 5" />;
export const BuildingIcon = (p: P) => <Icon {...p} d="M4 21V5l8-3 8 3v16M4 21h16M8 9h2m4 0h2M8 13h2m4 0h2M10 21v-4h4v4" />;
export const CapIcon = (p: P) => <Icon {...p} d="m2 9 10-5 10 5-10 5zm4 2v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5m4-2v6" />;
export const PhoneIcon = (p: P) => <Icon {...p} d="M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm4 17h2" />;
export const StarIcon = (p: P) => <Icon {...p} d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z" />;
export const DownloadIcon = (p: P) => <Icon {...p} d="M12 3v12m-5-5 5 5 5-5M4 21h16" />;
export const MapPinIcon = (p: P) => <Icon {...p} d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />;
export const LockIcon = (p: P) => <Icon {...p} d="M6 11h12v10H6zm2 0V7a4 4 0 0 1 8 0v4" />;
export const GridIcon = (p: P) => <Icon {...p} d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" />;

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-ink", className)}>
      <span className="relative inline-flex size-9 items-center justify-center overflow-hidden rounded-xl bg-mint shadow-card">
        <span className="absolute -end-2 -top-2 size-6 rounded-full bg-butter" />
        <span className="absolute -bottom-3 -start-2 size-6 rounded-full bg-sky" />
        <svg viewBox="0 0 24 24" className="relative size-5 text-on-mint" fill="currentColor" aria-hidden>
          <path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2zm-3 18h6v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z" />
        </svg>
      </span>
      {!compact && <span>Lumen</span>}
    </span>
  );
}
