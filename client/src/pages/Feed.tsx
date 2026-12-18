import { Link } from "wouter";
import { Compass, Network, Rss, Send } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import NeuralAccessLogin from "@/components/ui/neural-access-login";
import SocialSignalCard from "@/components/SocialSignalCard";
import { trpc } from "@/lib/trpc";
import MemberNavigation from "@/components/MemberNavigation";
import PortalLinkActions from "@/components/PortalLinkActions";
import { useActiveProfile } from "@/components/active-profile";

export default function Feed() {
  const { isAuthenticated, loading } = useAuth();
  const profiles = trpc.profile.my.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const [activeProfile, selectProfile] = useActiveProfile(profiles.data);
  const timeline = trpc.social.timeline.useQuery(
    { profileId: activeProfile?.id || 0 },
    { enabled: Boolean(activeProfile?.isPublished) }
  );
  const commentUnread = trpc.social.commentUnread.useQuery(
    { profileId: activeProfile?.id || 0 },
    { enabled: Boolean(activeProfile?.isPublished) }
  );

  if (loading) return <main className="min-h-screen bg-[#080B14]" />;
  if (!isAuthenticated) return <NeuralAccessLogin nextPath="/feed" />;
  return (
    <main className="min-h-screen bg-[#080B14] text-white">
      <MemberNavigation activeProfile={activeProfile}>
        {commentUnread.data?.count ? (
          <span
            aria-label={`${commentUnread.data.count} unread comments`}
            className="rounded-full bg-violet-500/20 px-2 py-1 text-xs font-bold text-violet-100"
          >
            {commentUnread.data.count > 9 ? "9+" : commentUnread.data.count}
          </span>
        ) : null}
      </MemberNavigation>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
        <span className="eyebrow">
          <Rss size={12} /> Your Timeline
        </span>
        <h1 className="font-display mt-5 text-3xl font-semibold tracking-[-.055em]">
          Signals from the people and Portals you chose.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
          A chronological view of public updates from your selected Profile,
          accepted Connections, and Profiles you follow. There are no
          recommended posts in this feed.
        </p>
        {profiles.isLoading ? (
          <p className="mt-8 text-sm font-bold text-slate-500">
            Loading your Profiles…
          </p>
        ) : profiles.isError ? (
          <div role="alert" className="mt-8 text-slate-300">
            Couldn’t load your identities.
            <button
              onClick={() => profiles.refetch()}
              className="secondary-button ml-3"
            >
              Try again
            </button>
          </div>
        ) : !profiles.data?.length ? (
          <div className="mt-8 rounded-2xl border border-dashed border-white/[.12] p-8 text-center">
            <Network className="mx-auto text-slate-600" />
            <p className="mt-3 text-sm font-bold text-slate-300">
              Create a Profile to start a following feed.
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Your published Profile chooses which follows and Connections shape
              this feed.
            </p>
            <Link
              href="/onboarding"
              className="primary-button mt-5 !px-3 !py-2.5 !text-xs"
            >
              Create a Profile
            </Link>
          </div>
        ) : !activeProfile?.isPublished ? (
          <div className="mt-8 rounded-2xl border border-dashed border-white/[.12] p-8 text-center">
            <Rss className="mx-auto text-slate-600" />
            <p className="mt-3 text-sm font-bold text-slate-300">
              Publish a Portal to activate your feed.
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Publication protects the Network by ensuring every active Profile
              has a clear public context.
            </p>
            <Link
              href={`/builder/${activeProfile?.id ?? profiles.data[0]?.id}`}
              className="primary-button mt-5 !px-3 !py-2.5 !text-xs"
            >
              Open Builder
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-y border-white/[.08] py-4">
              <div>
                <p className="text-xs font-bold text-slate-300">
                  Viewing as {activeProfile.displayName}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[.11em] text-slate-600">
                  @{activeProfile.username}
                </p>
              </div>
              {profiles.data.length > 1 && (
                <select
                  value={activeProfile.id}
                  aria-label="Timeline identity"
                  onChange={event => selectProfile(Number(event.target.value))}
                  className="h-9 rounded-lg border border-white/10 bg-slate-950/50 px-3 text-xs font-bold text-white outline-none"
                >
                  {profiles.data.map(profile => (
                    <option key={profile.id} value={profile.id}>
                      {profile.displayName}
                      {profile.isPublished ? "" : " · Draft"}
                    </option>
                  ))}
                </select>
              )}
              <Link
                href={`/signals/${activeProfile.id}`}
                className="secondary-button !px-3 !py-2.5 !text-xs"
              >
                <Send size={14} /> Publish
              </Link>
            </div>
            <div className="mt-4">
              <PortalLinkActions portal={activeProfile} />
            </div>
            <div className="mt-7 space-y-4">
              {timeline.isLoading ? (
                <p className="text-sm font-bold text-slate-500">
                  Loading Signals…
                </p>
              ) : (
                timeline.data?.map(entry => (
                  <SocialSignalCard
                    key={entry.signal.id}
                    entry={entry}
                    activeProfileId={activeProfile.id}
                    onRefresh={() => timeline.refetch()}
                  />
                ))
              )}
              {timeline.isError && (
                <div
                  role="alert"
                  className="rounded-xl border border-white/10 p-5 text-sm text-slate-300"
                >
                  Couldn’t load Signals.
                  <button
                    onClick={() => timeline.refetch()}
                    className="secondary-button ml-3"
                  >
                    Try again
                  </button>
                </div>
              )}
              {!timeline.isLoading &&
                !timeline.isError &&
                !timeline.data?.length && (
                  <div className="rounded-2xl border border-dashed border-white/[.12] p-10 text-center">
                    <Network className="mx-auto text-slate-600" size={28} />
                    <p className="mt-4 text-sm font-bold text-slate-300">
                      Your feed is forming.
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-600">
                      Follow a public Profile or accept a Connection, then their
                      new Signals will appear here chronologically.
                    </p>
                    <Link
                      href="/discover"
                      className="secondary-button mt-5 !px-3 !py-2.5 !text-xs"
                    >
                      <Compass size={14} /> Explore Discover
                    </Link>
                  </div>
                )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
