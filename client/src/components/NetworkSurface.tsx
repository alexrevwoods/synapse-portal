import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  Bolt,
  Check,
  Copy,
  Focus,
  Gem,
  Leaf,
  Minus,
  Orbit,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useNetworkCamera } from "./useNetworkCamera";
import { DestinationIcon, destinationInfo } from "./DestinationIcon";
import {
  clamp,
  popoverRect,
  screenPoint,
  type Point,
} from "@/lib/networkGeometry";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

export type Region = NonNullable<
  inferRouterOutputs<AppRouter>["portal"]["getPublic"]
>;
export type Destination = Region["nodes"][number];
export type Track = (
  event:
    | "node_click_list"
    | "node_click_map"
    | "node_open"
    | "region_focus"
    | "website_click",
  id?: number
) => void;
const rootIcons: Record<string, typeof Orbit> = {
  orbit: Orbit,
  spark: Sparkles,
  bolt: Bolt,
  leaf: Leaf,
  gem: Gem,
};
export const relation = (n: Destination) =>
  n.portalRelationshipLabel ||
  {
    related: "Related identity",
    brand: "Brand family",
    team: "Team",
    project: "Project",
    community: "Community",
    location: "Location",
  }[n.portalRelationshipType || "related"];
// A custom relationship is descriptive text, never proof of ownership.
export function portalAttribution(
  region: Region | null | undefined,
  node: Destination
) {
  const target = node.linkedPortal;
  if (!target) return null;
  const peer = region?.accountPortals.find(p => p.id === target.id);
  const label = peer?.isMain ? "Main Portal" : peer ? "Same account" : "Portal";
  return `${label} · @${target.username}`;
}
export const info = (n: Destination) =>
  destinationInfo(
    n.linkedPortal ? `/${n.linkedPortal.username}` : n.targetUrl,
    n.type
  );
