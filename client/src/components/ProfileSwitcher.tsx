import { ChevronDown, Plus, SwitchCamera } from "lucide-react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { setActiveProfileId } from "./active-profile";

export default function ProfileSwitcher({
  activeProfileId,
  destination,
  onChange,
}: {
  activeProfileId: number;
  destination?: (profileId: number) => string;
  onChange?: (profileId: number) => void;
}) {
  const profiles = trpc.profile.my.useQuery();
  const capacity = trpc.profile.capacity.useQuery();
  const [, navigate] = useLocation();
  if (profiles.isLoading)
    return (
      <span role="status" className="text-xs text-slate-400">
        Loading identities…
      </span>
    );
  if (profiles.isError)
    return (
      <button
        type="button"
        onClick={() => profiles.refetch()}
        className="secondary-button !text-xs"
      >
        Retry identities
      </button>
    );
  const list = profiles.data ?? [];
  const mainPortal = list[0];
  return (
    <div className="flex min-w-0 items-center gap-2">
      {list.length > 0 && (
        <div className="relative min-w-0 flex-1">
          <SwitchCamera
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cyan-200"
            size={14}
          />
          <select
            aria-label="Active identity"
            title={`@${mainPortal.username} is your permanent Main Portal. Other identities are automatically linked.`}
            value={
              list.some(profile => profile.id === activeProfileId)
                ? activeProfileId
                : list[0].id
            }
            onChange={event => {
              const id = Number(event.target.value);
              if (!list.some(profile => profile.id === id)) return;
              setActiveProfileId(id);
              onChange?.(id);
              if (destination) navigate(destination(id));
            }}
            className="h-11 w-full min-w-0 max-w-[12rem] sm:max-w-72 appearance-none rounded-xl border border-white/[.1] bg-slate-950/70 pl-9 pr-8 text-xs font-bold text-slate-200 outline-none transition focus:border-cyan-200/50"
          >
            {list.map(profile => (
              <option key={profile.id} value={profile.id}>
                {profile.id === mainPortal.id ? "Main Portal" : "Linked"} ·{" "}
                {profile.displayName} · @{profile.username}
                {profile.isPublished ? "" : " · Draft"}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500"
            size={13}
          />
        </div>
      )}
      {capacity.data?.canCreate && (
        <Link
          href={list.length ? "/onboarding?additional=1" : "/onboarding"}
          aria-label={
            list.length ? "Create a linked Portal" : "Create your Main Portal"
          }
          title={
            list.length
              ? "New identity · automatically linked to Main Portal"
              : "Create your Main Portal for a public identity"
          }
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/[.1] text-slate-300 transition hover:border-cyan-200/35 hover:text-cyan-100"
        >
          <Plus size={16} />
        </Link>
      )}
    </div>
  );
}
