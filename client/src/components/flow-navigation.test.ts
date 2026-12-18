import { afterEach, describe, expect, it, vi } from "vitest";
import {
  destinationError,
  portalNameError,
  safeNextPath,
} from "./flow-validation";
import {
  ACTIVE_PROFILE_KEY,
  readActiveProfileId,
  resolveActiveProfile,
  setActiveProfileId,
} from "./active-profile";

afterEach(() => vi.unstubAllGlobals());

describe("secure returning access", () => {
  it("preserves internal creator destinations including additional identities", () => {
    expect(safeNextPath("/onboarding?additional=1")).toBe(
      "/onboarding?additional=1"
    );
    expect(safeNextPath("/builder/42")).toBe("/builder/42");
  });
  it.each([
    null,
    "https://outside.example",
    "//outside.example",
    "/\\outside.example",
    "/access",
    "/join",
    "/\noutside.example",
  ])("rejects unsafe or looping return %s", value => {
    expect(safeNextPath(value)).toBe("/discover");
  });
});

describe("onboarding validation", () => {
  it("accepts valid names and handles", () =>
    expect(portalNameError("My Studio", "my_studio")).toBeNull());
  it.each([
    "a",
    "bad-handle",
    "JOIN",
    "discover",
    "has a space",
    "x".repeat(49),
  ])("rejects invalid handle %s", handle =>
    expect(portalNameError("Studio", handle)).toBeTruthy()
  );
  it("does not silently discard a partial destination", () =>
    expect(destinationError([{ title: "Website", url: "" }])).toBeTruthy());
  it("allows skipping destinations", () =>
    expect(destinationError([{ title: "", url: "" }])).toBeNull());
  it.each([
    "javascript:alert(1)",
    "example.com",
    "mailto:a@example.com",
    "https://user:pass@example.com",
  ])("rejects non-web destination %s", url =>
    expect(destinationError([{ title: "Site", url }])).toBeTruthy()
  );
  it("accepts a complete web destination", () =>
    expect(
      destinationError([{ title: "Site", url: "https://example.com" }])
    ).toBeNull());
});

describe("identity isolation", () => {
  const identities = [
    { id: 10, isPublished: true },
    { id: 20, isPublished: false },
  ];
  it("retains the selected draft instead of silently acting as another published identity", () =>
    expect(resolveActiveProfile(identities, 20)?.id).toBe(20));
  it("falls back only when a saved identity is no longer owned", () =>
    expect(resolveActiveProfile(identities, 99)?.id).toBe(10));
  it("handles a new account", () =>
    expect(resolveActiveProfile([], 20)).toBeUndefined());
  it("writes the shared key and notifies mounted member views", () => {
    const storage = new Map<string, string>();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      dispatchEvent,
    });
    setActiveProfileId(20);
    expect(storage.get(ACTIVE_PROFILE_KEY)).toBe("20");
    expect(readActiveProfileId()).toBe(20);
    expect(dispatchEvent).toHaveBeenCalledOnce();
    setActiveProfileId(-1);
    expect(readActiveProfileId()).toBe(20);
  });
});
