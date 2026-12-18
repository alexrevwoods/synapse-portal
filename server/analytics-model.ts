import { z } from "zod";

export const portalEventTypes = [
  "portal_view",
  "node_open",
  "signal_view",
  "node_click_map",
  "node_click_list",
  "region_focus",
  "portal_share",
  "website_click",
] as const;
export type AnalyticsEventType =
  | (typeof portalEventTypes)[number]
  | "signal_share"
  | "signal_download";
export const nodeEventTypes = new Set<string>([
  "node_open",
  "node_click_map",
  "node_click_list",
  "region_focus",
]);
export const anonymousEventTypes = new Set<string>([
  "node_click_map",
  "node_click_list",
  "region_focus",
  "portal_share",
  "website_click",
]);

export function validEventTargets(input: {
  eventType: string;
  nodeId?: number | null;
  signalId?: number | null;
}) {
  if (
    ![...portalEventTypes, "signal_share", "signal_download"].includes(
      input.eventType
    )
  )
    return false;
  if (nodeEventTypes.has(input.eventType))
    return Boolean(input.nodeId) && !input.signalId;
  if (input.eventType.startsWith("signal_"))
    return Boolean(input.signalId) && !input.nodeId;
  return !input.nodeId && !input.signalId;
}

export const portalTrackInput = z
  .object({
    username: z
      .string()
      .trim()
      .min(2)
      .max(48)
      .regex(/^@?[a-zA-Z0-9_]+$/),
    eventType: z.enum(portalEventTypes),
    // Negative keys denote server-derived account links, not writable Nodes.
    nodeId: z
      .number()
      .int()
      .min(-2147483647)
      .max(2147483647)
      .refine(id => id !== 0)
      .optional(),
    signalId: z.number().int().positive().optional(),
    // Accepted for older clients; new interactions never persist these identifiers.
    visitorId: z.string().trim().max(96).optional(),
    sessionId: z.string().trim().max(96).optional(),
  })
  .refine(validEventTargets, {
    message: "Provide only the public target required for this event",
  });

export type AnalyticsDays = 7 | 30 | 90;
type Event = {
  eventType: string;
  nodeId: number | null;
  signalId: number | null;
  occurredAt: Date;
};
type Node = {
  id: number;
  title: string;
  isPublic: boolean;
  type: string;
  targetUrl: string | null;
  internalProfileId: number | null;
};

/** Calendar days are UTC throughout; the current day is explicitly a partial day. */
export function summarizeAnalytics(
  events: Event[],
  nodes: Node[],
  days: AnalyticsDays = 30,
  now = new Date()
) {
  const end = new Date(now);
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  start.setUTCDate(start.getUTCDate() - days + 1);
  const selectedEvents = events.filter(
    event => event.occurredAt >= start && event.occurredAt <= end
  );
  const count = (type: string, rows = selectedEvents) =>
    rows.filter(event => event.eventType === type).length;
  const activity = Array.from({ length: days }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    const date = day.toISOString().slice(0, 10);
    const rows = selectedEvents.filter(
      event => event.occurredAt.toISOString().slice(0, 10) === date
    );
    return {
      date,
      label: new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(day),
      views: count("portal_view", rows),
      nodeOpens: count("node_open", rows),
      nodeClicks:
        count("node_click_map", rows) + count("node_click_list", rows),
      mapClicks: count("node_click_map", rows),
      listClicks: count("node_click_list", rows),
      regionFocus: count("region_focus", rows),
      signalViews: count("signal_view", rows),
    };
  });
  const nodeMetrics = nodes
    .map(node => {
      const rows = selectedEvents.filter(event => event.nodeId === node.id);
      const mapClicks = count("node_click_map", rows);
      const listClicks = count("node_click_list", rows);
      return {
        id: node.id,
        title: node.title,
        isPublic: node.isPublic,
        type: node.type,
        hasDestination: Boolean(node.targetUrl || node.internalProfileId),
        opens: count("node_open", rows),
        mapClicks,
        listClicks,
        clicks: mapClicks + listClicks,
        regionFocus: count("region_focus", rows),
      };
    })
    .sort(
      (a, b) =>
        b.clicks - a.clicks ||
        b.opens - a.opens ||
        a.title.localeCompare(b.title) ||
        a.id - b.id
    );
  return {
    selectedEvents,
    period: {
      days,
      start: start.toISOString(),
      end: end.toISOString(),
      timeZone: "UTC" as const,
    },
    overview: {
      portalViews: count("portal_view"),
      nodeOpens: count("node_open"),
      nodeClicks: count("node_click_map") + count("node_click_list"),
      mapClicks: count("node_click_map"),
      listClicks: count("node_click_list"),
      regionFocus: count("region_focus"),
      portalShares: count("portal_share"),
      websiteClicks: count("website_click"),
      signalViews: count("signal_view"),
      signalShares: count("signal_share"),
      protectedDownloads: count("signal_download"),
    },
    activity,
    nodeMetrics,
    nodeOpens: [...nodeMetrics].sort((a, b) => b.opens - a.opens),
  };
}
