import { useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Clock3,
  ExternalLink,
  Globe2,
  Network,
  Send,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import NodeGraphEditor from "@/components/NodeGraphEditor";
import ProfileSwitcher from "@/components/ProfileSwitcher";
import PortalThemePicker from "@/components/PortalThemePicker";
import ProfileBadgeManager from "@/components/ProfileBadgeManager";
import PortalMapAppearance from "@/components/PortalMapAppearance";
import SignalImageProtection from "@/components/SignalImageProtection";
import NeuralAccessLogin from "@/components/ui/neural-access-login";
import BuilderLinks from "@/components/builder/BuilderLinks";
import BuilderDetails from "@/components/builder/BuilderDetails";
import {
  nextPosition,
  relationshipOptions,
} from "@/components/builder/builderModel";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import "@/components/builder/builder.css";

type BuilderData = inferRouterOutputs<AppRouter>["profile"]["builder"];
function BuilderNavigation({
  profileId,
  username,
  isPublished,
  isPublishing,
  publishBlock,
  isAdmin,
  onPublish,
}: {
  profileId: number;
  username: string;
  isPublished: boolean;
  isPublishing: boolean;
  publishBlock: string;
  isAdmin: boolean;
  onPublish: () => void;
}) {
  const commentUnread = trpc.social.commentUnread.useQuery({ profileId });
  const destinations = [
    { href: `/insights/${profileId}`, label: "Insights", icon: BarChart3 },
    { href: `/timeline/${profileId}`, label: "Timeline", icon: Clock3 },
    { href: `/notifications/${profileId}`, label: "Alerts", icon: Bell },
    { href: `/signals/${profileId}`, label: "Signals", icon: Send },
    { href: `/network/${profileId}`, label: "Network", icon: Network },
    { href: `/brand/${profileId}`, label: "Brand", icon: Globe2 },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-white/[.07] bg-[#080B14]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/account"
          className="flex items-center gap-2 text-xs font-bold text-slate-300"
        >
          <ArrowLeft size={16} /> WhoAreWe{" "}
          <span className="hidden text-slate-500 sm:inline">
            / Portal Builder
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/${username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="secondary-button !px-3 !py-2.5 !text-xs"
          >
            <ExternalLink size={14} /> Preview
          </Link>
          <button
            disabled={isPublishing || Boolean(publishBlock)}
            title={publishBlock || undefined}
            onClick={onPublish}
            className={`${isPublished ? "secondary-button" : "primary-button"} !px-3 !py-2.5 !text-xs disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {isPublishing
              ? "Updating…"
              : isPublished
                ? "Unpublish"
                : "Publish Portal"}
          </button>
        </div>
      </div>
      <nav
        aria-label="Creator navigation"
        className="mx-auto flex max-w-7xl gap-2 overflow-x-auto border-t border-white/[.06] px-4 py-2 [scrollbar-width:thin]"
      >
        {destinations.map(({ href, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-slate-400 transition hover:bg-white/[.04] hover:text-white"
          >
            <Icon size={14} />
            {label}
            {label === "Signals" && Boolean(commentUnread.data?.count) && (
              <span className="rounded-full bg-violet-600 px-1.5 text-[10px] text-white">
                {commentUnread.data!.count}
              </span>
            )}
          </Link>
        ))}
        {isAdmin && (
          <Link
            href="/moderation"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 px-3 text-xs font-bold text-slate-400"
          >
            <ShieldAlert size={14} />
            Review
          </Link>
        )}
      </nav>
    </header>
  );
}

function BuilderWorkspace({
  data,
  accountId,
  isAdmin,
}: {
  data: BuilderData;
  accountId: number;
  isAdmin: boolean;
}) {
  const { profile, nodes, connections } = data;
  const profileId = profile.id;
  const utils = trpc.useUtils();
  const refresh = () => {
    void utils.profile.builder.invalidate({ profileId });
    void utils.portal.getPublic.invalidate();
    void utils.account.overview.invalidate();
    void utils.profile.networkOverview.invalidate();
    void utils.relationships.network.invalidate();
  };
  const [focusNodeId, setFocusNodeId] = useState<number | null>(null);
  const [linkedPortalId, setLinkedPortalId] = useState("");
  const [relationship, setRelationship] =
    useState<(typeof relationshipOptions)[number][0]>("related");
  const [relationshipLabel, setRelationshipLabel] = useState("");
  const [linkError, setLinkError] = useState("");
  const ownedPortals = trpc.profile.my.useQuery();
  const publish = trpc.profile.setPublished.useMutation({
    onSuccess: result => {
      toast.success(
        result.isPublished
          ? "Portal published to the Network"
          : "Portal returned to draft mode"
      );
      refresh();
      void utils.profile.my.invalidate();
      void utils.profile.capacity.invalidate();
    },
    onError: e => toast.error(e.message),
  });
  const linkPortal = trpc.profile.linkPortal.useMutation({
    onSuccess: () => {
      setLinkedPortalId("");
      setRelationshipLabel("");
      setLinkError("");
      toast.success("Portal connected");
      refresh();
    },
    onError: e => setLinkError(e.message),
  });
  const mainPortal = ownedPortals.data?.[0];
  const isMainPortal = mainPortal?.id === profileId;
  const otherPublished = (ownedPortals.data || []).filter(
    portal => portal.id !== profileId && portal.isPublished
  );
  const publishBlock = ownedPortals.isError
    ? "Couldn’t check your account’s publication status. Retry below."
    : !mainPortal
      ? "Checking your Main Portal…"
      : !isMainPortal && !profile.isPublished && !mainPortal.isPublished
        ? `Publish your Main Portal, @${mainPortal.username}, first.`
        : isMainPortal && profile.isPublished && otherPublished.length > 0
          ? "Unpublish your other published Portals before unpublishing your Main Portal."
          : "";
  const linkable = (ownedPortals.data || []).filter(
    p => p.id !== profileId && !nodes.some(n => n.internalProfileId === p.id)
  );
  const publishPortal = () => {
    if (publish.isPending) return;
    if (publishBlock) {
      toast.error(publishBlock);
      return;
    }
    if (
      profile.isPublished &&
      !window.confirm(
        "Unpublish this Portal? Visitors will no longer be able to view it."
      )
    )
      return;
    if (
      !profile.isPublished &&
      !window.confirm(
        `Publish the saved version of this Portal? ${isMainPortal ? "This is your permanent Main Portal." : `This identity will be visibly associated with your Main Portal, @${mainPortal?.username}.`} Unfinished link, profile and map drafts are not included.`
      )
    )
      return;
    publish.mutate({ profileId, isPublished: !profile.isPublished });
  };
  return (
    <main className="builder-shell">
      <BuilderNavigation
        profileId={profileId}
        username={profile.username}
        isPublished={profile.isPublished}
        isPublishing={publish.isPending}
        publishBlock={publishBlock}
        isAdmin={isAdmin}
        onPublish={publishPortal}
      />
      <div className="builder-content">
        <div className="builder-identity-banner">
          <div>
            <span className="eyebrow">Portal Builder</span>
            <h1>{profile.displayName}</h1>
            <p>
              @{profile.username} · Your links, your corner of the internet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="builder-live">
              {mainPortal
                ? isMainPortal
                  ? "Main Portal · "
                  : "Linked Portal · "
                : ""}
              {profile.isPublished ? "Published" : "Private draft"}
            </span>
            <ProfileSwitcher
              activeProfileId={profileId}
              destination={id => `/builder/${id}`}
            />
          </div>
        </div>
        <section
          className="builder-panel"
          aria-label="Account identity and publication guidance"
        >
          <p className="builder-note">
            {mainPortal
              ? isMainPortal
                ? "Your first Portal is your permanent Main Portal. Publish it before additional Portals; it must stay published while any other account Portal is published."
                : `Automatically linked to your permanent Main Portal, @${mainPortal.username}. Draft Portals remain private; published identities are visibly associated with your Main Portal.`
              : "Your first Portal establishes your public identity and becomes your permanent Main Portal."}
          </p>
          {publishBlock && (
            <p role="status" className="builder-note text-cyan-100">
              {publishBlock}
            </p>
          )}
          {ownedPortals.isError ? (
            <button
              className="secondary-button mt-3"
              onClick={() => ownedPortals.refetch()}
            >
              Retry publication status
            </button>
          ) : mainPortal && !isMainPortal && !mainPortal.isPublished ? (
            <Link
              href={`/builder/${mainPortal.id}`}
              className="secondary-button mt-3"
            >
              Open Main Portal to publish
            </Link>
          ) : isMainPortal &&
            profile.isPublished &&
            otherPublished.length > 0 ? (
            <Link href="/account#portals" className="secondary-button mt-3">
              Manage published Portals
            </Link>
          ) : null}
        </section>
        <BuilderLinks
          accountId={accountId}
          profileId={profileId}
          nodes={nodes}
          onChange={refresh}
          onSelect={setFocusNodeId}
        />
        <NodeGraphEditor
          accountId={accountId}
          profileId={profileId}
          nodes={nodes}
          connections={connections}
          onChange={refresh}
          focusNodeId={focusNodeId}
        />
        <BuilderDetails
          accountId={accountId}
          profileId={profileId}
          profile={profile}
          onChange={refresh}
        />
        <details className="builder-settings">
          <summary>Optional Portal shortcuts & relationship labels</summary>
          <div className="builder-settings-body">
            <section className="builder-panel">
              <h2>Add a manual map shortcut.</h2>
              <p className="builder-note">
                Account identities are already automatically linked to your Main
                Portal. Add an optional destination on this Portal’s map, with a
                relationship label. Hiding or removing the shortcut does not
                remove the automatic account link; draft Portals stay private.
              </p>
              {linkable.length ? (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    const position = nextPosition(nodes);
                    linkPortal.mutate({
                      profileId,
                      targetProfileId: Number(linkedPortalId),
                      positionX: position.positionX,
                      positionY: position.positionY,
                      relationshipType: relationship,
                      relationshipLabel,
                    });
                  }}
                >
                  <div className="builder-fields">
                    <label>
                      Choose one of your Portals
                      <select
                        required
                        value={linkedPortalId}
                        onChange={e => setLinkedPortalId(e.target.value)}
                      >
                        <option value="">Choose a Portal…</option>
                        {linkable.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.displayName} · @{p.username}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Shortcut relationship
                      <select
                        value={relationship}
                        onChange={e =>
                          setRelationship(e.target.value as typeof relationship)
                        }
                      >
                        {relationshipOptions.map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Custom relationship label
                      <input
                        maxLength={72}
                        value={relationshipLabel}
                        onChange={e => setRelationshipLabel(e.target.value)}
                        placeholder="Optional"
                      />
                    </label>
                  </div>
                  {linkError && (
                    <p role="alert" className="builder-error">
                      {linkError}
                    </p>
                  )}
                  <button
                    disabled={!linkedPortalId || linkPortal.isPending}
                    className="secondary-button"
                  >
                    <Network size={15} />
                    {linkPortal.isPending ? "Adding…" : "Add Portal shortcut"}
                  </button>
                </form>
              ) : (
                <p className="builder-note">
                  All your other Portals already have shortcuts here, or this is
                  your only Portal. Automatic account links need no setup.{" "}
                  <Link href="/account" className="text-cyan-200 underline">
                    Manage your identities
                  </Link>
                  .
                </p>
              )}
            </section>
          </div>
        </details>
        <details className="builder-settings">
          <summary>Appearance, badges & Signal protection</summary>
          <div className="builder-settings-body">
            <PortalThemePicker
              profileId={profileId}
              currentTheme={profile.portalTheme}
              brandPrimary={profile.brandPrimaryColor}
              brandSecondary={profile.brandSecondaryColor}
              onChange={refresh}
            />
            <PortalMapAppearance
              profileId={profileId}
              accentColor={profile.mapAccentColor}
              icon={profile.mapIcon}
              autoFocusNext={profile.mapAutoFocusNext}
              onChange={refresh}
            />
            <ProfileBadgeManager profileId={profileId} onChange={refresh} />
            <SignalImageProtection
              profileId={profileId}
              value={profile.signalWatermarkStrength}
              onChange={refresh}
            />
            <Link href={`/brand/${profileId}`} className="secondary-button">
              <Globe2 size={15} /> Open Brand Studio
            </Link>
          </div>
        </details>
        <section className="builder-panel">
          <div className="builder-row">
            <div>
              <h2>
                {profile.isPublished
                  ? "Your Portal is out in the world."
                  : "Ready for your first visitor?"}
              </h2>
              <p className="builder-publish-note">
                {profile.isPublished
                  ? "Saved changes to visible links go live immediately. Hidden links stay private."
                  : "Save your links and map before publishing. Preview opens the saved version."}{" "}
                Unpublished Portals remain private. Unsaved edits stay on this
                device, separate for each identity.
              </p>
              {publishBlock && (
                <p role="status" className="builder-publish-note">
                  {publishBlock}
                </p>
              )}
            </div>
            <button
              onClick={publishPortal}
              disabled={publish.isPending || Boolean(publishBlock)}
              title={publishBlock || undefined}
              className={`${profile.isPublished ? "secondary-button" : "primary-button"} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {publish.isPending
                ? "Updating…"
                : profile.isPublished
                  ? "Unpublish Portal"
                  : "Publish Portal"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
export default function PortalBuilder() {
  const { isAuthenticated, loading, user } = useAuth();
  const [, params] = useRoute("/builder/:profileId");
  const profileId = Number(params?.profileId);
  const validId = Number.isInteger(profileId) && profileId > 0;
  const builder = trpc.profile.builder.useQuery(
    { profileId },
    { enabled: isAuthenticated && validId }
  );
  if (loading || (isAuthenticated && builder.isLoading))
    return (
      <main
        className="grid min-h-screen place-items-center bg-[#080B14] text-slate-300"
        role="status"
      >
        Loading your Portal…
      </main>
    );
  if (!isAuthenticated)
    return (
      <NeuralAccessLogin nextPath={`/builder/${profileId}`} mode="create" />
    );
  if (!builder.data || !validId)
    return (
      <main className="grid min-h-screen place-items-center bg-[#080B14] px-4">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold text-white">
            {builder.isError
              ? "We couldn’t load this Portal"
              : "Portal not found"}
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            {builder.error?.message ||
              "Choose an identity you own to continue."}
          </p>
          {builder.isError && (
            <button
              className="secondary-button mt-5"
              onClick={() => builder.refetch()}
            >
              Try again
            </button>
          )}
          <Link href="/account" className="primary-button mt-5">
            Back to your identities
          </Link>
        </div>
      </main>
    );
  return (
    <BuilderWorkspace
      key={`${user!.id}:${profileId}`}
      data={builder.data}
      accountId={user!.id}
      isAdmin={user?.role === "admin"}
    />
  );
}
