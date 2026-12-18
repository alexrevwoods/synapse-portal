import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Globe2,
  Link2,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import NeuralAccessLogin from "@/components/ui/neural-access-login";
import WhoAreWeMark from "@/components/WhoAreWeMark";
import { trpc } from "@/lib/trpc";
import { INTERESTS, type InterestKey } from "@shared/interests";
import MemberNavigation from "@/components/MemberNavigation";
import {
  useActiveProfile,
  setActiveProfileId,
} from "@/components/active-profile";
import {
  destinationError,
  portalNameError,
} from "@/components/flow-validation";

const profileTypes = [
  ["personal", "Personal", "For the person behind the story."],
  ["business", "Business", "For a company, studio, service, or brand."],
  [
    "creator",
    "Creator",
    "For creative work, an independent voice, or a practice.",
  ],
  [
    "organization",
    "Community",
    "For a group, collective, non-profit, or shared cause.",
  ],
  [
    "project",
    "Project",
    "For a product, initiative, event, or idea in motion.",
  ],
] as const;
type ProfileType = (typeof profileTypes)[number][0];
type Destination = { id: number; title: string; url: string };
const steps = [
  "Who are you?",
  "Name your Portal",
  "Add your first destinations",
];

export default function Onboarding() {
  const { isAuthenticated, loading, user } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [type, setType] = useState<ProfileType>("personal");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [interests, setInterests] = useState<InterestKey[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([
    { id: 1, title: "", url: "" },
  ]);
  const existingProfiles = trpc.profile.my.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const capacity = trpc.profile.capacity.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const createNode = trpc.profile.createNode.useMutation();
  const createProfile = trpc.profile.create.useMutation({
    onError: error => toast.error(error.message),
  });
  const [submitting, setSubmitting] = useState(false);
  const createdRef = useRef(false);
  const [draftReady, setDraftReady] = useState(false);
  const utils = trpc.useUtils();
  const [activeProfile] = useActiveProfile(existingProfiles.data);
  const isBusy = submitting || createProfile.isPending || createNode.isPending;
  const hasExistingPortal = Boolean(existingProfiles.data?.length);
  const mainPortal = existingProfiles.data?.[0];
  const additionalRequested =
    new URLSearchParams(search).get("additional") === "1";
  const isAdditionalPortal = hasExistingPortal && additionalRequested;
  const capacityReached = Boolean(capacity.data && !capacity.data.canCreate);
  const capacityLabel = capacity.data
    ? `${capacity.data.used} of ${capacity.data.allowance} Portals in use`
    : "Checking Portal capacity…";
  const draftKey = `whoarewe-onboarding-${user?.id}-${additionalRequested ? "additional" : "first"}`;
  useEffect(() => {
    if (!isAuthenticated) return;
    try {
      const draft = JSON.parse(
        window.sessionStorage.getItem(draftKey) || "null"
      );
      if (draft) {
        if (typeof draft.displayName === "string")
          setDisplayName(draft.displayName);
        if (typeof draft.username === "string") setUsername(draft.username);
        if (typeof draft.bio === "string") setBio(draft.bio);
        if (typeof draft.location === "string") setLocation(draft.location);
        if (profileTypes.some(([value]) => value === draft.type))
          setType(draft.type);
        if (Array.isArray(draft.interests))
          setInterests(
            draft.interests
              .filter((key: InterestKey) =>
                INTERESTS.some(interest => interest.key === key)
              )
              .slice(0, 6)
          );
        if (
          Array.isArray(draft.destinations) &&
          draft.destinations.length &&
          draft.destinations.every(
            (item: Destination) =>
              typeof item.id === "number" &&
              typeof item.title === "string" &&
              typeof item.url === "string"
          )
        )
          setDestinations(draft.destinations.slice(0, 3));
        if (Number.isInteger(draft.step))
          setStep(Math.max(0, Math.min(2, draft.step)));
      }
    } catch {
      /* Ignore an expired or malformed local draft. */
    }
    setDraftReady(true);
  }, [draftKey, isAuthenticated]);
  useEffect(() => {
    if (!draftReady || !isAuthenticated || createdRef.current) return;
    try {
      window.sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          step,
          displayName,
          username,
          type,
          bio,
          location,
          interests,
          destinations,
        })
      );
    } catch {
      /* Creation still works when storage is unavailable. */
    }
  }, [
    draftKey,
    draftReady,
    isAuthenticated,
    step,
    displayName,
    username,
    type,
    bio,
    location,
    interests,
    destinations,
  ]);
  const filledDestinations = useMemo(
    () =>
      destinations.filter(
        destination => destination.title.trim() && destination.url.trim()
      ),
    [destinations]
  );
  const updateDestination = (id: number, updates: Partial<Destination>) =>
    setDestinations(current =>
      current.map(destination =>
        destination.id === id ? { ...destination, ...updates } : destination
      )
    );
  const next = () => {
    if (step === 1) {
      const error = portalNameError(displayName, username);
      if (error) {
        toast.error(error);
        return;
      }
    }
    setStep(current => Math.min(2, current + 1));
  };
  const submit = async () => {
    if (isBusy || createdRef.current) return;
    const error =
      portalNameError(displayName, username) || destinationError(destinations);
    if (error) {
      toast.error(error);
      return;
    }
    if (!capacity.data?.canCreate) {
      toast.error("Your Portal capacity needs to be checked before creating.");
      return;
    }
    setSubmitting(true);
    try {
      const profile = await createProfile.mutateAsync({
        username: username.trim(),
        displayName: displayName.trim(),
        type,
        bio: bio.trim() || undefined,
        location: location.trim() || undefined,
        interests,
      });
      createdRef.current = true;
      utils.profile.my.setData(undefined, current => [
        ...(current ?? []),
        profile,
      ]);
      void utils.portal.getPublic.invalidate();
      void utils.account.overview.invalidate();
      void utils.profile.networkOverview.invalidate();
      void utils.relationships.network.invalidate();
      setActiveProfileId(profile.id);
      const positions = [
        [20, 27],
        [79, 31],
        [21, 72],
      ];
      const results = await Promise.allSettled(
        filledDestinations.map((destination, index) =>
          createNode.mutateAsync({
            profileId: profile.id,
            type: "web",
            title: destination.title.trim(),
            targetUrl: destination.url.trim(),
            positionX: positions[index][0],
            positionY: positions[index][1],
          })
        )
      );
      try {
        window.sessionStorage.removeItem(draftKey);
      } catch {}
      void utils.profile.my.invalidate();
      void utils.profile.capacity.invalidate();
      void utils.account.overview.invalidate();
      void utils.profile.networkOverview.invalidate();
      if (results.some(result => result.status === "rejected"))
        toast.error(
          "Portal created. Some destinations could not be saved—add them again in the Builder."
        );
      else toast.success("Your Portal is ready to shape.");
      navigate(`/builder/${profile.id}`);
    } catch {
      /* Profile mutation reports the error without discarding the draft. */
    } finally {
      setSubmitting(false);
    }
  };
  if (loading) return <main className="min-h-screen bg-[#080B14]" />;
  if (!isAuthenticated)
    return (
      <NeuralAccessLogin
        nextPath={
          additionalRequested ? "/onboarding?additional=1" : "/onboarding"
        }
        mode="create"
      />
    );
  if (existingProfiles.isLoading || capacity.isLoading)
    return (
      <main
        role="status"
        className="min-h-screen bg-[#080B14] p-8 text-slate-300"
      >
        Loading your identities…
      </main>
    );
  if (existingProfiles.isError || capacity.isError)
    return (
      <main className="min-h-screen bg-[#080B14] p-8 text-slate-300">
        <p>Couldn’t load your Portal access.</p>
        <button
          className="secondary-button mt-4"
          onClick={() => {
            existingProfiles.refetch();
            capacity.refetch();
          }}
        >
          Try again
        </button>
      </main>
    );
  if (hasExistingPortal && !isAdditionalPortal)
    return (
      <main className="min-h-screen bg-[#080B14] px-4 py-8 text-white sm:px-6">
        <div className="mx-auto max-w-xl rounded-[1.5rem] border border-white/[.1] bg-[#0B1020] p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,.25)]">
          <WhoAreWeMark className="justify-center" />
          <Sparkles className="mx-auto mt-8 text-[#7CFF38]" size={24} />
          <h1 className="font-display mt-4 text-3xl font-semibold tracking-[-.055em]">
            Your Portal is already waiting.
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-400">
            Open it to add destinations, publish Signals, and grow your
            Connections—or create another Portal. @{mainPortal?.username} is
            your permanent Main Portal. Additional Portals are automatically
            linked to it; drafts stay private and published identities are
            visibly associated with your Main Portal.
          </p>
          <div className="mt-5 space-y-2 text-left">
            {existingProfiles.data?.map(profile => (
              <Link
                key={profile.id}
                href={`/builder/${profile.id}`}
                onClick={() => setActiveProfileId(profile.id)}
                className="flex min-h-11 items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm font-bold text-slate-200"
              >
                <span>
                  {profile.displayName}
                  <span className="ml-2 text-xs text-slate-400">
                    @{profile.username}
                  </span>
                  <span className="mt-1 block text-[10px] text-cyan-100">
                    {profile.id === mainPortal?.id
                      ? "Main Portal"
                      : "Linked Portal"}
                  </span>
                </span>
                <ArrowRight size={15} />
              </Link>
            ))}
          </div>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href={`/builder/${activeProfile?.id}`}
              onClick={() =>
                activeProfile && setActiveProfileId(activeProfile.id)
              }
              className="primary-button"
            >
              Open Your Portal <ArrowRight size={16} />
            </Link>
            {!capacityReached && (
              <Link
                href="/onboarding?additional=1"
                className="secondary-button"
              >
                <Plus size={15} /> New identity
              </Link>
            )}
            <Link href="/account" className="secondary-button">
              My Portals
            </Link>
          </div>
        </div>
      </main>
    );
  if (capacityReached)
    return (
      <main className="min-h-screen bg-[#080B14] px-4 py-8 text-white sm:px-6">
        <div className="mx-auto max-w-xl rounded-[1.5rem] border border-white/[.1] bg-[#0B1020] p-7 text-center shadow-[0_24px_70px_rgba(0,0,0,.25)]">
          <WhoAreWeMark className="justify-center" />
          <Sparkles className="mx-auto mt-8 text-[#9B4DFF]" size={24} />
          <h1 className="font-display mt-4 text-3xl font-semibold tracking-[-.055em]">
            Your Portal network is full for now.
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-400">
            Your current access includes up to {capacity.data?.allowance}{" "}
            Portals. Your identities are automatically linked to your permanent
            Main Portal. Keep shaping them in the Builder; manual map shortcuts
            and labels are optional additions.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href="/account" className="primary-button">
              My Portals <ArrowRight size={16} />
            </Link>
            <Link href="/discover" className="secondary-button">
              Discover
            </Link>
          </div>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-[#080B14] text-white">
      <MemberNavigation activeProfile={activeProfile} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[.78fr_1.22fr] lg:py-18">
        <aside className="lg:sticky lg:top-10 lg:h-fit">
          <span className="eyebrow">
            <span className="signal-dot" />{" "}
            {isAdditionalPortal ? "New identity" : "Create your Portal"}
          </span>
          <h1 className="font-display mt-5 text-4xl font-semibold tracking-[-.065em] text-white">
            {isAdditionalPortal
              ? "Give another part of your world its own Portal."
              : "A clear start for what you want people to discover."}
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-400">
            {isAdditionalPortal
              ? `This Portal is automatically linked to your permanent Main Portal, @${mainPortal?.username}. Draft Portals remain private. Once published, this identity is visibly associated with your Main Portal—not a separate account.`
              : "Your first Portal is required for a public identity and becomes your permanent Main Portal. It can represent a person, business, creator, community, or project."}
          </p>
          <p className="mt-3 max-w-md text-xs leading-6 text-slate-500">
            {isAdditionalPortal
              ? "Publish your Main Portal first, then publish this one when ready. Manual map shortcuts and relationship labels are optional—not required to link your account identities."
              : "Start with a private draft and publish when ready. Any additional Portals will automatically link to your Main Portal."}
          </p>
          <p className="mt-4 text-xs font-bold text-[#BFFF93]">
            {capacityLabel}
          </p>
          <div className="mt-9 space-y-4 border-l border-white/[.11] pl-5">
            {steps.map((label, index) => (
              <div
                key={label}
                className={
                  index === step
                    ? "text-white"
                    : index < step
                      ? "text-[#7CFF38]"
                      : "text-slate-600"
                }
              >
                <p className="text-[10px] font-extrabold uppercase tracking-[.14em]">
                  0{index + 1}
                </p>
                <p className="mt-1 text-sm font-bold">{label}</p>
              </div>
            ))}
          </div>
        </aside>
        <section className="rounded-[1.5rem] border border-white/[.1] bg-[linear-gradient(145deg,rgba(18,28,50,.93),rgba(9,14,25,.96))] p-5 shadow-[0_25px_70px_rgba(0,0,0,.24)] sm:p-8">
          <div className="flex items-center justify-between border-b border-white/[.08] pb-5">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#00D8FF]">
                Step {step + 1} of 3 ·{" "}
                {isAdditionalPortal ? "Linked Portal" : "Main Portal"}
              </p>
              <h2 className="font-display mt-2 text-2xl font-semibold tracking-[-.05em]">
                {steps[step]}
              </h2>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/[.1] bg-white/[.035] text-[#9B4DFF]">
              {step === 0 ? (
                <Sparkles size={18} />
              ) : step === 1 ? (
                <Globe2 size={18} />
              ) : (
                <Link2 size={18} />
              )}
            </span>
          </div>
          {step === 0 && (
            <div className="mt-7">
              <p className="text-sm font-bold text-slate-200">
                What does this Portal represent?
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Choose the clearest starting point. You can add Nodes and
                Connections around it afterward.
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {profileTypes.map(([value, label, description]) => (
                  <button
                    type="button"
                    key={value}
                    onClick={() => setType(value)}
                    className={`rounded-xl border p-4 text-left transition ${type === value ? "border-[#00D8FF]/45 bg-[#00D8FF]/[.075]" : "border-white/[.08] bg-white/[.02] hover:border-white/20"}`}
                  >
                    <span className="flex items-center justify-between text-sm font-bold text-white">
                      {label}
                      {type === value && (
                        <Check size={15} className="text-[#7CFF38]" />
                      )}
                    </span>
                    <span className="mt-2 block text-xs leading-5 text-slate-500">
                      {description}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-7 border-t border-white/[.08] pt-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-300">
                    What brings you here?{" "}
                    <span className="font-medium text-slate-600">optional</span>
                  </p>
                  <span className="text-[10px] text-slate-600">
                    {interests.length}/6
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  These private preferences help surface relevant Portals and
                  follow suggestions. They never appear on your public Portal.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {INTERESTS.map(interest => {
                    const selected = interests.includes(interest.key);
                    const unavailable = !selected && interests.length >= 6;
                    return (
                      <button
                        key={interest.key}
                        disabled={unavailable}
                        type="button"
                        onClick={() =>
                          setInterests(current =>
                            selected
                              ? current.filter(key => key !== interest.key)
                              : [...current, interest.key]
                          )
                        }
                        className={`rounded-full border px-3 py-2 text-[11px] font-bold transition disabled:opacity-35 ${selected ? "border-[#9B4DFF]/45 bg-[#9B4DFF]/[.11] text-[#E3C9FF]" : "border-white/[.09] bg-white/[.02] text-slate-400 hover:text-slate-200"}`}
                      >
                        {selected && (
                          <Check size={12} className="mr-1 inline" />
                        )}
                        {interest.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          {step === 1 && (
            <div className="mt-7">
              <p className="text-sm font-bold text-slate-200">
                Give your Portal a name people will recognize.
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                This can be your name, business, community, project, or creative
                practice.
              </p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-300">
                  Display name
                  <input
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={event => setDisplayName(event.target.value)}
                    placeholder={
                      type === "business" ? "North Star Studio" : "Your name"
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#00D8FF]/50"
                  />
                </label>
                <label className="text-xs font-bold text-slate-300">
                  Portal handle
                  <div className="mt-2 flex h-11 items-center rounded-xl border border-white/10 bg-slate-950/50 px-3 focus-within:border-[#00D8FF]/50">
                    <span className="text-sm font-bold text-slate-500">@</span>
                    <input
                      required
                      maxLength={48}
                      value={username}
                      onChange={event =>
                        setUsername(
                          event.target.value
                            .replace(/^@/, "")
                            .replace(/\s/g, "")
                        )
                      }
                      placeholder="yourportal"
                      className="min-w-0 flex-1 bg-transparent pl-1 text-sm text-white outline-none placeholder:text-slate-600"
                    />
                  </div>
                  <span className="mt-1.5 block text-[10px] font-medium text-slate-600">
                    Letters, numbers, and underscores only.
                  </span>
                </label>
                <label className="text-xs font-bold text-slate-300 sm:col-span-2">
                  Short introduction{" "}
                  <span className="font-medium text-slate-600">optional</span>
                  <textarea
                    maxLength={420}
                    value={bio}
                    onChange={event => setBio(event.target.value)}
                    rows={3}
                    placeholder="A sentence about what this Portal is here to share, build, or offer."
                    className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-slate-950/50 px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-600 focus:border-[#00D8FF]/50"
                  />
                </label>
                <label className="text-xs font-bold text-slate-300">
                  Location{" "}
                  <span className="font-medium text-slate-600">optional</span>
                  <input
                    maxLength={160}
                    value={location}
                    onChange={event => setLocation(event.target.value)}
                    placeholder="Toronto, Canada"
                    className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-slate-950/50 px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#00D8FF]/50"
                  />
                </label>
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="mt-7">
              <p className="text-sm font-bold text-slate-200">
                Add your first places to go.
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Website, newsletter, booking page, store, service, or any custom
                link. You can add more once the Portal opens.
              </p>
              <div className="mt-5 space-y-3">
                {destinations.map((destination, index) => (
                  <div
                    key={destination.id}
                    className="rounded-xl border border-white/[.08] bg-white/[.02] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-extrabold uppercase tracking-[.13em] text-[#00D8FF]">
                        Destination {index + 1}
                      </p>
                      {destinations.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDestinations(current =>
                              current.filter(item => item.id !== destination.id)
                            )
                          }
                          className="text-[10px] font-bold text-slate-500 hover:text-white"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-[.8fr_1.2fr]">
                      <input
                        aria-label={`Destination ${index + 1} title`}
                        maxLength={120}
                        value={destination.title}
                        onChange={event =>
                          updateDestination(destination.id, {
                            title: event.target.value,
                          })
                        }
                        placeholder="Website, Booking, Store…"
                        className="h-10 rounded-lg border border-white/10 bg-slate-950/55 px-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-[#00D8FF]/50"
                      />
                      <input
                        aria-label={`Destination ${index + 1} link`}
                        type="url"
                        maxLength={2048}
                        value={destination.url}
                        onChange={event =>
                          updateDestination(destination.id, {
                            url: event.target.value,
                          })
                        }
                        placeholder="https://…"
                        className="h-10 rounded-lg border border-white/10 bg-slate-950/55 px-3 text-xs text-white outline-none placeholder:text-slate-600 focus:border-[#00D8FF]/50"
                      />
                    </div>
                  </div>
                ))}
              </div>
              {destinations.length < 3 && (
                <button
                  type="button"
                  onClick={() =>
                    setDestinations(current => [
                      ...current,
                      { id: Date.now(), title: "", url: "" },
                    ])
                  }
                  className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#00D8FF] hover:text-white"
                >
                  <Plus size={14} /> Add another destination
                </button>
              )}
              <div className="mt-6 rounded-xl border border-[#7CFF38]/18 bg-[#7CFF38]/[.045] p-4 text-xs leading-5 text-slate-400">
                <span className="font-bold text-[#BFFF93]">
                  You&apos;re in control.
                </span>{" "}
                Your Portal starts as a private draft. You can skip destinations
                for now and publish saved work from the Builder when ready.
              </div>
            </div>
          )}
          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-white/[.08] pt-5 sm:flex-row sm:justify-between">
            {step > 0 ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setStep(current => current - 1)}
                className="secondary-button !px-4 !py-2.5 !text-xs"
              >
                <ChevronLeft size={15} /> Back
              </button>
            ) : (
              <Link
                href="/account"
                className="secondary-button !px-4 !py-2.5 !text-xs"
              >
                Return later
              </Link>
            )}
            {step < 2 ? (
              <button
                type="button"
                onClick={next}
                className="primary-button !px-4 !py-2.5 !text-xs"
              >
                Continue <ArrowRight size={15} />
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy || !displayName.trim() || !username.trim()}
                onClick={submit}
                className="primary-button !px-4 !py-2.5 !text-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isBusy ? "Creating…" : "Create Your Portal"}{" "}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
