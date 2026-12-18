import { describe, expect, it } from "vitest";
import {
  createProfileInput,
  nodeTypes,
  normalizeUsername,
  portalAllowance,
} from "./profile";

describe("normalizeUsername", () => {
  it("normalizes a Profile handle for uniqueness and routing", () => {
    expect(normalizeUsername("  @Alex_Revwoods ")).toBe("alex_revwoods");
  });
});

describe("nodeTypes", () => {
  it("includes the richer public Portal categories", () => {
    expect(nodeTypes).toEqual(
      expect.arrayContaining(["event", "product", "booking", "team"])
    );
  });
});

describe("portalAllowance", () => {
  it("allows a small connected Portal network during free early access", () => {
    expect(portalAllowance({ plan: "core", status: "free" })).toBe(3);
    expect(portalAllowance({ plan: "nexus", status: "free" })).toBe(3);
  });

  it("scales capacity for active paid plans", () => {
    expect(portalAllowance({ plan: "core", status: "active" })).toBe(3);
    expect(portalAllowance({ plan: "pulse", status: "active" })).toBe(6);
    expect(portalAllowance({ plan: "nexus", status: "active" })).toBe(13);
    expect(portalAllowance({ plan: "nexus", status: "trialing" })).toBe(13);
    expect(portalAllowance({ plan: "nexus", status: "canceled" })).toBe(3);
  });
});

describe("Portal creation paths", () => {
  const identity = { displayName: "My Studio", type: "creator" };
  it.each(["DiScOvEr", "account", "feed", "join", "builder", "api", "social"])(
    "rejects a conflicting public path %s",
    username => {
      expect(
        createProfileInput.safeParse({ ...identity, username }).success
      ).toBe(false);
    }
  );
  it("accepts similar names that do not conflict with an app route", () => {
    expect(
      createProfileInput.parse({ ...identity, username: "Discover_Studio" })
        .username
    ).toBe("discover_studio");
  });
});
