export type BuilderNode = {
  id: number;
  type:
    | "identity"
    | "social"
    | "web"
    | "content"
    | "conversion"
    | "portal"
    | "event"
    | "product"
    | "booking"
    | "team";
  title: string;
  subtitle: string | null;
  description: string | null;
  targetUrl: string | null;
  internalProfileId: number | null;
  positionX: number;
  positionY: number;
  accentColor: string | null;
  isPublic: boolean;
  portalRelationshipType?:
    | "related"
    | "brand"
    | "team"
    | "project"
    | "community"
    | "location"
    | null;
  portalRelationshipLabel?: string | null;
  linkedPortal?: {
    username: string;
    displayName: string;
    isPublished: boolean;
  } | null;
};
export const nodeOptions = [
  ["web", "Website"],
  ["content", "Content"],
  ["social", "Social account"],
  ["identity", "Connected identity"],
  ["conversion", "Contact or CTA"],
  ["portal", "Portal destination"],
  ["event", "Event"],
  ["product", "Product"],
  ["booking", "Booking"],
  ["team", "Team"],
] as const;
export const relationshipOptions = [
  ["related", "Related identity"],
  ["brand", "Brand family"],
  ["team", "Team space"],
  ["project", "Project space"],
  ["community", "Community space"],
  ["location", "Location space"],
] as const;
export const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
export function normalizeDestination(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/[\u0000-\u0020\u007f\\]/.test(value))
    throw new Error(
      "Remove spaces or special characters from the destination."
    );
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(value)
    ? value
    : `https://${value}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error(
      "Enter a valid website, email (mailto:), or phone (tel:) link."
    );
  }
  if (!["https:", "http:", "mailto:", "tel:"].includes(url.protocol))
    throw new Error("Use https://, http://, mailto:, or tel: links only.");
  if (url.username || url.password)
    throw new Error("Links must not contain a username or password.");
  if (["http:", "https:"].includes(url.protocol) && !url.hostname)
    throw new Error("Enter a website address.");
  if (["mailto:", "tel:"].includes(url.protocol) && !url.pathname)
    throw new Error("Add an email address or phone number.");
  if (candidate.length > 2048)
    throw new Error("Keep the destination under 2,048 characters.");
  return candidate;
}
export function draftKey(
  accountId: number,
  profileId: number,
  section: string
) {
  return `whoarewe:builder:v2:${accountId}:${profileId}:${section}`;
}
export type Position = { nodeId: number; positionX: number; positionY: number };
/** A staggered grid with a clear lane around the identity root; unlike a ring it scales beyond six links. */
export function arrangePositions(ids: number[]): Position[] {
  if (!ids.length) return [];
  const columns = ids.length <= 6 ? 2 : 3;
  const rows = Math.ceil(ids.length / columns);
  return ids.map((nodeId, index) => {
    const row = Math.floor(index / columns),
      column = index % columns;
    const ratio = rows === 1 ? 0 : row / (rows - 1);
    const y =
      rows === 1 ? 26 : ratio < 0.5 ? 14 + ratio * 48 : 62 + (ratio - 0.5) * 48;
    return {
      nodeId,
      positionX: Math.round(17 + (column / (columns - 1)) * 66),
      positionY: Math.round(clamp(y, 8, 92)),
    };
  });
}
export function nextPosition(
  nodes: Array<{ positionX: number; positionY: number }>
) {
  const candidates = arrangePositions(
    Array.from({ length: Math.max(8, nodes.length + 2) }, (_, i) => i)
  );
  const distance = (p: Position) =>
    Math.min(
      ...[{ positionX: 50, positionY: 50 }, ...nodes].map(n =>
        Math.hypot(n.positionX - p.positionX, n.positionY - p.positionY)
      )
    );
  return candidates.sort((a, b) => distance(b) - distance(a))[0];
}
export function mapPoint(
  clientX: number,
  clientY: number,
  bounds: { left: number; top: number; width: number; height: number },
  zoom: number,
  pan: { x: number; y: number }
) {
  return {
    positionX: Math.round(
      clamp(
        50 +
          (((clientX - bounds.left) / bounds.width) * 100 - 50 - pan.x) / zoom,
        5,
        95
      )
    ),
    positionY: Math.round(
      clamp(
        50 +
          (((clientY - bounds.top) / bounds.height) * 100 - 50 - pan.y) / zoom,
        8,
        92
      )
    ),
  };
}
