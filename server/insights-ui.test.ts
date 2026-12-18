import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { summarizeAnalytics } from "./analytics-model";

const state = vi.hoisted(() => ({
  authenticated: true,
  loading: false,
  data: undefined as unknown,
  queryLoading: false,
  error: undefined as unknown,
}));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    isAuthenticated: state.authenticated,
    loading: state.loading,
  }),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    analytics: {
      overview: {
        useQuery: () => ({
          data: state.data,
          isLoading: state.queryLoading,
          error: state.error,
          refetch: vi.fn(),
        }),
      },
    },
  },
}));
vi.mock("@/components/ProfileSwitcher", () => ({ default: () => null }));
vi.mock("wouter", () => ({
  useRoute: () => [true, { profileId: "1" }],
  Link: ({ href, children }: { href: string; children: React.ReactNode }) =>
    createElement("a", { href }, children),
}));
import Insights from "../client/src/pages/Insights";

beforeEach(() => {
  state.authenticated = true;
  state.loading = false;
  state.queryLoading = false;
  state.error = undefined;
  const summary = summarizeAnalytics(
    [
      {
        eventType: "node_open",
        nodeId: 1,
        signalId: null,
        occurredAt: new Date(),
      },
      {
        eventType: "node_click_list",
        nodeId: 2,
        signalId: null,
        occurredAt: new Date(),
      },
    ],
    [
      {
        id: 1,
        title: "Preview only",
        type: "web",
        targetUrl: "https://example.com",
        internalProfileId: null,
        isPublic: true,
      },
      {
        id: 2,
        title: "Clicked link",
        type: "web",
        targetUrl: "https://example.com",
        internalProfileId: null,
        isPublic: true,
      },
      {
        id: 3,
        title: "Zero click link",
        type: "web",
        targetUrl: "https://example.com",
        internalProfileId: null,
        isPublic: true,
      },
    ]
  );
  state.data = {
    ...summary,
    profile: { id: 1, username: "creator" },
    overview: {
      ...summary.overview,
      signals: 1,
      reactions: 2,
      comments: 3,
      followers: 4,
      connections: 5,
    },
    signalMetrics: [
      { id: 6, title: "My Signal", views: 1, shares: 2, protectedDownloads: 3 },
    ],
  };
});

describe("Insights rendered content", () => {
  it("distinguishes actual clicks from previews, ranks links including zeroes and keeps Signal metrics", () => {
    const html = renderToStaticMarkup(createElement(Insights));
    for (const text of [
      "Destination clicks",
      "Map detail previews",
      "Region explorations",
      "Clicks from the map",
      "Clicks from the list",
      "Portal shares",
      "Official website clicks",
      "Zero click link",
      "My Signal",
      "Signal reactions",
      "Protected downloads",
      "Followers",
      "Connections",
      "Last 7 days",
      "Last 30 days",
      "Last 90 days",
      "View daily values",
      "not unique visitors",
    ])
      expect(html).toContain(text);
    expect(html.indexOf("Clicked link")).toBeLessThan(
      html.indexOf("Preview only")
    );
    expect(html).toContain("A preview is not a click");
  });
  it("never renders creator data when signed out", () => {
    state.authenticated = false;
    const html = renderToStaticMarkup(createElement(Insights));
    expect(html).toContain("Sign in to continue");
    expect(html).not.toContain("My Signal");
    expect(html).not.toContain("Clicked link");
  });
  it("shows loading and errors instead of invented zero metrics", () => {
    state.data = undefined;
    state.queryLoading = true;
    expect(renderToStaticMarkup(createElement(Insights))).toContain(
      "Loading activity"
    );
    state.queryLoading = false;
    state.error = { data: { code: "NOT_FOUND" } };
    const html = renderToStaticMarkup(createElement(Insights));
    expect(html).toContain("This Profile is unavailable");
    expect(html).toContain("Try again");
    expect(html).not.toContain("Destination clicks");
  });
});
