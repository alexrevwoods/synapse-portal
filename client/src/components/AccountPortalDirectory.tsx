import { ChevronDown, CornerDownRight, Orbit } from "lucide-react";
import { Link } from "wouter";
import type { Region } from "./NetworkSurface";

export function AccountPortalDirectory({
  portals,
  current,
}: {
  portals: Region["accountPortals"];
  current: number;
}) {
  const main = portals.find(p => p.isMain);
  if (!main) return null;
  const isMain = main.id === current;
  const label = (
    <span className="flex min-h-11 min-w-0 items-center gap-1.5 text-xs font-bold text-cyan-200">
      <Orbit size={15} aria-hidden className="shrink-0" />
      <span className="shrink-0">Main Portal{!isMain && ":"}</span>
      {!isMain && <span className="break-all">@{main.username}</span>}
    </span>
  );
  if (portals.length === 1) return <div className="mt-1">{label}</div>;
  return (
    <div className="mt-3 grid max-w-xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-2xl border border-cyan-200/15 bg-cyan-300/[.04] px-3">
      {isMain ? (
        label
      ) : (
        <Link
          href={`/${main.username}`}
          className="flex min-h-11 min-w-0 flex-1 items-center hover:underline"
          aria-label={`Main Portal: @${main.username}`}
        >
          {label}
        </Link>
      )}
      <details className="group min-w-0 open:col-span-2 open:border-t open:border-white/10 open:pb-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-end gap-1.5 whitespace-nowrap text-[11px] font-bold text-slate-200 group-open:justify-between [&::-webkit-details-marker]:hidden">
          {portals.length} Portals{" "}
          <ChevronDown
            className="transition-transform group-open:rotate-180"
            size={15}
          />
        </summary>
        <p className="mb-2 text-xs leading-5 text-slate-400">
          One account manages these Portals. This does not verify the person or
          business behind them.
        </p>
        <nav
          aria-label="Portals on this account"
          className="max-h-64 space-y-1 overflow-y-auto overscroll-contain"
        >
          {portals.map(p => (
            <Link
              key={p.id}
              href={`/${p.username}`}
              aria-current={current === p.id ? "page" : undefined}
              className="flex min-h-12 items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/5 aria-[current=page]:bg-cyan-200/[.08]"
            >
              {p.avatarUrl ? (
                <img
                  loading="lazy"
                  className="size-8 shrink-0 rounded-xl object-cover"
                  src={p.avatarUrl}
                  alt=""
                />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-cyan-200/10 text-cyan-200">
                  {p.isMain ? (
                    <Orbit size={16} />
                  ) : (
                    <CornerDownRight size={16} />
                  )}
                </span>
              )}
              <span className="min-w-0 flex-1 text-xs">
                <b className="block truncate text-white">{p.displayName}</b>
                <span className="break-all text-slate-300">@{p.username}</span>
              </span>
              {p.isMain && (
                <span className="text-[10px] font-bold text-cyan-200">
                  Main
                </span>
              )}
              {current === p.id && (
                <span className="text-[10px] text-slate-400">Here</span>
              )}
            </Link>
          ))}
        </nav>
      </details>
    </div>
  );
}
