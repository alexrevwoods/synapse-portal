import {
  isReservedHandle,
  reservedHandleMessage,
} from "../../../shared/portalPaths";

export function safeNextPath(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return "/discover";
  try {
    const url = new URL(value, "https://whoarewe.local");
    if (
      url.origin !== "https://whoarewe.local" ||
      ["/access", "/join"].includes(url.pathname)
    )
      return "/discover";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/discover";
  }
}

export function portalNameError(displayName: string, username: string) {
  if (displayName.trim().length < 2 || displayName.trim().length > 120)
    return "Use a display name between 2 and 120 characters.";
  if (!/^[a-zA-Z0-9_]{2,48}$/.test(username.trim()))
    return "Use a handle of 2–48 letters, numbers, or underscores.";
  if (isReservedHandle(username)) return reservedHandleMessage;
  return null;
}

export function destinationError(
  destinations: { title: string; url: string }[]
) {
  for (const destination of destinations) {
    if (!destination.title.trim() && !destination.url.trim()) continue;
    if (!destination.title.trim() || !destination.url.trim())
      return "Give each destination both a title and a link, or leave it empty.";
    if (destination.title.trim().length > 120)
      return "Keep destination titles within 120 characters.";
    try {
      const url = new URL(destination.url.trim());
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        /[\u0000-\u0020\u007f\\]/.test(destination.url.trim()) ||
        destination.url.trim().length > 2048
      )
        throw new Error();
    } catch {
      return "Use a full destination link starting with https:// or http://.";
    }
  }
  return null;
}
