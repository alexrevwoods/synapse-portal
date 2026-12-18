import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./db", () => ({
  createOwnedNode: vi.fn(),
  createProfileForUser: vi.fn(),
  getAccountPortalNetwork: vi.fn(),
  getAccountMembership: vi.fn(),
  getBuilderProfile: vi.fn(),
  getOwnedProfile: vi.fn(),
  getProfileInterestKeys: vi.fn(),
  getProfilesForUser: vi.fn(),
  linkOwnedPortal: vi.fn(),
  saveOwnedProfileInterests: vi.fn(),
  setProfilePublished: vi.fn(),
  updateOwnedPortalLayout: vi.fn(),
  updateOwnedProfile: vi.fn(),
  updateOwnedNode: vi.fn(),
}));
import { profileRouter } from "./profile";
import {
  createOwnedNode,
  getAccountMembership,
  updateOwnedNode,
  updateOwnedProfile,
} from "./db";
import type { TrpcContext } from "./_core/context";
const ctx = { user: { id: 7 }, req: {}, res: {} } as TrpcContext;
const caller = profileRouter.createCaller(ctx);
beforeEach(() => {
  vi.clearAllMocks();
});
describe("builder mutations", () => {
  it("passes the authenticated account and selected identity to the ownership gate", async () => {
    vi.mocked(updateOwnedNode).mockResolvedValue({ id: 4 } as never);
    await caller.saveNode({
      profileId: 12,
      nodeId: 4,
      title: "New title",
      isPublic: false,
    });
    expect(updateOwnedNode).toHaveBeenCalledWith(7, {
      profileId: 12,
      nodeId: 4,
      title: "New title",
      isPublic: false,
    });
  });
  it("rejects an inaccessible node", async () => {
    vi.mocked(updateOwnedNode).mockResolvedValue(null);
    await expect(
      caller.saveNode({ profileId: 22, nodeId: 4, title: "No access" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("requires sign-in before any node save", async () => {
    await expect(
      profileRouter
        .createCaller({ ...ctx, user: null })
        .saveNode({ profileId: 12, nodeId: 4, isPublic: true })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(updateOwnedNode).not.toHaveBeenCalled();
  });
  it("rejects executable destinations before persistence", async () => {
    await expect(
      caller.saveNode({
        profileId: 12,
        nodeId: 4,
        targetUrl: "javascript:alert(1)",
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(updateOwnedNode).not.toHaveBeenCalled();
  });
  it("preserves empty strings to clear an existing destination", async () => {
    vi.mocked(updateOwnedNode).mockResolvedValue({ id: 4 } as never);
    await caller.saveNode({
      profileId: 12,
      nodeId: 4,
      targetUrl: "",
      subtitle: "",
      description: "",
    });
    expect(updateOwnedNode).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ targetUrl: "", subtitle: "", description: "" })
    );
  });
  it("creates hidden links without briefly publishing them", async () => {
    vi.mocked(createOwnedNode).mockResolvedValue({ id: 9 } as never);
    await caller.createNode({
      profileId: 12,
      type: "web",
      title: "Secret draft",
      targetUrl: "https://example.com",
      isPublic: false,
      positionX: 20,
      positionY: 25,
    });
    expect(createOwnedNode).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ profileId: 12, isPublic: false })
    );
  });
  it("lets a creator clear the official website and biography", async () => {
    vi.mocked(getAccountMembership).mockResolvedValue(null);
    vi.mocked(updateOwnedProfile).mockResolvedValue({ id: 12 } as never);
    await caller.update({
      profileId: 12,
      websiteUrl: "",
      bio: "",
      location: "",
    });
    expect(updateOwnedProfile).toHaveBeenCalledWith(
      7,
      12,
      expect.objectContaining({ websiteUrl: "", bio: "", location: "" })
    );
  });
});
