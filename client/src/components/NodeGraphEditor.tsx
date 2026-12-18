import { useEffect, useRef, useState } from "react";
import {
  Crosshair,
  GitFork,
  Link2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Save,
  WandSparkles,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  arrangePositions,
  type BuilderNode,
  clamp,
  draftKey,
  mapPoint,
} from "./builder/builderModel";
import { useBuilderDraft } from "./builder/useBuilderDraft";
import "./builder/builder.css";

type Connection = {
  id: number;
  fromNodeId: number;
  toNodeId: number;
  label: string | null;
};
type Point = { x: number; y: number };
type Layout = Record<string, { positionX: number; positionY: number }>;
type Gesture = {
  kind: "drag" | "pan" | "pinch";
  start: Point;
  pan: Point;
  zoom: number;
  nodeId?: number;
  distance?: number;
  moved: boolean;
};
export default function NodeGraphEditor({
  accountId = 0,
  profileId,
  nodes,
  connections,
  onChange,
  focusNodeId,
}: {
  accountId?: number;
  profileId: number;
  nodes: BuilderNode[];
  connections: Connection[];
  onChange: () => void;
  focusNodeId?: number | null;
}) {
  const initial: Layout = Object.fromEntries(
    nodes.map(n => [n.id, { positionX: n.positionX, positionY: n.positionY }])
  );
  const layout = useBuilderDraft(
    draftKey(accountId, profileId, "layout"),
    initial
  );
  const [selectedId, setSelectedId] = useState<number | null>(
    nodes[0]?.id ?? null
  );
  const [active, setActive] = useState(false);
  const [placement, setPlacement] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [target, setTarget] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const arrange = trpc.nodes.arrange.useMutation();
  const connect = trpc.nodes.connect.useMutation();
  const selected = nodes.find(n => n.id === selectedId);
  const live = nodes.map(n => ({
    ...n,
    ...(layout.value[n.id] || initial[n.id]),
  }));
  const liveSelected = live.find(n => n.id === selectedId);
  useEffect(() => {
    if (focusNodeId) setSelectedId(focusNodeId);
  }, [focusNodeId]);
  const move = (
    id: number,
    position: { positionX: number; positionY: number }
  ) => {
    layout.setValue(previous => ({ ...previous, [id]: position }));
    setMessage("");
    setError("");
  };
  const point = (p: Point) => {
    const bounds = stage.current?.getBoundingClientRect();
    return bounds ? mapPoint(p.x, p.y, bounds, zoom, pan) : null;
  };
  const begin = (e: React.PointerEvent<HTMLDivElement>) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-node-id]"
    );
    if (node) setSelectedId(Number(node.dataset.nodeId));
    if (
      !active ||
      arrange.isPending ||
      (e.pointerType === "mouse" && e.button !== 0)
    )
      return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const values = Array.from(pointers.current.values());
    if (values.length === 2) {
      const [a, b] = values;
      gesture.current = {
        kind: "pinch",
        start: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        pan,
        zoom,
        moved: true,
      };
    } else if (values.length === 1)
      gesture.current = {
        kind: node ? "drag" : "pan",
        nodeId: node ? Number(node.dataset.nodeId) : undefined,
        start: values[0],
        pan,
        zoom,
        moved: false,
      };
  };
  const moving = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current,
      bounds = stage.current?.getBoundingClientRect();
    if (!g || !bounds || !pointers.current.has(e.pointerId)) return;
    const p = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, p);
    if (Math.hypot(p.x - g.start.x, p.y - g.start.y) > 4) g.moved = true;
    if (g.kind === "pinch") {
      const [a, b] = Array.from(pointers.current.values());
      if (!a || !b) return;
      const nextZoom = clamp(
        (g.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / g.distance!,
        0.45,
        2
      );
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const anchor = {
        x: ((g.start.x - bounds.left) / bounds.width) * 100 - 50,
        y: ((g.start.y - bounds.top) / bounds.height) * 100 - 50,
      };
      setZoom(nextZoom);
      setPan({
        x: clamp(
          anchor.x -
            ((anchor.x - g.pan.x) * nextZoom) / g.zoom +
            ((center.x - g.start.x) / bounds.width) * 100,
          -90,
          90
        ),
        y: clamp(
          anchor.y -
            ((anchor.y - g.pan.y) * nextZoom) / g.zoom +
            ((center.y - g.start.y) / bounds.height) * 100,
          -90,
          90
        ),
      });
    } else if (g.kind === "drag" && g.nodeId && g.moved) {
      const position = point(p);
      if (position) move(g.nodeId, position);
    } else if (g.kind === "pan" && g.moved)
      setPan({
        x: clamp(g.pan.x + ((p.x - g.start.x) / bounds.width) * 100, -90, 90),
        y: clamp(g.pan.y + ((p.y - g.start.y) / bounds.height) * 100, -90, 90),
      });
  };
  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (
      e.type !== "pointercancel" &&
      placement &&
      selectedId &&
      g &&
      !g.moved &&
      g.kind === "pan"
    ) {
      const position = point({ x: e.clientX, y: e.clientY });
      if (position) move(selectedId, position);
      setPlacement(false);
    }
    pointers.current.delete(e.pointerId);
    gesture.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const save = async () => {
    const sent = layout.value;
    setError("");
    try {
      await arrange.mutateAsync({
        profileId,
        positions: live.map(n => ({
          nodeId: n.id,
          positionX: n.positionX,
          positionY: n.positionY,
        })),
      });
      layout.markSaved(sent);
      setMessage("Map saved. Your destinations are in place.");
      onChange();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Map could not be saved. Your draft is safe here."
      );
    }
  };
  return (
    <section id="graph-editor" className="builder-panel builder-graph">
      <div className="builder-row">
        <div>
          <span className="eyebrow">The orbital map</span>
          <h2>Give every link some space.</h2>
          <p className="builder-note">
            Arrange here; edit titles and destinations in the link list. Layout
            changes stay in draft until saved.
          </p>
        </div>
        <a className="secondary-button" href="#builder-links">
          Edit links ↑
        </a>
      </div>
      <div className="builder-map-tools">
        <button
          className={active ? "primary-button" : "secondary-button"}
          aria-pressed={active}
          onClick={() => {
            setActive(!active);
            setPlacement(false);
            pointers.current.clear();
            gesture.current = null;
          }}
        >
          <Move size={16} />
          {active ? "Done moving" : "Move & zoom"}
        </button>
        <div className="builder-zoom">
          <button
            className="builder-icon"
            aria-label="Zoom out"
            disabled={zoom <= 0.45}
            onClick={() => setZoom(z => clamp(z - 0.15, 0.45, 2))}
          >
            <Minus size={17} />
          </button>
          <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
          <button
            className="builder-icon"
            aria-label="Zoom in"
            disabled={zoom >= 2}
            onClick={() => setZoom(z => clamp(z + 0.15, 0.45, 2))}
          >
            <Plus size={17} />
          </button>
        </div>
        <button
          className="secondary-button"
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
        >
          <Crosshair size={15} /> Fit map
        </button>
        <button
          className="secondary-button"
          disabled={!nodes.length || arrange.isPending}
          onClick={() => {
            layout.setValue(
              Object.fromEntries(
                arrangePositions(nodes.map(n => n.id)).map(p => [
                  p.nodeId,
                  { positionX: p.positionX, positionY: p.positionY },
                ])
              )
            );
            setZoom(1);
            setPan({ x: 0, y: 0 });
            setMessage(
              "Auto-arrange preview ready. Save to keep it, or discard to undo."
            );
          }}
        >
          <WandSparkles size={15} /> Auto-arrange
        </button>
      </div>
      <p id="builder-map-help" className="builder-note">
        {placement
          ? `Tap open space to place ${selected?.title}.`
          : active
            ? "Drag links with a finger or mouse. Drag empty space to pan; pinch to zoom. Choose Done moving to scroll the page."
            : "Scroll freely. Choose Move & zoom to interact, or select a link and use the position fields. Arrow keys move a focused link; Shift moves farther."}
      </p>
      <div
        ref={stage}
        className={`portal-stage graph-editor-stage builder-map-stage ${active ? "is-editing" : ""}`}
        style={{
          touchAction: active ? "none" : "pan-y",
          height: Math.max(400, Math.ceil(nodes.length / 3) * 125),
        }}
        onPointerDown={begin}
        onPointerMove={moving}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={() => {
          gesture.current = null;
        }}
        onKeyDown={e => {
          if (e.key === "Escape") {
            setActive(false);
            setPlacement(false);
            gesture.current = null;
            pointers.current.clear();
          }
        }}
        aria-describedby="builder-map-help"
      >
        <div
          className="graph-editor-world is-manipulating"
          style={{
            transform: `translate(${pan.x}%, ${pan.y}%) scale(${zoom})`,
          }}
        >
          <svg
            className="graph-lines"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {live.map(n => (
              <line
                key={n.id}
                x1="50"
                y1="50"
                x2={n.positionX}
                y2={n.positionY}
              />
            ))}
            {connections.map(c => {
              const a = live.find(n => n.id === c.fromNodeId),
                b = live.find(n => n.id === c.toNodeId);
              return a && b ? (
                <line
                  key={`c${c.id}`}
                  className="muted"
                  x1={a.positionX}
                  y1={a.positionY}
                  x2={b.positionX}
                  y2={b.positionY}
                />
              ) : null;
            })}
          </svg>
          <span className="builder-map-root">
            YOU<span>Identity</span>
          </span>
          {live.map(n => (
            <button
              key={n.id}
              type="button"
              data-node-id={n.id}
              className={`builder-map-node ${selectedId === n.id ? "is-selected" : ""} ${!n.isPublic ? "is-hidden" : ""}`}
              style={{
                left: `${n.positionX}%`,
                top: `${n.positionY}%`,
                borderColor: n.accentColor || undefined,
              }}
              title={`${n.title}${n.isPublic ? "" : " (hidden)"}`}
              aria-pressed={selectedId === n.id}
              onClick={() => setSelectedId(n.id)}
              onKeyDown={e => {
                const delta = e.shiftKey ? 5 : 1;
                const offsets: Record<string, [number, number]> = {
                  ArrowLeft: [-delta, 0],
                  ArrowRight: [delta, 0],
                  ArrowUp: [0, -delta],
                  ArrowDown: [0, delta],
                };
                const offset = offsets[e.key];
                if (offset && !arrange.isPending) {
                  e.preventDefault();
                  setSelectedId(n.id);
                  move(n.id, {
                    positionX: clamp(n.positionX + offset[0], 5, 95),
                    positionY: clamp(n.positionY + offset[1], 8, 92),
                  });
                }
              }}
            >
              <span>{n.title}</span>
              <small>{n.isPublic ? n.type : "Hidden"}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="builder-position-panel">
        <label>
          Select a link
          <select
            value={selected?.id || ""}
            onChange={e => {
              setSelectedId(Number(e.target.value));
              setTarget("");
            }}
          >
            <option value="" disabled>
              Choose a link
            </option>
            {nodes.map(n => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        </label>
        {liveSelected && (
          <>
            <label>
              X position
              <input
                type="number"
                min={5}
                max={95}
                value={liveSelected.positionX}
                disabled={arrange.isPending}
                onChange={e =>
                  move(liveSelected.id, {
                    positionX: Math.round(clamp(Number(e.target.value), 5, 95)),
                    positionY: liveSelected.positionY,
                  })
                }
              />
            </label>
            <label>
              Y position
              <input
                type="number"
                min={8}
                max={92}
                value={liveSelected.positionY}
                disabled={arrange.isPending}
                onChange={e =>
                  move(liveSelected.id, {
                    positionX: liveSelected.positionX,
                    positionY: Math.round(clamp(Number(e.target.value), 8, 92)),
                  })
                }
              />
            </label>
            <button
              className="secondary-button"
              onClick={() => {
                setActive(true);
                setPlacement(!placement);
              }}
              aria-pressed={placement}
            >
              <Crosshair size={15} />
              {placement ? "Cancel placement" : "Place on map"}
            </button>
          </>
        )}
      </div>
      {selected && nodes.length > 1 && (
        <details className="builder-advanced">
          <summary>
            <GitFork size={15} /> Connect {selected.title} to another link
          </summary>
          <div className="builder-map-tools">
            <select
              aria-label="Relationship destination"
              value={target}
              onChange={e => setTarget(e.target.value)}
            >
              <option value="">Choose another link</option>
              {nodes
                .filter(n => n.id !== selected.id)
                .map(n => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
            </select>
            <button
              className="secondary-button"
              disabled={
                !target || connect.isPending || Number(target) === selected.id
              }
              onClick={async () => {
                try {
                  await connect.mutateAsync({
                    profileId,
                    fromNodeId: selected.id,
                    toNodeId: Number(target),
                  });
                  setTarget("");
                  setMessage("Relationship saved.");
                  onChange();
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Could not connect links."
                  );
                }
              }}
            >
              <Link2 size={15} />
              {connect.isPending ? "Connecting…" : "Connect links"}
            </button>
          </div>
        </details>
      )}
      {error && (
        <p role="alert" className="builder-error">
          {error}
        </p>
      )}
      <div className="builder-row builder-save-bar">
        <p role="status" className="builder-note">
          {arrange.isPending
            ? "Saving map…"
            : layout.storageError
              ? "Device storage unavailable. Save before leaving."
              : message ||
                (layout.dirty
                  ? `${layout.restored ? "Recovered map draft. " : ""}Unsaved layout · kept on this device.`
                  : `${nodes.length} links · ${connections.length} relationships · Map saved`)}
        </p>
        <div className="builder-actions">
          {layout.dirty && (
            <button
              className="secondary-button"
              disabled={arrange.isPending}
              onClick={() => {
                if (window.confirm("Discard all unsaved layout changes?")) {
                  layout.discard();
                  setMessage("");
                }
              }}
            >
              <RotateCcw size={15} /> Discard
            </button>
          )}
          <button
            className="primary-button"
            disabled={
              !layout.dirty ||
              !nodes.length ||
              arrange.isPending ||
              nodes.length > 100
            }
            onClick={save}
          >
            <Save size={15} />
            {arrange.isPending ? "Saving…" : "Save map"}
          </button>
        </div>
      </div>
      {nodes.length > 100 && (
        <p className="builder-note">
          Maps with more than 100 links cannot be saved in one arrangement.
        </p>
      )}
    </section>
  );
}
