import { expect, it } from "vitest";
import {
  layoutNodes,
  popoverRect,
  REST,
  safeDestination,
  zoomAt,
  screenPoint,
} from "../client/src/lib/networkGeometry";

it("keeps the map under the cursor while zooming and follows two moving fingers", () => {
  const point = { x: 66, y: 23 },
    bounds = { width: 320, height: 410 };
  expect(screenPoint(point, zoomAt(REST, 2, point), bounds)).toEqual(
    screenPoint(point, REST, bounds)
  );
  expect(
    screenPoint(point, zoomAt(REST, 1.8, point, { x: 15, y: 10 }), bounds)
  ).toEqual({ x: 175, y: 215 });
  expect(zoomAt(REST, 40, point).zoom).toBe(3);
});
it("separates coincident nodes from each other and the root on a phone without writing new saved positions", () => {
  const inputs = Array.from({ length: 10 }, (_, id) => ({
    id,
    positionX: 50,
    positionY: 50,
  }));
  const { placed, world } = layoutNodes(inputs, { width: 320, height: 432 });
  const points = [{ x: 0, y: 0 }, ...placed.values()];
  for (const [i, p] of points.entries()) {
    expect(Math.abs(p.y)).toBeLessThan(world.height / 2);
    for (const q of points.slice(i + 1))
      expect(Math.abs(p.x - q.x) >= 118 || Math.abs(p.y - q.y) >= 86).toBe(
        true
      );
  }
  expect(inputs[0].positionX).toBe(50);
});
it("keeps details within a compact canvas even near an edge", () => {
  const size = { width: 286, height: 350 };
  for (const x of [0, 145, 286])
    for (const y of [1, 170, 350]) {
      const rect = popoverRect({ x, y }, size, 160);
      expect(rect.left).toBeGreaterThanOrEqual(10);
      expect(rect.left + rect.width).toBeLessThanOrEqual(276);
      expect(rect.top).toBeGreaterThanOrEqual(10);
      expect(rect.top + 160).toBeLessThanOrEqual(340);
    }
});
it("only makes safe links actionable", () => {
  for (const bad of [
    "javascript:alert(1)",
    "data:text/plain,hi",
    "//other-site",
    "https://name:secret@example.com",
    "/\\example.org",
  ])
    expect(safeDestination(bad)).toBeNull();
  expect(safeDestination("/studio_01")).toBe("/studio_01");
  expect(safeDestination("https://example.org")).toBe("https://example.org/");
});
