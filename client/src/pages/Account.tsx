import { Link } from "wouter";
import {
  Bell,
  Check,
  Compass,
  Grid2X2,
  LogOut,
  Palette,
  Plus,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import NeuralAccessLogin from "@/components/ui/neural-access-login";
import ProfileInterestEditor from "@/components/ProfileInterestEditor";
import MySpaceNetworkMap from "@/components/MySpaceNetworkMap";
import MemberNavigation from "@/components/MemberNavigation";
import PortalLinkActions from "@/components/PortalLinkActions";
import { useActiveProfile } from "@/components/active-profile";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(item => item[0])
    .join("")
    .toUpperCase();
}

export default function Account() {
  const { isAuthenticated, loading, user, logout } = useAuth();
  const overview = trpc.account.overview.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const network = trpc.profile.networkOverview.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const saveNetworkLayout = trpc.profile.saveNetworkLayout.useMutation({
    onSuccess: () => {
      network.refetch();
      toast.success("Network layout saved");
    },
    onError: error => toast.error(error.message),
  });
  const utils = trpc.useUtils();
  const [activeProfile, selectProfile] = useActiveProfile(
    overview.data?.profiles
  );
  const activeProfileId = activeProfile?.id ?? null;
  const capacity = trpc.profile.capacity.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const preferences = trpc.account.preferences.useQuery(
    { profileId: activeProfileId || 0 },
    { enabled: isAuthenticated && Boolean(activeProfileId) }
  );
  const updatePreferences = trpc.account.updatePreferences.useMutation({
    onSuccess: (_data, variables) => {
      utils.account.preferences.invalidate({ profileId: variables.profileId });
      toast.success("Preferences saved");
    },
    onError: error => toast.error(error.message),
  });

  if (loading) return <main className="min-h-screen bg-[#080B14]" />;
  if (!isAuthenticated) return <NeuralAccessLogin nextPath="/account" />;
  if (overview.isLoading)
    return (
      <main className="min-h-screen bg-[#080B14] p-6 text-sm font-bold text-slate-500">
        Opening your Space…
      </main>
    );
  if (!overview.data)
    return (
      <main className="min-h-screen bg-[#080B14] p-6 text-slate-300">
        <p>We couldn’t open your Space.</p>
        <button
          className="secondary-button mt-4"
          onClick={() => overview.refetch()}
        >
          Try again
        </button>
      </main>
    );
  const { profiles } = overview.data;
  const mainPortal = profiles[0];
  const canCreatePortal = capacity.data?.canCreate ?? false;
  const updatePreference = (
    updates: Record<string, boolean | "off" | "daily" | "weekly">
  ) =>
    updatePreferences.mutate({ profileId: activeProfileId || 0, ...updates });
  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080B14] text-white">
      <MemberNavigation activeProfile={activeProfile}>
        <button
          onClick={() =>
            logout().catch(() => toast.error("Could not sign out. Try again."))
          }
          className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 text-slate-300"
          aria-label="Sign out"
        >
          <LogOut size={15} />
        </button>
      </MemberNavigation>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <section className="grid gap-6 rounded-[1.5rem] border border-white/[.09] bg-[linear-gradient(120deg,rgba(16,38,63,.72),rgba(16,18,42,.74),rgba(10,15,27,.9))] p-5 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <span className="eyebrow">
              <span className="signal-dot" /> Your Space
            </span>
            <h1 className="font-display mt-5 text-3xl font-semibold tracking-[-.06em] text-white sm:text-4xl">
              Welcome back, {user?.name?.split(" ")[0] || "there"}.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
              Manage your Portal, Connections, privacy preferences, and platform
              appearance from one private space.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/discover"
              className="secondary-button !px-3 !py-2.5 !text-xs"
            >
              <Compass size={14} /> Discover
            </Link>
            <Link
              href="/skins"
              className="secondary-button !px-3 !py-2.5 !text-xs"
            >
              <Palette size={14} /> Skins
            </Link>
          </div>
        </section>
        <nav
          className="mt-5 flex gap-1 overflow-x-auto border-b border-white/[.08]"
          aria-label="Space settings"
        >
          <a
            href="#portals"
            className="shrink-0 border-b-2 border-[#00D8FF] px-3 py-3 text-xs font-bold text-[#00D8FF]"
          >
            Portals
          </a>
          <a
            href="#network-map"
            className="shrink-0 border-b-2 border-transparent px-3 py-3 text-xs font-bold text-slate-500 transition hover:text-white"
          >
            Map
          </a>
          <a
            href="#identity"
            className="shrink-0 border-b-2 border-transparent px-3 py-3 text-xs font-bold text-slate-500 transition hover:text-white"
          >
            Identity
          </a>
          <a
            href="#preferences"
            className="shrink-0 border-b-2 border-transparent px-3 py-3 text-xs font-bold text-slate-500 transition hover:text-white"
          >
            Preferences
          </a>
        </nav>
        <section id="portals" className="scroll-mt-24 pt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#00D8FF]">
                Your Portal network
              </p>
              <h2 className="font-display mt-2 text-2xl font-semibold tracking-[-.05em]">
                Your public homes on WhoAreWe.
              </h2>
            </div>
            {canCreatePortal ? (
              <Link
                href={`/onboarding${profiles.length ? "?additional=1" : ""}`}
                className="primary-button !px-4 !py-2.5 !text-xs"
              >
                <Plus size={15} />{" "}
                {profiles.length ? "New identity" : "Create Your Portal"}
              </Link>
            ) : null}
          </div>
          {capacity.isError && (
            <p role="alert" className="mt-3 text-xs text-slate-300">
              Couldn’t check your Portal capacity.{" "}
              <button
                type="button"
                onClick={() => capacity.refetch()}
                className="underline"
              >
                Try again
              </button>
            </p>
          )}
          <p className="mt-2 text-xs leading-5 text-slate-500">
            {capacity.data
              ? `${capacity.data.used} of ${capacity.data.allowance} Portals in use. `
              : ""}
            {mainPortal
              ? `@${mainPortal.username} is your permanent Main Portal. Every additional Portal is automatically linked to it; drafts stay private and published identities are visibly associated with your Main Portal.`
              : "Create your first Portal to establish your public identity. It becomes your permanent Main Portal; publish it before any additional Portals."}
          </p>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {profiles.map(profile => (
              <article
                key={profile.id}
                className={`rounded-2xl border p-5 ${activeProfileId === profile.id ? "border-[#00D8FF]/35 bg-[#00D8FF]/[.045]" : "border-white/[.08] bg-white/[.02]"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-[var(--brand-gradient)] text-xs font-extrabold text-[#08101A]">
                    {profile.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials(profile.displayName)
                    )}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.1em] ${profile.isPublished ? "border-[#7CFF38]/25 bg-[#7CFF38]/[.08] text-[#BFFF93]" : "border-[#9B4DFF]/25 bg-[#9B4DFF]/[.08] text-[#E2C5FF]"}`}
                  >
                    {profile.isPublished ? "Published" : "Draft"}
                  </span>
                </div>
                <p className="font-display mt-5 text-lg font-semibold text-white">
                  {profile.displayName}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  @{profile.username} ·{" "}
                  {profile.type === "organization" ? "Community" : profile.type}
                </p>
                <p className="mt-2 text-[11px] font-bold text-cyan-100">
                  {profile.id === mainPortal?.id
                    ? "Main Portal · permanent"
                    : `Automatically linked to @${mainPortal?.username}`}
                </p>
                <div className="mt-5 flex gap-2">
                  <Link
                    href={`/builder/${profile.id}`}
                    onClick={() => selectProfile(profile.id)}
                    className="primary-button flex-1 !px-3 !py-2.5 !text-xs"
                  >
                    Edit Portal
                  </Link>
                  <Link
                    href={`/insights/${profile.id}`}
                    onClick={() => selectProfile(profile.id)}
                    className="secondary-button !px-3 !py-2.5 !text-xs"
                  >
                    Insights
                  </Link>
                </div>
                <div className="mt-3">
                  <PortalLinkActions portal={profile} />
                </div>
                <button
                  type="button"
                  aria-pressed={activeProfileId === profile.id}
                  onClick={() => selectProfile(profile.id)}
                  className="mt-3 min-h-11 text-xs font-bold text-cyan-100"
                >
                  {activeProfileId === profile.id
                    ? "Active identity"
                    : "Use this identity"}
                </button>
              </article>
            ))}
            {profiles.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/[.12] p-9 text-center md:col-span-2">
                <Grid2X2 className="mx-auto text-slate-600" size={25} />
                <p className="mt-4 text-sm font-bold text-slate-300">
                  Your Portal starts with who you are.
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Your first Portal is required for a public identity. Create
                  your free Main Portal, claim your handle, and publish when
                  ready.
                </p>
              </div>
            )}
          </div>
        </section>
        {network.isError && (
          <div role="alert" className="mt-8 text-sm text-slate-300">
            Couldn’t load your network map.
            <button
              className="secondary-button ml-3"
              onClick={() => network.refetch()}
            >
              Try again
            </button>
          </div>
        )}
        {network.data && (
          <MySpaceNetworkMap
            portals={network.data.portals}
            links={network.data.links}
            activeProfileId={activeProfileId}
            onSelect={profileId => {
              selectProfile(profileId);
            }}
            onSaveLayout={positions => saveNetworkLayout.mutate({ positions })}
            savingLayout={saveNetworkLayout.isPending}
          />
        )}
        {activeProfile && (
          <section id="identity" className="scroll-mt-24 pt-9">
            <ProfileInterestEditor
              key={activeProfile.id}
              profileId={activeProfile.id}
              profileName={activeProfile.displayName}
            />
          </section>
        )}
        <section id="preferences" className="scroll-mt-24 pt-9">
          <div className="rounded-2xl border border-white/[.08] bg-white/[.02] p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#9B4DFF]/[.12] text-[#DAB9FF]">
                <Bell size={17} />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Notifications & privacy
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Choose how each Portal stays informed.
                </p>
              </div>
            </div>
            {activeProfile && preferences.data ? (
              <div className="mt-6">
                <label className="text-[10px] font-extrabold uppercase tracking-[.12em] text-slate-500">
                  Managing preferences for
                  <select
                    value={activeProfileId || ""}
                    onChange={event => {
                      const id = Number(event.target.value);
                      selectProfile(id);
                    }}
                    className="mt-2 h-10 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 text-xs font-bold text-white outline-none"
                  >
                    {profiles.map(profile => (
                      <option key={profile.id} value={profile.id}>
                        {profile.displayName} · @{profile.username} ·{" "}
                        {profile.id === mainPortal?.id
                          ? "Main Portal"
                          : "Linked"}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="mt-5 grid gap-3 border-t border-white/[.08] pt-5 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-4 rounded-xl border border-white/[.07] bg-slate-950/25 p-4 text-sm text-slate-300">
                    <span>
                      <span className="block font-bold">In-app activity</span>
                      <span className="mt-1 block text-xs text-slate-600">
                        Show relevant Connection and Signal activity here.
                      </span>
                    </span>
                    <input
                      disabled={updatePreferences.isPending}
                      checked={preferences.data.inAppEnabled}
                      onChange={event =>
                        updatePreference({ inAppEnabled: event.target.checked })
                      }
                      type="checkbox"
                      className="h-4 w-4 shrink-0 accent-[#00D8FF]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-4 rounded-xl border border-white/[.07] bg-slate-950/25 p-4 text-sm text-slate-300">
                    <span>
                      <span className="block font-bold">Email delivery</span>
                      <span className="mt-1 block text-xs text-slate-600">
                        Save your preference for future notification delivery.
                      </span>
                    </span>
                    <input
                      disabled={updatePreferences.isPending}
                      checked={preferences.data.emailEnabled}
                      onChange={event =>
                        updatePreference({ emailEnabled: event.target.checked })
                      }
                      type="checkbox"
                      className="h-4 w-4 shrink-0 accent-[#00D8FF]"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <p className="mt-6 text-sm text-slate-500">
                {activeProfile
                  ? preferences.isError
                    ? "Couldn’t load preferences for this identity."
                    : "Loading this identity’s preferences…"
                  : "Create a Portal to manage your preferences."}
                {preferences.isError && (
                  <button
                    className="secondary-button ml-3 !text-xs"
                    onClick={() => preferences.refetch()}
                  >
                    Try again
                  </button>
                )}
              </p>
            )}
          </div>
        </section>
        <section className="mt-6 flex flex-col gap-3 rounded-2xl border border-dashed border-white/[.12] bg-white/[.015] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[.04] text-slate-400">
              <Settings2 size={16} />
            </span>
            <p className="text-xs leading-5 text-slate-500">
              The core WhoAreWe experience is free to create and publish.
              Optional future upgrades will extend customization and capacity
              without changing your public identity.
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-[#7CFF38]">
            <Check size={14} /> Free to start
          </span>
        </section>
      </div>
    </main>
  );
}