export function CopyNode({ username, id }: { username: string; id: number }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (copied) {
      const t = setTimeout(() => setCopied(false), 1700);
      return () => clearTimeout(t);
    }
  }, [copied]);
  return (
    <button
      className="nw-icon"
      title="Copy link to this Node"
      aria-label="Copy link to this Node"
      onClick={async () => {
        const url = `${window.location.origin}/${username}?node=${id}`;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          toast.success("Node link copied");
        } catch {
          window.prompt("Copy this Node link", url);
        }
      }}
    >
      {copied ? <Check size={16} /> : <Copy size={15} />}
    </button>
  );
}
const zero = { x: 0, y: 0 };
export default function NetworkSurface({
  region,
  nodes,
  travel,
  track,
  full,
  requested,
}: {
  region: Region;
  nodes: Destination[];
  travel: (n: Destination) => void;
  track: Track;
  full: boolean;
  requested: { id: number } | null;
}) {
  const { profile, connections } = region;
  const [selected, select] = useState<number | null>(null),
    [hover, setHover] = useState<number | null>(null);
  const close = () => {
    select(null);
    setHover(null);
  };
  const {
    size,
    camera,
    placed,
    stage,
    world,
    dragging,
    events,
    zoom,
    reset,
    update,
  } = useNetworkCamera(nodes, close, full);
  const rootIcon = rootIcons[profile.mapIcon] || Sparkles;
  const Root = rootIcon;
  const screen = (p: Point) => screenPoint(p, camera, size);
  const anchor = screen(placed.get(selected ?? hover ?? 0) ?? zero);
  const active = nodes.find(n => n.id === selected);
  const preview = nodes.find(n => n.id === hover);
  const current = active
    ? info(active)
    : destinationInfo(`/${profile.username}`);
  const detail = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(184);
  const scale = clamp(camera.zoom, 0.35, 1.08);
  const rect = popoverRect(anchor, size, h);
  const isOpen = selected === 0 || !!active;
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!isOpen || !detail.current) return;
    const el = detail.current;
    const observer = new ResizeObserver(() => setH(el.offsetHeight));
    observer.observe(el);
    el.focus({ preventScroll: true });
    return () => observer.disconnect();
  }, [isOpen, selected]);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        e.stopImmediatePropagation();
        close();
        stage.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [isOpen]);
  const open = (id: number) => {
    if (selected === id) {
      close();
      return;
    }
    setHover(null);
    select(id);
    if (id) track("node_open", id);
  };
  const applied = useRef<typeof requested>(null);
  useEffect(() => {
    if (
      !requested ||
      requested === applied.current ||
      !placed.has(requested.id) ||
      !stage.current
    )
      return;
    if (size.width !== stage.current.clientWidth) return;
    const p = placed.get(requested.id)!;
    applied.current = requested;
    update({ zoom: 1, x: -p.x, y: -p.y });
    open(requested.id);
    stage.current.scrollIntoView({ block: "center", behavior: "instant" });
  }, [requested, placed, size]);
  const coord = (id: number) => placed.get(id) ?? zero;
  const nodeStyle = (p: Point, color: string) =>
    ({
      left: p.x,
      top: p.y,
      "--tint": color,
      "--inverse": scale / camera.zoom,
    }) as CSSProperties;
  const miniScale = Math.min(112 / world.width, 68 / world.height);
  const miniPoint = (p: Point) => ({
    x: 60 + p.x * miniScale,
    y: 38 + p.y * miniScale,
  });
  const miniCenter = miniPoint({
    x: -camera.x / camera.zoom,
    y: -camera.y / camera.zoom,
  });
  const mw = (size.width * miniScale) / camera.zoom,
    mh = (size.height * miniScale) / camera.zoom;
  return (
    <>
      <div
        ref={stage}
        {...events}
        className={`nw-stage ${dragging ? "dragging" : ""} ${armed || full ? "armed" : ""}`}
        role="region"
        aria-label="Interactive map. Use arrow keys to pan, plus or minus to zoom and 0 to fit."
        tabIndex={0}
      >
        <div
          className="nw-grid"
          style={{
            backgroundPosition: `${camera.x}px ${camera.y}px`,
            backgroundSize: `${26 * camera.zoom}px ${26 * camera.zoom}px`,
          }}
        />
        <div
          className="nw-world"
          style={{
            transform: `translate3d(${camera.x}px,${camera.y}px,0) scale(${camera.zoom})`,
          }}
        >
          <svg width="1" height="1" aria-hidden="true" className="nw-lines">
            {connections.map(edge => {
              const a = placed.get(edge.fromNodeId),
                b = placed.get(edge.toNodeId);
              return a && b ? (
                <line
                  key={edge.id}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="#859ac985"
                  strokeDasharray="4 6"
                />
              ) : null;
            })}
            {nodes.map((n, i) => {
              const { x, y } = coord(n.id),
                color =
                  n.accentColor ||
                  (n.linkedPortal ? "#ad7aff" : "var(--map-accent)");
              const path = `M0 0 Q${x * 0.58 - y * 0.11} ${y * 0.52 + x * 0.11} ${x} ${y}`;
              return (
                <g key={n.id} stroke={color} fill="none">
                  <path
                    d={path}
                    opacity={selected === n.id || hover === n.id ? 0.98 : 0.47}
                    strokeWidth="1.5"
                  />
                  <path
                    d={path}
                    className="nw-ray"
                    pathLength="100"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    style={{ animationDelay: `${-i * 0.67}s` }}
                  />
                </g>
              );
            })}
          </svg>
          <button
            className="nw-pin nw-root"
            style={nodeStyle(zero, "var(--map-accent)")}
            onClick={() => open(0)}
            aria-label={`Open ${profile.displayName}`}
            aria-expanded={selected === 0}
          >
            <i>
              {profile.avatarUrl ? (
                <img draggable={false} src={profile.avatarUrl} alt="" />
              ) : (
                <Root size={26} />
              )}
            </i>
            <b>{profile.displayName}</b>
          </button>
          {nodes.map(n => {
            const dest = info(n);
            return (
              <button
                key={n.id}
                className="nw-pin"
                style={nodeStyle(
                  coord(n.id),
                  n.accentColor ||
                    (n.linkedPortal ? "#ad7aff" : "var(--map-accent)")
                )}
                aria-label={`Open ${n.title}`}
                aria-expanded={n.id === selected}
                onClick={() => open(n.id)}
                onPointerEnter={e => {
                  if (e.pointerType === "mouse" && !dragging && !e.buttons)
                    setHover(n.id);
                }}
                onPointerLeave={() => setHover(null)}
                onFocus={e => {
                  if (e.currentTarget.matches(":focus-visible")) {
                    const p = coord(n.id);
                    update({ zoom: 1, x: -p.x, y: -p.y });
                    setHover(n.id);
                  }
                }}
                onBlur={() => setHover(null)}
              >
                <i>
                  {n.linkedPortal?.avatarUrl ? (
                    <img
                      draggable={false}
                      src={n.linkedPortal.avatarUrl}
                      alt=""
                    />
                  ) : (
                    <DestinationIcon service={dest.service} type={n.type} />
                  )}
                </i>
                <b>{n.title}</b>
              </button>
            );
          })}
        </div>
        {preview && !isOpen && !dragging && (
          <div
            className="nw-peek"
            style={{
              left: clamp(anchor.x, 93, size.width - 93),
              top: clamp(
                anchor.y + (anchor.y > 85 ? -75 : 57),
                6,
                size.height - 44
              ),
            }}
          >
            {portalAttribution(region, preview) ?? info(preview).label}
          </div>
        )}
        {isOpen && (
          <>
            <svg className="nw-lead" width="100%" height="100%" aria-hidden>
              <line
                x1={anchor.x}
                y1={anchor.y}
                x2={clamp(
                  anchor.x,
                  rect.left + 19,
                  rect.left + rect.width - 19
                )}
                y2={rect.edge}
                stroke="var(--map-accent)"
                strokeDasharray="4 4"
              />
            </svg>
            <div
              key={selected}
              data-map-ui
              ref={detail}
              role="dialog"
              tabIndex={-1}
              aria-label={active?.title ?? profile.displayName}
              className="nw-detail"
              style={{ left: rect.left, top: rect.top, width: rect.width }}
            >
              <div className="nw-title">
                <div>
                  <small className="nw-ownership">
                    {active?.linkedPortal
                      ? portalAttribution(region, active)
                      : active?.subtitle || current.label}
                  </small>
                  <strong>
                    {active?.linkedPortal?.displayName ||
                      active?.title ||
                      profile.displayName}
                  </strong>
                  {active?.linkedPortal && active.id > 0 && (
                    <small>Relationship: {relation(active)}</small>
                  )}
                </div>
                <button
                  aria-label="Close map detail"
                  className="nw-icon"
                  onClick={() => {
                    close();
                    stage.current?.focus({ preventScroll: true });
                  }}
                >
                  <X size={17} />
                </button>
              </div>
              {(active
                ? active.description || active.linkedPortal?.bio
                : profile.bio) && (
                <p>
                  {active
                    ? active.description || active.linkedPortal?.bio
                    : profile.bio}
                </p>
              )}
              <div className="nw-row">
                {active?.linkedPortal && (
                  <button className="nw-cta" onClick={() => travel(active)}>
                    Explore map <Orbit size={15} />
                  </button>
                )}
                {current.href && (
                  <a
                    className={active?.linkedPortal ? "nw-icon" : "nw-cta"}
                    aria-label={current.action}
                    title={current.action}
                    href={current.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => active && track("node_click_map", active.id)}
                  >
                    {!active?.linkedPortal && current.action}
                    <ArrowUpRight size={16} />
                  </a>
                )}
                {active && (
                  <CopyNode id={active.id} username={profile.username} />
                )}
              </div>
            </div>
          </>
        )}
        {!isOpen && (full || camera.zoom > 1.05 || nodes.length >= 7) && (
          <button
            data-map-ui
            className="nw-mini"
            aria-label="Map overview. Click to reposition or press Enter to fit"
            onClick={e => {
              if (e.detail === 0) {
                reset();
                return;
              }
              const r = e.currentTarget.getBoundingClientRect();
              update({
                zoom: camera.zoom,
                x:
                  ((60 - ((e.clientX - r.left) * 120) / r.width) *
                    camera.zoom) /
                  miniScale,
                y:
                  ((38 - ((e.clientY - r.top) * 76) / r.height) * camera.zoom) /
                  miniScale,
              });
            }}
          >
            <svg viewBox="0 0 120 76">
              <rect
                x={miniCenter.x - mw / 2}
                y={miniCenter.y - mh / 2}
                width={mw}
                height={mh}
                rx="4"
                fill="#00d8ff15"
                stroke="var(--map-accent)"
              />
              <circle cx={60} cy={38} r="4" fill="var(--map-accent)" />
              {nodes.map(n => {
                const p = miniPoint(coord(n.id));
                return (
                  <circle
                    key={n.id}
                    cx={p.x}
                    cy={p.y}
                    r="2.4"
                    fill={n.accentColor || "#fff"}
                  />
                );
              })}
            </svg>
          </button>
        )}
      </div>
      <div className="nw-tools">
        <span>
          {full
            ? "Drag to pan · Pinch or scroll to zoom"
            : "Drag to pan · Scroll to zoom"}
        </span>
        {!full && (
          <button
            className="nw-touch"
            aria-pressed={armed}
            onClick={() => setArmed(!armed)}
          >
            {armed ? "Scroll page" : "Pan map"}
          </button>
        )}
        <div className="nw-row">
          <button
            aria-label="Zoom out"
            className="nw-icon"
            disabled={camera.zoom <= 0.35}
            onClick={() => zoom(1 / 1.25)}
          >
            <Minus size={17} />
          </button>
          <output>{Math.round(camera.zoom * 100)}%</output>
          <button
            aria-label="Zoom in"
            className="nw-icon"
            disabled={camera.zoom >= 3}
            onClick={() => zoom(1.25)}
          >
            <Plus size={17} />
          </button>
          <button
            className="nw-icon"
            title="Fit map"
            aria-label="Fit map"
            onClick={() => {
              close();
              reset();
            }}
          >
            <Focus size={18} />
          </button>
        </div>
      </div>
    </>
  );
}
