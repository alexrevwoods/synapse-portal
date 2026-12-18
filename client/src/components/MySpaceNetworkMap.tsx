import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { GitBranch, Grip, Network, Route, Sparkles } from "lucide-react";
import { Link } from "wouter";
import PortalLinkActions from "./PortalLinkActions";
import { setActiveProfileId } from "./active-profile";

type Portal = {
  id: number;
  username: string;
  displayName: string;
  type: string;
  avatarUrl: string | null;
  isPublished: boolean;
  mapPositionX: number;
  mapPositionY: number;
};
type PortalLink = {
  nodeId: number;
  sourceProfileId: number;
  sourceName: string;
  targetProfileId: number;
  targetName: string;
  targetUsername: string;
  relationshipType:
    | "related"
    | "brand"
    | "team"
    | "project"
    | "community"
    | "location";
  relationshipLabel: string;
};
type Position = {
  profileId: number;
  mapPositionX: number;
  mapPositionY: number;
};

const relationshipCopy: Record<PortalLink["relationshipType"], string> = {
  related: "Related identity",
  brand: "Brand family",
  team: "Team space",
  project: "Project space",
  community: "Community space",
  location: "Location space",
};
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();

export default function MySpaceNetworkMap({
  portals,
  links,
  activeProfileId,
  onSelect,
  onSaveLayout,
  savingLayout = false,
}: {
  portals: Portal[];
  links: PortalLink[];
  activeProfileId: number | null;
  onSelect: (profileId: number) => void;
  onSaveLayout: (positions: Position[]) => void;
  savingLayout?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    profileId: number;
    pointerId: number;
    moved: boolean;
    startX: number;
    startY: number;
    initialPositions: Map<number, [number, number]>;
  } | null>(null);
  const [focusedId, setFocusedId] = useState<number | null>(activeProfileId);
  const positionsRef = useRef<Map<number, [number, number]>>(new Map());
  const suppressClickRef = useRef(false);
  const [positions, setPositions] = useState<Map<number, [number, number]>>(
    () => new Map()
  );
  const mainPortal = portals[0];
  const automaticPortals = portals
    .slice(1)
    .filter(
      portal =>
        !links.some(
          link =>
            (link.sourceProfileId === mainPortal?.id &&
              link.targetProfileId === portal.id) ||
            (link.targetProfileId === mainPortal?.id &&
              link.sourceProfileId === portal.id)
        )
    );
  const pathCount = links.length + automaticPortals.length;

  useEffect(() => {
    const next = new Map<number, [number, number]>(
      portals.map((portal, index) => {
        const fallbacks =
          portals.length > 5
            ? [
                [50, 50],
                [18, 18],
                [40, 18],
                [60, 18],
                [82, 18],
                [82, 40],
                [82, 60],
                [82, 82],
                [60, 82],
                [40, 82],
                [18, 82],
                [18, 60],
                [18, 40],
              ]
            : [
                [50, 50],
                [22, 24],
                [78, 76],
                [78, 24],
                [22, 76],
              ];
        const fallback = fallbacks[index % fallbacks.length];
        const sharedDefault =
          index > 0 &&
          portal.mapPositionX === 50 &&
          portal.mapPositionY === 50 &&
          portals.some(
            other =>
              other.id !== portal.id &&
              other.mapPositionX === 50 &&
              other.mapPositionY === 50
          );
        return [
          portal.id,
          [
            Number.isFinite(portal.mapPositionX) && !sharedDefault
              ? portal.mapPositionX
              : fallback[0],
            Number.isFinite(portal.mapPositionY) && !sharedDefault
              ? portal.mapPositionY
              : fallback[1],
          ],
        ];
      })
    );
    positionsRef.current = next;
    setPositions(next);
  }, [portals]);
  useEffect(() => {
    setFocusedId(activeProfileId);
  }, [activeProfileId]);

  const focusPortal =
    portals.find(portal => portal.id === focusedId) ?? portals[0];
  const focusLinks = links.filter(
    link =>
      link.sourceProfileId === focusPortal?.id ||
      link.targetProfileId === focusPortal?.id
  );
  const focusAutomaticPortals =
    focusPortal?.id === mainPortal?.id
      ? automaticPortals
      : automaticPortals.some(portal => portal.id === focusPortal?.id) &&
          mainPortal
        ? [mainPortal]
        : [];
  const select = (profileId: number) => {
    setFocusedId(profileId);
    onSelect(profileId);
  };
  const savePositions = (next: Map<number, [number, number]>) =>
    onSaveLayout(
      Array.from(next.entries()).map(
        ([profileId, [mapPositionX, mapPositionY]]) => ({
          profileId,
          mapPositionX: Math.round(mapPositionX),
          mapPositionY: Math.round(mapPositionY),
        })
      )
    );
  const coordinates = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const bounds = stageRef.current?.getBoundingClientRect();
    if (!bounds) return null;
    return [
      clamp(((event.clientX - bounds.left) / bounds.width) * 100, 8, 92),
      clamp(((event.clientY - bounds.top) / bounds.height) * 100, 10, 90),
    ] as [number, number];
  };
  const updatePositions = (next: Map<number, [number, number]>) => {
    positionsRef.current = next;
    setPositions(next);
  };
  const startDrag = (
    event: ReactPointerEvent<HTMLButtonElement>,
    profileId: number
  ) => {
    if (savingLayout || (event.pointerType === "mouse" && event.button !== 0))
      return;
    suppressClickRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      profileId,
      pointerId: event.pointerId,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      initialPositions: new Map(positionsRef.current),
    };
  };
  const moveDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (
      !drag ||
      drag.pointerId !== event.pointerId ||
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6
    )
      return;
    const position = coordinates(event);
    if (!position) return;
    drag.moved = true;
    const next = new Map(positionsRef.current);
    next.set(drag.profileId, position);
    updatePositions(next);
  };
  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    suppressClickRef.current = drag.moved;
    if (drag.moved) {
      select(drag.profileId);
      savePositions(positionsRef.current);
    }
  };
  const cancelDrag = () => {
    const initialPositions = dragRef.current?.initialPositions;
    dragRef.current = null;
    if (initialPositions) updatePositions(initialPositions);
  };
  const nudge = (dx: number, dy: number) => {
    if (!focusPortal || savingLayout) return;
    const [x, y] = positionsRef.current.get(focusPortal.id) ?? [50, 50];
    const next = new Map(positionsRef.current);
    next.set(focusPortal.id, [clamp(x + dx, 8, 92), clamp(y + dy, 10, 90)]);
    updatePositions(next);
    savePositions(next);
  };

  return (
    <section id="network-map" className="scroll-mt-24 pt-9">
      <div className="rounded-[1.35rem] border border-white/[.09] bg-[linear-gradient(140deg,rgba(13,31,54,.74),rgba(14,12,34,.86),rgba(7,11,20,.94))] p-4 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-white/[.08] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow">
              <Network size={12} /> Network overview
            </span>
            <h2 className="font-display mt-4 text-2xl font-semibold tracking-[-.05em] text-white">
              Lay out the network your way.
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Every identity is automatically linked to your permanent Main
              Portal. Drafts stay private; published identities are visibly
              associated with it. Drag a region or use the move buttons to save
              your private arrangement.
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Cyan spokes: automatic account links. Violet paths: optional
              manual shortcuts and labels.
            </p>
          </div>
          <span className="flex w-fit items-center gap-1.5 rounded-full border border-[#9B4DFF]/25 bg-[#9B4DFF]/[.08] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.12em] text-[#E2C5FF]">
            <GitBranch size={13} />{" "}
            {savingLayout
              ? "Saving layout"
              : `${pathCount} ${pathCount === 1 ? "path" : "paths"}`}
          </span>
        </div>
        {portals.length ? (
          <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
            <div
              ref={stageRef}
              className="@container relative min-h-[23rem] touch-pan-y overflow-hidden rounded-2xl border border-white/[.08] bg-[radial-gradient(circle_at_50%_45%,rgba(0,216,255,.12),transparent_28%),radial-gradient(circle_at_18%_12%,rgba(155,77,255,.16),transparent_24%),#080d1a] sm:min-h-[25rem]"
            >
              <div className="pointer-events-none absolute left-3 top-2 z-10 flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.13em] text-slate-400">
                <Grip size={11} className="text-cyan-100" /> Drag regions ·{" "}
                {portals.length} Portals
              </div>
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {automaticPortals.map(portal => {
                  const source = mainPortal && positions.get(mainPortal.id);
                  const target = positions.get(portal.id);
                  return source && target ? (
                    <line
                      key={`automatic-${portal.id}`}
                      x1={source[0]}
                      y1={source[1]}
                      x2={target[0]}
                      y2={target[1]}
                      stroke="rgba(0,216,255,.28)"
                      strokeWidth=".35"
                    />
                  ) : null;
                })}
                {links.map(link => {
                  const source = positions.get(link.sourceProfileId);
                  const target = positions.get(link.targetProfileId);
                  return source && target ? (
                    <line
                      key={link.nodeId}
                      x1={source[0]}
                      y1={source[1]}
                      x2={target[0]}
                      y2={target[1]}
                      stroke="rgba(155,77,255,.8)"
                      strokeWidth=".6"
                      strokeDasharray="2.4 1.8"
                    />
                  ) : null;
                })}
              </svg>
              {portals.map(portal => {
                const [x, y] = positions.get(portal.id) || [50, 50];
                const isFocused = focusPortal?.id === portal.id;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onPointerDown={event => startDrag(event, portal.id)}
                    onPointerMove={moveDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={cancelDrag}
                    onClick={() => {
                      if (!suppressClickRef.current) select(portal.id);
                      suppressClickRef.current = false;
                    }}
                    aria-pressed={isFocused}
                    aria-label={`Select ${portal.displayName}, ${portal.id === mainPortal?.id ? "Main Portal" : "automatically linked Portal"}, ${portal.isPublished ? "published" : "private draft"}`}
                    title={`${portal.displayName} · ${portal.id === mainPortal?.id ? "Main Portal" : "Linked Portal"}`}
                    style={{ left: `${x}%`, top: `${y}%` }}
                    className={`absolute grid -translate-x-1/2 -translate-y-1/2 touch-none select-none place-items-center rounded-2xl border px-1.5 py-1.5 @[480px]:px-2 @[480px]:py-2 text-left shadow-[0_14px_38px_rgba(0,0,0,.28)] transition duration-200 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-200 ${isFocused ? "scale-105 border-cyan-200/60 bg-cyan-300/[.16] text-white" : "border-white/[.16] bg-slate-950/75 text-slate-300 hover:scale-105 hover:border-[#9B4DFF]/60"}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-xl bg-cyan-200 [background-image:var(--brand-gradient)] text-[10px] font-extrabold text-[#08101A]">
                        {portal.avatarUrl ? (
                          <img
                            src={portal.avatarUrl}
                            alt=""
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          initials(portal.displayName)
                        )}
                      </span>
                      <span
                        className={`min-w-0 ${portals.length > 5 ? "hidden @[780px]:block" : "hidden @[480px]:block"}`}
                      >
                        <span
                          className={`block truncate text-[11px] font-extrabold ${portals.length > 5 ? "max-w-16" : "max-w-24"}`}
                        >
                          {portal.displayName}
                        </span>
                        <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-[.1em] text-cyan-100/70">
                          {portal.id === mainPortal?.id
                            ? "Main Portal"
                            : "Linked"}{" "}
                          · {portal.isPublished ? "Live" : "Draft"}
                        </span>
                      </span>
                    </span>
                    {portal.id === mainPortal?.id && (
                      <span
                        className={`mt-1 text-[8px] font-bold text-cyan-100 ${portals.length > 5 ? "@[780px]:hidden" : "@[480px]:hidden"}`}
                      >
                        Main Portal
                      </span>
                    )}
                  </button>
                );
              })}
              {portals.length === 1 && (
                <div className="absolute inset-x-5 bottom-5 rounded-xl border border-dashed border-white/[.13] bg-slate-950/45 p-4 text-center">
                  <Route className="mx-auto text-[#9B4DFF]" size={18} />
                  <p className="mt-2 text-xs font-bold text-slate-300">
                    Your Main Portal anchors your network.
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-slate-600">
                    Additional Portals automatically link to it. Manual map
                    shortcuts and labels are optional.
                  </p>
                </div>
              )}
            </div>
            <aside className="rounded-2xl border border-white/[.08] bg-slate-950/35 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[.13em] text-cyan-100">
                Selected Portal
              </p>
              {focusPortal ? (
                <>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-cyan-200 [background-image:var(--brand-gradient)] text-xs font-extrabold text-[#08101A]">
                      {focusPortal.avatarUrl ? (
                        <img
                          src={focusPortal.avatarUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initials(focusPortal.displayName)
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {focusPortal.displayName}
                      </p>
                      <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[.1em] text-slate-600">
                        {focusPortal.type}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] leading-5 text-cyan-100">
                    {focusPortal.id === mainPortal?.id
                      ? "Main Portal · permanent"
                      : `Automatically linked to @${mainPortal?.username}`}
                    <span className="block text-slate-500">
                      {focusPortal.isPublished
                        ? "Published identity"
                        : "Private draft"}
                    </span>
                  </p>
                  <div className="mt-5 space-y-2">
                    {focusAutomaticPortals.map(portal => (
                      <button
                        key={`automatic-${portal.id}`}
                        type="button"
                        onClick={() => select(portal.id)}
                        className="w-full rounded-xl border border-cyan-200/10 bg-cyan-200/[.025] p-3 text-left hover:border-cyan-200/40"
                      >
                        <p className="text-[10px] font-extrabold uppercase tracking-[.11em] text-cyan-100/70">
                          Automatic account link
                        </p>
                        <p className="mt-1 text-xs font-bold text-slate-200">
                          {portal.displayName} ·{" "}
                          {portal.isPublished ? "Published" : "Private draft"}
                        </p>
                      </button>
                    ))}
                    {focusLinks.map(link => {
                      const targetName =
                        link.sourceProfileId === focusPortal.id
                          ? link.targetName
                          : link.sourceName;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            select(
                              link.sourceProfileId === focusPortal.id
                                ? link.targetProfileId
                                : link.sourceProfileId
                            )
                          }
                          key={link.nodeId}
                          className="w-full rounded-xl border border-white/[.07] bg-white/[.025] p-3 text-left hover:border-cyan-200/40"
                        >
                          <p className="text-[10px] font-extrabold uppercase tracking-[.11em] text-[#E2C5FF]">
                            {link.relationshipLabel ||
                              relationshipCopy[link.relationshipType]}
                          </p>
                          <p className="mt-1 text-xs font-bold text-slate-200">
                            {link.sourceProfileId === focusPortal.id
                              ? "Links to"
                              : "Linked from"}{" "}
                            {targetName}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            Manual shortcut
                            {(link.sourceProfileId === mainPortal?.id ||
                              link.targetProfileId === mainPortal?.id) &&
                              " · also automatically linked"}
                          </p>
                        </button>
                      );
                    })}
                    {focusLinks.length === 0 &&
                      focusAutomaticPortals.length === 0 && (
                        <p className="rounded-xl border border-dashed border-white/[.11] p-3 text-xs leading-5 text-slate-600">
                          Additional Portals will link to your Main Portal
                          automatically.
                        </p>
                      )}
                  </div>
                  <div className="mt-5 grid gap-2">
                    <Link
                      href={`/builder/${focusPortal.id}`}
                      onClick={() => {
                        select(focusPortal.id);
                        setActiveProfileId(focusPortal.id);
                      }}
                      className="primary-button !px-3 !py-2.5 !text-xs"
                    >
                      <Sparkles size={14} /> Open Builder
                    </Link>
                    <PortalLinkActions portal={focusPortal} />
                    <fieldset className="mt-3">
                      <legend className="mb-2 text-xs font-bold text-slate-400">
                        Move selected region
                      </legend>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          ["Left", -5, 0],
                          ["Up", 0, -5],
                          ["Down", 0, 5],
                          ["Right", 5, 0],
                        ].map(([label, dx, dy]) => (
                          <button
                            key={label}
                            type="button"
                            disabled={savingLayout}
                            onClick={() => nudge(Number(dx), Number(dy))}
                            aria-label={`Move region ${label}`}
                            className="min-h-11 rounded-lg border border-white/10 text-[10px] font-bold text-slate-300 disabled:opacity-50"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                </>
              ) : null}
            </aside>
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-white/[.12] p-8 text-center">
            <Network className="mx-auto text-slate-600" size={26} />
            <p className="mt-3 text-sm font-bold text-slate-300">
              Your connected identity map will appear here.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
