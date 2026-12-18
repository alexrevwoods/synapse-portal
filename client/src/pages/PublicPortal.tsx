import { AccountPortalDirectory } from "@/components/AccountPortalDirectory";
import PortalShare from "@/components/PortalShare";
import { useActiveProfile } from "@/components/active-profile";
import { useEffect, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import {
  ArrowLeft,
  Eye,
  Network,
  Radio,
  Search,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { resolveSkin } from "@/lib/skins";
import LivePortalGraph from "@/components/LivePortalGraph";

import ProfileSafetyControls from "@/components/ProfileSafetyControls";
import PublicSignalFeed from "@/components/PublicSignalFeed";
import WhoAreWeMark from "@/components/WhoAreWeMark";

import ProfileBadgeStrip from "@/components/ProfileBadgeStrip";

import { useDocumentTitle } from "@/components/Head";

const portalTabs = [
  { id: "overview", label: "Overview" },
  { id: "signals", label: "Signals" },
  { id: "connections", label: "Connections" },
] as const;
type PortalTab = (typeof portalTabs)[number]["id"];
function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();
}
function displayType(value: string) {
  return value === "personal"
    ? "Person"
    : value === "organization"
      ? "Community"
      : value.charAt(0).toUpperCase() + value.slice(1);
}

export default function PublicPortal() {
  const [, params] = useRoute("/:username");
  const username = (params?.username || "").toLowerCase();
  const [locationPath, navigate] = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const portal = trpc.portal.getPublic.useQuery({ username });
  const myProfiles = trpc.profile.my.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const [viewer, setViewerProfileId] = useActiveProfile(myProfiles.data);
  const [mode, setMode] = useState<"map" | "links">("map");

  const [activeTab, setActiveTab] = useState<PortalTab>("overview");
  const sourceProfileId = viewer?.id;
  const ownedPortalId =
    portal.data?.profile.id &&
    myProfiles.data?.some(
      item => Number(item.id) === Number(portal.data?.profile.id)
    )
      ? Number(portal.data.profile.id)
      : undefined;
  const relationshipState = trpc.relationships.state.useQuery(
    { sourceProfileId: sourceProfileId || 0, targetUsername: username },
    {
      enabled:
        isAuthenticated &&
        Boolean(sourceProfileId) &&
        Boolean(portal.data?.profile?.id) &&
        !Boolean(ownedPortalId),
    }
  );
  const ownNetwork = trpc.relationships.network.useQuery(
    { profileId: ownedPortalId || 0 },
    { enabled: Boolean(ownedPortalId) }
  );
  const publicFeed = trpc.social.publicFeed.useQuery(
    { username, activeProfileId: sourceProfileId },
    { enabled: Boolean(username) }
  );
  const commentUnread = trpc.social.commentUnread.useQuery(
    { profileId: ownedPortalId || 0 },
    { enabled: Boolean(ownedPortalId) }
  );
  const platformDemo = trpc.platform.demo.useQuery();
  const trackPortal = trpc.portal.track.useMutation();
  const follow = trpc.relationships.follow.useMutation({
    onSuccess: () => {
      utils.relationships.state.invalidate();
      if (sourceProfileId)
        utils.relationships.network.invalidate({ profileId: sourceProfileId });
      toast.success("Following added to your Timeline");
    },
    onError: error => toast.error(error.message),
  });
  const requestConnection = trpc.relationships.requestConnection.useMutation({
    onSuccess: () => {
      utils.relationships.state.invalidate();
      if (sourceProfileId)
        utils.relationships.network.invalidate({ profileId: sourceProfileId });
      toast.success("Connection request sent");
    },
    onError: error => toast.error(error.message),
  });
  const removeRelationship = trpc.relationships.remove.useMutation({
    onSuccess: (_result, input) => {
      utils.relationships.state.invalidate();
      if (sourceProfileId)
        utils.relationships.network.invalidate({ profileId: sourceProfileId });
      toast.success(
        input.type === "follow" ? "Unfollowed" : "Connection removed"
      );
    },
    onError: error => toast.error(error.message),
  });
  const profile = portal.data?.profile;
  useDocumentTitle(
    profile
      ? `${profile.displayName} (@${profile.username}) · WhoAreWe`
      : undefined
  );

  const isFeaturedDemo = Boolean(
    portal.data?.profile.id &&
      portal.data.profile.id === platformDemo.data?.profile?.id
  );
  const portalTheme = portal.data?.profile.portalTheme || "signal";
  const portalSkin = resolveSkin(portalTheme, {
    primary: portal.data?.profile.brandPrimaryColor,
    secondary: portal.data?.profile.brandSecondaryColor,
  });
  const avatarUrl = portal.data?.profile.avatarUrl;
  const brandLogoUrl = portal.data?.profile.brandLogoUrl;

  const feedEntries = publicFeed.data ?? [];
  const connections = portal.data?.network ?? [];

  useEffect(() => {
    if (profile) trackPortal.mutate({ username, eventType: "portal_view" });
  }, [profile?.id, username]);
  useEffect(() => {
    if (!profile) return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    setMode(tab === "links" ? "links" : "map");
    setActiveTab(tab === "signals" || tab === "connections" ? tab : "overview");
    if (tab !== "links" && tab !== "signals" && tab !== "connections") return;
    const scroll = () => {
      const target =
        document.getElementById(window.location.hash.slice(1)) ||
        document.getElementById(tab === "links" ? "overview" : tab);
      target?.scrollIntoView({ block: "start" });
    };
    const timer = setTimeout(scroll, 80);
    return () => clearTimeout(timer);
  }, [locationPath, profile?.id]);
  const resolvedFollowing =
    relationshipState.data?.follow?.status === "accepted";
  const connectionStatus = relationshipState.data?.connection?.status;
  const isOwnPortal = Boolean(ownedPortalId);
  const pendingRequestCount = (ownNetwork.data ?? []).filter(
    record =>
      record.relationship.type === "connection" &&
      record.relationship.status === "pending" &&
      record.direction === "incoming"
  ).length;
  const confirmRelationshipRemoval = (type: "follow" | "connection") => {
    if (!sourceProfileId) return;
    const message =
      type === "follow"
        ? `Unfollow @${username}? Their Signals will leave this Timeline.`
        : `Remove this Connection with @${username}?`;
    if (window.confirm(message))
      removeRelationship.mutate({
        sourceProfileId,
        targetUsername: username,
        type,
      });
  };
  const selectViewerProfile = (profileId: number) => {
    setViewerProfileId(profileId);
  };
  const beginParticipation = (action: "follow" | "connect") => {
    if (!isAuthenticated) {
      window.sessionStorage.setItem(
        "whoarewe-post-login",
        `/onboarding?intent=${action}&target=${username}`
      );
      startLogin();
      return;
    }
    if (!sourceProfileId) {
      navigate("/onboarding");
      return;
    }
    if (isOwnPortal) {
      navigate(`/builder/${ownedPortalId}`);
      return;
    }
    const source = myProfiles.data?.find(item => item.id === sourceProfileId);
    if (!source?.isPublished) {
      toast.info("Publish your Portal before participating in Connections.");
      navigate(`/builder/${sourceProfileId}`);
      return;
    }
    if (action === "follow" && !resolvedFollowing)
      follow.mutate({ sourceProfileId, targetUsername: username });
    else if (
      action === "connect" &&
      connectionStatus !== "pending" &&
      connectionStatus !== "accepted"
    )
      requestConnection.mutate({ sourceProfileId, targetUsername: username });
  };
  const goToSection = (tab: PortalTab) => {
    setActiveTab(tab);
    if (tab === "overview") setMode("map");
    document
      .getElementById(tab)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const portalActions = isOwnPortal ? (
    <>
      <Link
        href={`/signals/${ownedPortalId}`}
        className="primary-button !px-4 !py-3 !text-xs"
      >
        <Radio size={14} /> Publish Signal
      </Link>
      <Link
        href={`/builder/${ownedPortalId}`}
        className="secondary-button !px-4 !py-3 !text-xs"
      >
        Manage Portal
      </Link>
      <Link
        href={`/network/${ownedPortalId}`}
        className="relative secondary-button !px-3 !py-3 !text-xs"
        aria-label="Review Connection requests"
      >
        <UsersRound size={15} />
        {pendingRequestCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#9B4DFF] px-1 text-[9px] font-extrabold text-white">
            {pendingRequestCount > 9 ? "9+" : pendingRequestCount}
          </span>
        )}
      </Link>
    </>
  ) : (
    <>
      <button
        disabled={follow.isPending || removeRelationship.isPending}
        onClick={() =>
          resolvedFollowing
            ? confirmRelationshipRemoval("follow")
            : beginParticipation("follow")
        }
        className={
          resolvedFollowing
            ? "secondary-button !px-4 !py-3 !text-xs !text-cyan-100"
            : "primary-button !px-4 !py-3 !text-xs"
        }
      >
        {resolvedFollowing
          ? removeRelationship.isPending
            ? "Updating…"
            : "Following"
          : follow.isPending
            ? "Following…"
            : "Follow"}
      </button>
      {connectionStatus === "pending" &&
      relationshipState.data?.connectionDirection === "incoming" ? (
        <Link
          href={`/network/${sourceProfileId}`}
          className="secondary-button !px-4 !py-3 !text-xs !text-violet-200"
        >
          Review request
        </Link>
      ) : (
        <button
          disabled={
            connectionStatus === "pending" ||
            requestConnection.isPending ||
            removeRelationship.isPending
          }
          onClick={() =>
            connectionStatus === "accepted"
              ? confirmRelationshipRemoval("connection")
              : beginParticipation("connect")
          }
          className={
            connectionStatus === "accepted"
              ? "secondary-button !px-4 !py-3 !text-xs !text-cyan-100"
              : "secondary-button !px-4 !py-3 !text-xs"
          }
        >
          {connectionStatus === "accepted"
            ? removeRelationship.isPending
              ? "Updating…"
              : "Connected"
            : connectionStatus === "pending"
              ? "Requested"
              : requestConnection.isPending
                ? "Sending…"
                : "Connect"}
        </button>
      )}
    </>
  );

  if (!profile && !portal.isLoading)
    return (
      <main className="grid min-h-screen place-items-center bg-[#080B14] px-4 text-white">
        <div className="max-w-md text-center">
          <Search className="mx-auto text-slate-600" size={28} />
          <h1 className="font-display mt-5 text-3xl font-semibold tracking-[-.05em]">
            This Portal isn&apos;t available.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            It may be unpublished, private, or no longer part of WhoAreWe.
          </p>
          <Link href="/discover" className="primary-button mt-7">
            Discover Portals
          </Link>
        </div>
      </main>
    );
  if (!portal.data || !profile || loading)
    return <main className="min-h-screen bg-[#080B14]" />;

  return (
    <main className="min-h-screen bg-[#080B14] text-white">
      <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#080B14]/88 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <Link
              href={isAuthenticated ? "/discover" : "/"}
              aria-label="WhoAreWe home"
            >
              <WhoAreWeMark label={false} />
            </Link>
            <span className="hidden h-5 w-px bg-white/10 sm:block" />
            <Link
              href="/discover"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-400 transition hover:text-[#00D8FF]"
            >
              <ArrowLeft size={14} /> Discover
            </Link>
          </div>
          <div className="hidden items-center gap-5 text-xs font-bold text-slate-400 md:flex">
            {isAuthenticated ? (
              <Link
                href="/feed"
                className="flex items-center gap-2 transition hover:text-[#00D8FF]"
              >
                <Radio size={14} /> Timeline
              </Link>
            ) : (
              <Link href="/join" className="transition hover:text-[#00D8FF]">
                Create Your Portal
              </Link>
            )}
          </div>
          <Link
            href={isAuthenticated ? "/account" : "/join"}
            className="secondary-button shrink-0 !rounded-full !px-3.5 !py-2.5 !text-xs"
          >
            {isAuthenticated ? "My Space" : "Join WhoAreWe"}
          </Link>
        </div>
        {isAuthenticated && myProfiles.data?.length ? (
          <div className="border-t border-white/[.06] bg-slate-950/30">
            <div className="mx-auto flex h-10 max-w-7xl items-center gap-2 overflow-x-auto px-4 sm:px-6 lg:px-8">
              <span className="flex shrink-0 items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[.12em] text-cyan-100">
                <Eye size={12} /> Viewing as
              </span>
              <select
                aria-label="Choose the Portal used for follows and Connections"
                value={sourceProfileId || ""}
                onChange={event =>
                  selectViewerProfile(Number(event.target.value))
                }
                className="h-7 max-w-36 shrink-0 appearance-none rounded-md border border-white/[.1] bg-slate-950/75 px-2 text-[10px] font-bold text-slate-200 outline-none focus:border-cyan-200/50"
              >
                {myProfiles.data.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.displayName}
                  </option>
                ))}
              </select>
              <span
                className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-extrabold ${isOwnPortal ? "border-cyan-300/25 bg-cyan-300/[.08] text-cyan-100" : "border-white/[.1] bg-white/[.03] text-slate-400"}`}
              >
                {isOwnPortal ? "Your Portal" : "Visitor view"}
              </span>
            </div>
          </div>
        ) : null}
      </header>
      <section
        style={{
          backgroundImage: `radial-gradient(ellipse 55% 120% at 78% 0%,${portalSkin.secondary}2b,transparent 65%)`,
        }}
        className="relative overflow-hidden border-b border-white/[.07]"
      >
        <div className="mx-auto max-w-7xl px-4 pb-0 pt-5 sm:px-6 lg:px-8 lg:pt-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div
                style={{
                  borderColor: `${portalSkin.primary}55`,
                  background: avatarUrl
                    ? undefined
                    : `linear-gradient(135deg, ${portalSkin.primary}, ${portalSkin.secondary})`,
                }}
                className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-[1.35rem] border text-lg font-extrabold tracking-[-.08em] text-[#08101A]"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`${profile.displayName} avatar`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials(profile.displayName)
                )}
              </div>
              <div className="min-w-0">
                {brandLogoUrl && (
                  <img
                    src={brandLogoUrl}
                    alt={`${profile.displayName} logo`}
                    className="mb-2 h-6 max-w-32 object-contain object-left"
                  />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display truncate text-2xl font-semibold tracking-[-.055em] text-white sm:text-3xl">
                    {profile.displayName}
                  </h1>
                  <span
                    style={{ background: portalSkin.primary }}
                    className="h-2 w-2 rounded-full shadow-[0_0_12px_currentColor]"
                    title="Published Portal"
                  />
                </div>
                <p className="mt-1.5 break-words text-sm font-medium text-slate-400">
                  @{profile.username} · {displayType(profile.type)}
                  {profile.location ? ` · ${profile.location}` : ""}
                </p>
                {
                  <div className="mt-2">
                    <ProfileBadgeStrip
                      badges={portal.data?.badges || []}
                      compact
                    />
                  </div>
                }
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {portalActions}
              <PortalShare username={username} />
              {!isOwnPortal && (
                <ProfileSafetyControls
                  sourceProfileId={sourceProfileId}
                  targetProfileId={profile.id}
                  targetUsername={profile.username}
                  onBlocked={() => navigate("/discover")}
                />
              )}
            </div>
          </div>
          <AccountPortalDirectory
            key={profile.id}
            portals={portal.data.accountPortals}
            current={profile.id}
          />
          {profile.bio && (
            <p className="mt-3 max-w-2xl break-words text-sm leading-6 text-slate-300">
              {profile.bio}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-bold text-slate-400">
            <span>
              {feedEntries.length} Signal{feedEntries.length === 1 ? "" : "s"}
            </span>
            <span>
              {connections.length} Connection
              {connections.length === 1 ? "" : "s"}
            </span>
            <span>
              {isFeaturedDemo ? "Featured Portal" : "Published Portal"}
            </span>
          </div>
          <nav
            aria-label="Portal sections"
            className="mt-3 flex gap-1 overflow-x-auto border-t border-white/[.07] pt-2"
          >
            {portalTabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => goToSection(tab.id)}
                className={`shrink-0 border-b-2 px-3 py-3 text-xs font-bold transition ${activeTab === tab.id ? "text-white" : "border-transparent text-slate-400 hover:text-slate-300"}`}
                style={
                  activeTab === tab.id
                    ? {
                        borderColor: portalSkin.primary,
                        color: portalSkin.primary,
                      }
                    : undefined
                }
              >
                {tab.label}
                {tab.id === "signals" && commentUnread.data?.count ? (
                  <span className="ml-1.5 inline-grid min-w-4 h-4 place-items-center rounded-full bg-[#9B4DFF] px-1 text-[9px] font-extrabold text-white">
                    {commentUnread.data.count > 9
                      ? "9+"
                      : commentUnread.data.count}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-3 pb-12 pt-3 sm:px-6 lg:px-8 lg:pb-16">
        <section id="overview" className="scroll-mt-28">
          <LivePortalGraph
            key={username}
            root={portal.data}
            mode={mode}
            onMode={setMode}
          />
          {isFeaturedDemo && (
            <details className="mt-3 text-xs text-slate-400">
              <summary className="cursor-pointer py-2 font-bold text-cyan-200">
                How to explore this demo
              </summary>
              Tap a Node for its details, switch to Links for a list, or open
              Full network to pan and pinch. Choose Portals to visit connected
              maps.
            </details>
          )}
        </section>
        {(portal.data?.relationshipHistory?.length ?? 0) > 0 && (
          <section className="border-b border-white/[.08] py-8">
            <div className="flex items-end justify-between gap-3">
              <div>
                <span className="eyebrow">
                  <UsersRound size={12} /> Relationship activity
                </span>
                <h2 className="font-display mt-3 text-xl font-semibold tracking-[-.045em] text-white">
                  Recent activity
                </h2>
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-slate-600">
                Recent
              </span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {portal.data?.relationshipHistory.map(entry => (
                <Link
                  href={`/${entry.profile.username}`}
                  key={entry.id}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-white/[.02] px-3.5 py-3 transition hover:border-cyan-200/28 hover:bg-cyan-300/[.035]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-white group-hover:text-cyan-100">
                      {entry.profile.displayName}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-[.08em] text-slate-400">
                      {entry.type === "connection" ? "Connected" : "Followed"} ·{" "}
                      {new Date(entry.happenedAt).toLocaleDateString(
                        undefined,
                        { month: "short", day: "numeric" }
                      )}
                    </span>
                  </span>
                  <UsersRound
                    size={14}
                    className="shrink-0 text-slate-600 group-hover:text-cyan-100"
                  />
                </Link>
              ))}
            </div>
          </section>
        )}
        <section id="signals" className="scroll-mt-28 py-7">
          <PublicSignalFeed
            profile={profile}
            entries={feedEntries}
            activeProfileId={sourceProfileId}
            ownerProfileId={isOwnPortal ? ownedPortalId : undefined}
            onRefresh={() => publicFeed.refetch()}
          />
        </section>
        <section
          id="connections"
          className="scroll-mt-28 border-t border-white/[.08] py-7"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">
                <UsersRound size={12} /> Connections
              </span>
              <h2 className="font-display mt-4 text-2xl font-semibold tracking-[-.05em] text-white">
                Public connections
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                Only public, accepted Connections and follows are displayed
                here.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600">
              {connections.length} visible
            </span>
          </div>
          {connections.length ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {connections.map(entry => (
                <Link
                  href={`/${entry.profile.username}`}
                  key={`${entry.type}-${entry.profile.id}`}
                  className="group flex items-center gap-3 rounded-xl border border-white/[.08] bg-white/[.02] p-3.5 transition hover:border-[#00D8FF]/30 hover:bg-[#00D8FF]/[.04]"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--brand-gradient)] text-[10px] font-extrabold text-[#08101A]">
                    {entry.profile.avatarUrl ? (
                      <img
                        src={entry.profile.avatarUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials(entry.profile.displayName)
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-white group-hover:text-[#00D8FF]">
                      {entry.profile.displayName}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-bold uppercase tracking-[.1em] text-slate-400">
                      @{entry.profile.username} · {entry.type}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-white/[.12] p-7 text-center">
              <Network className="mx-auto text-slate-600" size={24} />
              <p className="mt-3 text-sm font-bold text-slate-300">
                This Portal&apos;s network is still forming.
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                Follow or Connect to begin building intentional relationships.
              </p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
