import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Compass,
  LayoutGrid,
  Search,
  Signal,
  UsersRound,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import ProfileBadgeStrip, {
  type ProfileBadge,
} from "@/components/ProfileBadgeStrip";
import SocialSignalCard, {
  type SignalEntry,
} from "@/components/SocialSignalCard";
import WhoAreWeMark from "@/components/WhoAreWeMark";
import FollowSuggestions from "@/components/FollowSuggestions";
import DiscoveryTopics from "@/components/DiscoveryTopics";
import MemberNavigation from "@/components/MemberNavigation";
import { useActiveProfile } from "@/components/active-profile";

const types = [
  "all",
  "personal",
  "creator",
  "business",
  "organization",
  "project",
] as const;
type ProfileType = (typeof types)[number];
function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();
}

export default function Discover() {
  const { isAuthenticated } = useAuth();
  const profiles = trpc.profile.my.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const [tab, setTab] = useState<"portals" | "signals">("portals");
  const [query, setQuery] = useState("");
  const [profileType, setProfileType] = useState<ProfileType>("all");
  const [activeProfile] = useActiveProfile(profiles.data);
  const activeProfileId = activeProfile?.isPublished
    ? activeProfile.id
    : undefined;
  const input = useMemo(
    () => ({
      query: query.trim().replace(/^@/, "") || undefined,
      profileType,
      currentProfileId: activeProfile?.id,
    }),
    [query, profileType, activeProfile?.id]
  );
  const portals = trpc.social.discover.useQuery(input, {
    enabled: tab === "portals",
  });
  const signals = trpc.social.discoverFeed.useQuery(input, {
    enabled: tab === "signals",
  });
  const current = tab === "portals" ? portals : signals;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080B14] text-white">
      <div className="grid-noise" />
      {isAuthenticated ? (
        <MemberNavigation activeProfile={activeProfile} />
      ) : (
        <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#080B14]/90 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <Link
              href="/discover"
              className="flex items-center gap-2.5"
              aria-label="WhoAreWe Discover"
            >
              <WhoAreWeMark label={false} />
              <span className="font-display hidden text-sm font-semibold text-white sm:block">
                WhoAreWe
              </span>
              <span className="h-5 w-px bg-white/10" />
              <span className="font-display text-sm font-semibold text-white md:hidden">
                Discover
              </span>
            </Link>
            <nav className="hidden items-center gap-6 text-xs font-bold text-slate-400 md:flex">
              {isAuthenticated ? (
                <>
                  <Link href="/discover" className="text-cyan-100">
                    Discover
                  </Link>
                  <Link href="/feed" className="transition hover:text-cyan-100">
                    Timeline
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/discover" className="text-cyan-100">
                    Discover
                  </Link>
                  <Link
                    href="/onboarding"
                    className="transition hover:text-cyan-100"
                  >
                    Build a Portal
                  </Link>
                </>
              )}
            </nav>
            <Link
              href="/access?next=/discover"
              className="min-h-11 inline-flex items-center text-xs font-bold text-slate-300"
            >
              Sign in
            </Link>
            <Link
              href={isAuthenticated ? "/account" : "/join"}
              className="secondary-button !rounded-full !px-4 !py-2.5 !text-xs"
            >
              {isAuthenticated ? "My Space" : "Join free"}
            </Link>
          </div>
        </header>
      )}
      <section className="relative border-b border-white/[.07] bg-[radial-gradient(circle_at_80%_0%,rgba(104,94,255,.16),transparent_28%),linear-gradient(145deg,rgba(10,22,42,.75),rgba(7,11,20,.35))]">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          <span className="eyebrow">
            <Compass size={12} /> Public network
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-[-.05em] sm:text-5xl">
            Discover Portals &amp; Signals
          </h1>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/[.09] bg-slate-950/30 p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative block min-w-0 flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                aria-label="Search Portals and Signals"
                maxLength={48}
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search by name or @handle"
                className="h-11 w-full rounded-xl border border-white/[.1] bg-[#08101A]/70 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-200/45"
              />
            </label>
            <select
              aria-label="Filter by identity type"
              value={profileType}
              onChange={event =>
                setProfileType(event.target.value as ProfileType)
              }
              className="h-11 rounded-xl border border-white/[.1] bg-[#08101A]/70 px-3 text-xs font-bold capitalize text-slate-300 outline-none focus:border-cyan-200/45"
            >
              {types.map(type => (
                <option key={type} value={type}>
                  {type === "all"
                    ? "All identities"
                    : type === "organization"
                      ? "Community"
                      : type}
                </option>
              ))}
            </select>
            <div className="flex rounded-xl border border-white/[.09] bg-white/[.025] p-1">
              <button
                type="button"
                onClick={() => setTab("portals")}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${tab === "portals" ? "bg-cyan-300/[.11] text-cyan-100" : "text-slate-500 hover:text-slate-300"}`}
              >
                <LayoutGrid size={14} /> Portals
              </button>
              <button
                type="button"
                onClick={() => setTab("signals")}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${tab === "signals" ? "bg-violet-300/[.12] text-violet-100" : "text-slate-500 hover:text-slate-300"}`}
              >
                <Signal size={14} /> Signals
              </button>
            </div>
          </div>
        </div>
        {isAuthenticated && activeProfile && !activeProfile.isPublished && (
          <p className="mt-5 rounded-xl border border-violet-300/20 bg-violet-300/5 p-4 text-xs leading-5 text-slate-300">
            You’re exploring as {activeProfile.displayName}, a draft identity.
            Publish it to follow and participate, or choose a published identity
            above.
          </p>
        )}
        <FollowSuggestions
          profileId={activeProfileId}
          profileName={activeProfile?.displayName}
        />
        <details className="mt-4">
          <summary className="cursor-pointer pb-3 text-sm font-semibold text-cyan-200">
            Browse topics
          </summary>
          <DiscoveryTopics />
        </details>
        <div className="mt-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-2xl font-semibold tracking-[-.05em] text-white">
                {tab === "portals" ? "Explore Portals" : "Recent Signals"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {current.isError
                  ? "Unable to load the network"
                  : current.isLoading
                    ? "Looking through the network…"
                    : `${current.data?.length ?? 0} ${tab === "portals" ? "published identities" : "public updates"}`}
              </p>
            </div>
            <span className="hidden items-center gap-2 text-xs font-bold text-slate-500 sm:flex">
              <UsersRound size={15} /> Public by design
            </span>
          </div>
          {current.isError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-white/10 p-5 text-sm text-slate-300"
            >
              Couldn’t load results.
              <button
                type="button"
                onClick={() => current.refetch()}
                className="secondary-button ml-3 !text-xs"
              >
                Try again
              </button>
            </div>
          )}
          {tab === "portals" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {portals.data?.map(portal => (
                <Link
                  key={portal.id}
                  href={`/${portal.username}`}
                  className="group motion-reduce:transform-none motion-reduce:transition-none rounded-2xl border border-white/[.08] bg-[linear-gradient(145deg,rgba(18,29,51,.68),rgba(8,12,23,.68))] p-5 transition hover:-translate-y-0.5 hover:border-cyan-200/30 hover:bg-cyan-300/[.035]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-cyan-200/20 bg-gradient-to-br from-cyan-100 via-sky-300 to-violet-400 text-xs font-extrabold text-[#08101A]">
                      {portal.avatarUrl ? (
                        <img
                          src={portal.avatarUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initials(portal.displayName)
                      )}
                    </span>
                    <span className="rounded-full border border-white/[.08] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.11em] text-slate-500">
                      {portal.type}
                    </span>
                  </div>
                  <p className="font-display mt-5 text-lg font-semibold tracking-[-.035em] text-white">
                    {portal.displayName}
                  </p>
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    @{portal.username}
                    {portal.location ? ` · ${portal.location}` : ""}
                  </p>
                  <div className="mt-3">
                    <ProfileBadgeStrip
                      badges={portal.badges as ProfileBadge[]}
                      compact
                    />
                  </div>
                  <p className="mt-4 min-h-10 text-xs leading-5 text-slate-400">
                    {portal.bio || "A published identity ready to be explored."}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-100 transition group-hover:gap-2.5">
                    Explore Portal <ArrowRight size={14} />
                  </span>
                </Link>
              ))}
              {!portals.isLoading &&
                !portals.isError &&
                !portals.data?.length && (
                  <div className="rounded-2xl border border-dashed border-white/[.13] p-10 text-center sm:col-span-2 xl:col-span-3">
                    <Compass className="mx-auto text-slate-600" size={26} />
                    <p className="mt-3 text-sm font-bold text-slate-300">
                      No Portals match that search.
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Try another name, handle, or identity type.
                    </p>
                  </div>
                )}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-4">
              {signals.data?.map(entry => (
                <SocialSignalCard
                  key={entry.signal.id}
                  entry={entry as SignalEntry}
                  activeProfileId={activeProfileId}
                  onRefresh={() => signals.refetch()}
                />
              ))}
              {!signals.isLoading &&
                !signals.isError &&
                !signals.data?.length && (
                  <div className="rounded-2xl border border-dashed border-white/[.13] p-10 text-center">
                    <Signal className="mx-auto text-slate-600" size={26} />
                    <p className="mt-3 text-sm font-bold text-slate-300">
                      No public Signals match that search.
                    </p>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Try a broader query or explore published Portals instead.
                    </p>
                  </div>
                )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
