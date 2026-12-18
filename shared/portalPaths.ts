// Public handles occupy the first URL segment, alongside fixed app and asset routes.
const reserved = new Set([
  "404",
  "__manus__",
  "access",
  "account",
  "api",
  "assets",
  "brand",
  "builder",
  "discover",
  "feed",
  "insights",
  "join",
  "moderation",
  "network",
  "notifications",
  "onboarding",
  "signals",
  "skins",
  "social",
  "src",
  "timeline",
]);

export const reservedHandleMessage =
  "That handle is used by WhoAreWe. Choose a different one.";

export function isReservedHandle(handle: string) {
  return reserved.has(handle.trim().toLowerCase());
}
