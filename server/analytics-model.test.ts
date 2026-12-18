import { describe, expect, it } from "vitest";
import { portalTrackInput, summarizeAnalytics } from "./analytics-model";

const now = new Date("2026-12-18T12:00:00Z");
const node = (id: number, title = `Node ${id}`) => ({
  id,
  title,
  type: "link",
  targetUrl: "https://example.com",
  internalProfileId: null,
  isPublic: true,
});
const event = (
  eventType: string,
  occurredAt = "2026-12-18T10:00:00Z",
  nodeId: number | null = null,
  signalId: number | null = null
) => ({ eventType, nodeId, signalId, occurredAt: new Date(occurredAt) });

describe("public interaction contract", () => {
  it.each(["node_open", "node_click_map", "node_click_list", "region_focus"])(
    "requires a source Node for %s",
    eventType => {
      expect(
        portalTrackInput.safeParse({ username: "owner", eventType }).success
      ).toBe(false);
      expect(
        portalTrackInput.safeParse({ username: "owner", eventType, nodeId: 4 })
          .success
      ).toBe(true);
      expect(
        portalTrackInput.safeParse({
          username: "owner",
          eventType,
          nodeId: 4,
          signalId: 8,
        }).success
      ).toBe(false);
    }
  );
  it.each(["portal_view", "portal_share", "website_click"])(
    "rejects unrelated IDs on %s",
    eventType => {
      expect(
        portalTrackInput.safeParse({ username: "owner", eventType }).success
      ).toBe(true);
      expect(
        portalTrackInput.safeParse({ username: "owner", eventType, nodeId: 4 })
          .success
      ).toBe(false);
      expect(
        portalTrackInput.safeParse({
          username: "owner",
          eventType,
          signalId: 8,
        }).success
      ).toBe(false);
    }
  );
  it("keeps Signal targets separate and disallows non-interaction events", () => {
    expect(
      portalTrackInput.safeParse({
        username: "owner",
        eventType: "signal_view",
        signalId: 8,
      }).success
    ).toBe(true);
    expect(
      portalTrackInput.safeParse({
        username: "owner",
        eventType: "signal_view",
      }).success
    ).toBe(false);
    for (const eventType of [
      "pan",
      "hover",
      "zoom",
      "node_click",
      "signal_download",
    ])
      expect(
        portalTrackInput.safeParse({ username: "owner", eventType }).success
      ).toBe(false);
  });
});

describe("aggregate activity", () => {
  it("separates previews, map/list clicks, region exploration and legacy Signal metrics", () => {
    const result = summarizeAnalytics(
      [
        event("node_open", undefined, 1),
        event("node_click_map", undefined, 1),
        event("node_click_list", undefined, 2),
        event("region_focus", undefined, 1),
        event("portal_view"),
        event("portal_share"),
        event("website_click"),
        event("signal_view", undefined, null, 7),
        event("signal_share", undefined, null, 7),
        event("signal_download", undefined, null, 7),
      ],
      [node(1), node(2), node(3)],
      7,
      now
    );
    expect(result.overview).toMatchObject({
      portalViews: 1,
      nodeOpens: 1,
      nodeClicks: 2,
      mapClicks: 1,
      listClicks: 1,
      regionFocus: 1,
      portalShares: 1,
      websiteClicks: 1,
      signalViews: 1,
      signalShares: 1,
      protectedDownloads: 1,
    });
    expect(result.nodeMetrics).toHaveLength(3);
    expect(result.nodeMetrics[2]).toMatchObject({ id: 3, clicks: 0, opens: 0 });
    expect(result.activity.at(-1)).toMatchObject({
      views: 1,
      nodeClicks: 2,
      nodeOpens: 1,
    });
  });
  it("ranks real clicks above previews and retains zero-click links", () => {
    const result = summarizeAnalytics(
      [
        event("node_open", undefined, 1),
        event("node_open", undefined, 1),
        event("node_click_list", undefined, 2),
      ],
      [node(1), node(2), node(3)],
      7,
      now
    );
    expect(result.nodeMetrics.map(n => n.id)).toEqual([2, 1, 3]);
    expect(result.nodeOpens[0].id).toBe(1);
  });
  it("uses UTC boundaries, zero-fills daily values, and excludes future and out-of-range rows", () => {
    const result = summarizeAnalytics(
      [
        event("portal_view", "2026-12-11T23:59:59Z"),
        event("portal_view", "2026-12-12T00:00:00Z"),
        event("portal_view", "2026-12-18T12:00:00Z"),
        event("portal_view", "2026-12-18T12:00:01Z"),
      ],
      [],
      7,
      now
    );
    expect(result.period.start).toBe("2026-12-12T00:00:00.000Z");
    expect(result.overview.portalViews).toBe(2);
    expect(result.activity).toHaveLength(7);
    expect(result.activity[0].views).toBe(1);
    expect(result.activity[1].views).toBe(0);
    expect(result.activity.at(-1)?.views).toBe(1);
  });
  it("changes range totals and returns exactly the selected number of real daily buckets", () => {
    const rows = [event("portal_view", "2026-11-20T00:00:00Z")];
    expect(summarizeAnalytics(rows, [], 7, now).overview.portalViews).toBe(0);
    expect(summarizeAnalytics(rows, [], 30, now).overview.portalViews).toBe(1);
    expect(summarizeAnalytics(rows, [], 90, now).activity).toHaveLength(90);
  });
});
