import { WHOAREWE_BRAND } from "@shared/brand";
import { cn } from "@/lib/utils";

type WhoAreWeMarkProps = {
  className?: string;
  /** Show the complete official wordmark. False shows the official icon only. */
  label?: boolean;
  /** Use the official logo-plus-tagline lockup where ample space is available. */
  tagline?: boolean;
};

export default function WhoAreWeMark({
  className,
  label = true,
  tagline = false,
}: WhoAreWeMarkProps) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2", className)}>
      <img
        src="/whoarewe.png"
        alt={label ? "" : WHOAREWE_BRAND.name}
        className="size-8 shrink-0"
      />
      {label && (
        <span className="flex flex-col">
          <span className="text-xl font-extrabold leading-tight tracking-[-.06em] text-white">
            Who
            <b className="bg-[var(--brand-gradient)] bg-clip-text text-transparent">
              Are
            </b>
            We
          </span>
          {tagline && (
            <span className="text-[8px] font-medium text-slate-300">
              {WHOAREWE_BRAND.tagline}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
