import type { Request } from "express";

/** Only trust the gateway's single public host or a valid preview/local authority. */
export function publicOrigin(req: Request) {
  const original = req.get("x-original-host");
  const host = (
    original ||
    req.get("x-forwarded-host") ||
    req.get("host") ||
    ""
  )
    .trim()
    .toLowerCase();
  const scheme = req
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim()
    .toLowerCase();
  const local = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host);
  const valid =
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::443)?$/.test(
      host
    );
  const preview =
    /\.(?:manus\.computer|manuspre\.computer|manuscomputer\.ai)$/.test(host);
  if (!local && !(valid && (original || preview)))
    throw new Error("Invalid public host");
  return `${local && scheme !== "https" && req.protocol !== "https" ? "http" : "https"}://${host.replace(/:443$/, "")}`;
}
