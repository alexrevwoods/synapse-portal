import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  constrain,
  distance,
  layoutNodes,
  mid,
  REST,
  zoomAt,
  type Camera,
  type Point,
} from "@/lib/networkGeometry";

type Drag = { view: Camera; origin: Point; span: number };
type Positioned = { id: number; positionX: number; positionY: number };
const zero = { x: 0, y: 0 };
export function useNetworkCamera(
  nodes: Positioned[],
  dismiss: () => void,
  full: boolean
) {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 960, height: 440 });
  const { placed, world, fit } = useMemo(
    () => layoutNodes(nodes, size),
    [nodes, size]
  );
  const [camera, setCamera] = useState(REST);
  const current = useRef(REST),
    frame = useRef(0);
  const points = useRef(new Map<number, Point>());
  const gesture = useRef<Drag | null>(null);
  const moved = useRef(false);
  const [dragging, setDragging] = useState(false);
  const latestDismiss = useRef(dismiss);
  latestDismiss.current = dismiss;
  const update = useCallback(
    (next: Camera) => {
      current.current = constrain(next, world);
      if (!frame.current)
        frame.current = requestAnimationFrame(() => {
          frame.current = 0;
          setCamera(current.current);
        });
    },
    [world]
  );
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = el;
      if (width && height)
        setSize(s =>
          s.width === width && s.height === height ? s : { width, height }
        );
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, []);
  const reset = useCallback(
    () => update({ ...REST, zoom: fit }),
    [fit, update]
  );
  useEffect(() => {
    reset();
  }, [reset, full]);
  function local(x: number, y: number) {
    const rect = stage.current!.getBoundingClientRect();
    return {
      x: x - rect.left - rect.width / 2,
      y: y - rect.top - rect.height / 2,
    };
  }
  const zoom = useCallback(
    (factor: number, anchor = zero) => {
      latestDismiss.current();
      update(zoomAt(current.current, current.current.zoom * factor, anchor));
    },
    [update]
  );
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    function wheel(e: WheelEvent) {
      if ((e.target as Element).closest("[data-map-ui]")) return;
      // At a zoom limit the page can scroll again. Do not intercept a sideways swipe.
      if (
        !e.deltaY ||
        (!full &&
          !e.ctrlKey &&
          (e.deltaY > 0
            ? current.current.zoom <= 0.35
            : current.current.zoom >= 3))
      )
        return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      zoom(
        Math.exp(
          -Math.sign(delta) *
            Math.min(0.31, Math.abs(delta) * (e.ctrlKey ? 0.009 : 0.002))
        ),
        local(e.clientX, e.clientY)
      );
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoom, full]);
  function start() {
    const [a, b] = Array.from(points.current.values());
    gesture.current = a
      ? {
          view: current.current,
          origin: b ? mid(a, b) : a,
          span: b ? Math.max(distance(a, b), 1) : 0,
        }
      : null;
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (
      e.button !== 0 ||
      (e.target as Element).closest("[data-map-ui]") ||
      points.current.size >= 2
    )
      return;
    const node = (e.target as Element).closest("button") ?? e.currentTarget;
    node.setPointerCapture(e.pointerId);
    if (!points.current.size) moved.current = false;
    else {
      moved.current = true;
      latestDismiss.current();
    }
    points.current.set(e.pointerId, local(e.clientX, e.clientY));
    start();
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || !points.current.has(e.pointerId)) return;
    points.current.set(e.pointerId, local(e.clientX, e.clientY));
    const [a, b] = Array.from(points.current.values());
    const focus = b ? mid(a, b) : a;
    if (!moved.current && !b && distance(g.origin, focus) < 5) return;
    if (!moved.current || b) {
      latestDismiss.current();
      setDragging(true);
    }
    moved.current = true;
    update(
      zoomAt(
        g.view,
        b ? (g.view.zoom * distance(a, b)) / g.span : g.view.zoom,
        g.origin,
        focus
      )
    );
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (!points.current.delete(e.pointerId)) return;
    start();
    if (!points.current.size) setDragging(false);
  }
  function click(e: MouseEvent) {
    if ((e.target as Element).closest("[data-map-ui]")) return;
    if (moved.current && e.detail !== 0) {
      e.preventDefault();
      e.stopPropagation();
    } else if (!(e.target as Element).closest("button"))
      latestDismiss.current();
  }
  function key(e: KeyboardEvent) {
    if ((e.target as Element).closest("[data-map-ui]")) return;
    const step: Record<string, Point> = {
      ArrowLeft: { x: 45, y: 0 },
      ArrowRight: { x: -45, y: 0 },
      ArrowUp: { x: 0, y: 45 },
      ArrowDown: { x: 0, y: -45 },
    };
    if (step[e.key]) {
      const delta = step[e.key],
        v = current.current;
      latestDismiss.current();
      update({ ...v, x: v.x + delta.x, y: v.y + delta.y });
    } else if (e.key === "+" || e.key === "=") zoom(1.2);
    else if (e.key === "-") zoom(1 / 1.2);
    else if (e.key === "0") {
      latestDismiss.current();
      reset();
    } else return;
    e.preventDefault();
  }
  return {
    size,
    camera,
    dragging,
    world,
    fit,
    placed,
    reset,
    zoom,
    update,
    stage,
    events: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onLostPointerCapture: up,
      onPointerCancel: up,
      onClickCapture: click,
      onKeyDown: key,
    },
  };
}
