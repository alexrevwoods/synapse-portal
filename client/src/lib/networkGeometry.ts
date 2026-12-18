export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Camera = Point & { zoom: number };
export const REST: Camera = { x: 0, y: 0, zoom: 1 };
export const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export const mid = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export function zoomAt(
  camera: Camera,
  zoom: number,
  anchor: Point,
  end = anchor
): Camera {
  zoom = clamp(zoom, 0.35, 3);
  const scale = zoom / camera.zoom;
  return {
    zoom,
    x: end.x - (anchor.x - camera.x) * scale,
    y: end.y - (anchor.y - camera.y) * scale,
  };
}
export function constrain(camera: Camera, world: Size) {
  const x = (world.width * camera.zoom) / 2;
  const y = (world.height * camera.zoom) / 2;
  return { ...camera, x: clamp(camera.x, -x, x), y: clamp(camera.y, -y, y) };
}
export function screenPoint(p: Point, camera: Camera, size: Size) {
  return {
    x: size.width / 2 + camera.x + camera.zoom * p.x,
    y: size.height / 2 + camera.y + camera.zoom * p.y,
  };
}
export function layoutNodes(
  nodes: { id: number; positionX: number; positionY: number }[],
  size: Size
) {
  // Author positions are the preferred anchors. Resolve collisions in screen pixels, not percentages.
  const compact = size.width < 620;
  const stepX = compact ? 118 : 154;
  const stepY = compact ? 86 : 94;
  const factor = Math.max(
    1,
    Math.sqrt(
      ((nodes.length + 1) * stepX * stepY * 1.7) / (size.width * size.height)
    )
  );
  const width = Math.max(size.width * factor, stepX * 3);
  const height = Math.max(size.height * factor, stepY * 3);
  const mx = (width - stepX) / 2,
    my = (height - stepY) / 2;
  const placed = new Map<number, Point>();
  const free = (p: Point) =>
    (Math.abs(p.x) >= stepX || Math.abs(p.y) >= stepY + 7) &&
    !Array.from(placed.values()).some(
      other =>
        Math.abs(p.x - other.x) < stepX && Math.abs(p.y - other.y) < stepY
    );
  for (const n of nodes) {
    const desired = {
      x: clamp(((n.positionX - 50) * width) / 100, -mx, mx),
      y: clamp(((n.positionY - 50) * height) / 100, -my, my),
    };
    let best = desired;
    if (!free(best)) {
      let nearest = Infinity;
      for (let y = -my; y <= my + 1; y += stepY / 4)
        for (let x = -mx; x <= mx + 1; x += stepX / 4) {
          const d = distance(desired, { x, y });
          if (d < nearest && free({ x, y })) {
            best = { x, y };
            nearest = d;
          }
        }
      if (!Number.isFinite(nearest)) {
        best = { x: desired.x, y: my + stepY };
        while (!free(best)) best.y += stepY;
      }
    }
    placed.set(n.id, best);
  }
  const extent = Math.max(
    height,
    ...Array.from(placed.values(), p => 2 * Math.abs(p.y) + stepY)
  );
  return {
    placed,
    world: { width, height: extent },
    fit: clamp(Math.min(size.width / width, size.height / extent), 0.35, 1),
  };
}
export function safeDestination(url?: string | null) {
  if (!url) return null;
  if (/^\/[\w-]+$/.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (
      parsed.username ||
      parsed.password ||
      /[\u0000-\u001f\u007f\\]/.test(url)
    )
      return null;
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}
export function popoverRect(anchor: Point, bounds: Size, height: number) {
  const width = Math.min(bounds.width - 20, 304);
  const below = anchor.y < bounds.height / 2;
  const left = clamp(anchor.x - width / 2, 10, bounds.width - width - 10);
  const top = clamp(
    below ? anchor.y + 56 : anchor.y - height - 51,
    10,
    bounds.height - height - 10
  );
  return { width, left, top, edge: below ? top : top + height };
}
