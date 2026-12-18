import { describe, expect, it } from "vitest";
import {
  arrangePositions,
  draftKey,
  mapPoint,
  nextPosition,
  normalizeDestination,
} from "../client/src/components/builder/builderModel";
import { safeDestination } from "./profile";

describe("creator destination safety", () => {
  it.each([
    "javascript:alert(1)",
    "data:text/html,hello",
    "file:///etc/passwd",
    "ftp://example.com",
    "https://name:password@example.com",
    "https://example.com/hello world",
    "https://example.com\\@evil.com",
    "mailto:",
    "tel:",
  ])("rejects %s on client and server", value => {
    expect(() => normalizeDestination(value)).toThrow();
    expect(safeDestination.safeParse(value).success).toBe(false);
  });
  it.each([
    "https://example.com",
    "http://example.com/path?q=1",
    "mailto:hello@example.com",
    "tel:+15555551234",
    "",
  ])("accepts a useful destination: %s", value => {
    expect(normalizeDestination(value)).toBe(value);
    expect(safeDestination.safeParse(value).success).toBe(true);
  });
  it("normalizes a pasted domain and trims whitespace", () => {
    expect(normalizeDestination("  example.com/work  ")).toBe(
      "https://example.com/work"
    );
  });
  it("supports clearing a destination", () => {
    expect(safeDestination.parse("  ")).toBe("");
  });
});
describe("identity draft isolation", () => {
  it("keeps account, identity and node draft namespaces separate", () => {
    const keys = [
      draftKey(1, 1, "details"),
      draftKey(2, 1, "details"),
      draftKey(1, 2, "details"),
      draftKey(1, 1, "node:3"),
      draftKey(1, 1, "node:4"),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
describe("map editing geometry", () => {
  it.each([1, 2, 6, 12, 30, 100])(
    "arranges %i nodes at unique valid positions",
    count => {
      const positions = arrangePositions(
        Array.from({ length: count }, (_, i) => i + 1)
      );
      expect(positions).toHaveLength(count);
      expect(
        new Set(positions.map(p => `${p.positionX}:${p.positionY}`)).size
      ).toBe(count);
      for (const p of positions) {
        expect(p.positionX).toBeGreaterThanOrEqual(5);
        expect(p.positionX).toBeLessThanOrEqual(95);
        expect(p.positionY).toBeGreaterThanOrEqual(8);
        expect(p.positionY).toBeLessThanOrEqual(92);
        expect(Math.hypot(p.positionX - 50, p.positionY - 50)).toBeGreaterThan(
          10
        );
      }
    }
  );
  it("starts new links away from existing positions and the identity root", () => {
    const first = nextPosition([]),
      second = nextPosition([first]);
    expect(first).not.toEqual(second);
    expect(
      Math.hypot(
        second.positionX - first.positionX,
        second.positionY - first.positionY
      )
    ).toBeGreaterThan(20);
  });
  it("inverts zoom and pan to keep pointer placement aligned", () => {
    expect(
      mapPoint(400, 225, { left: 100, top: 100, width: 400, height: 200 }, 2, {
        x: 5,
        y: -5,
      })
    ).toEqual({ positionX: 60, positionY: 59 });
  });
  it("clamps pointer movement to supported bounds", () => {
    expect(
      mapPoint(-500, 5000, { left: 0, top: 0, width: 100, height: 100 }, 1, {
        x: 0,
        y: 0,
      })
    ).toEqual({ positionX: 5, positionY: 92 });
  });
});
