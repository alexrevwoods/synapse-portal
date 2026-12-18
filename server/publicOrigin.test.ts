import { describe, expect, it } from "vitest";
import type { Request } from "express";
import { publicOrigin } from "./publicOrigin";

const request = (headers: Record<string, string>) =>
  ({ protocol: "http", get: (name: string) => headers[name] }) as Request;
describe("canonical origin", () => {
  it("uses the public domain rather than the downstream proxy", () => {
    expect(
      publicOrigin(
        request({
          "x-original-host": "WhoAreWe.mediarevolution.ca:443",
          "x-forwarded-host": "internal:3000",
        })
      )
    ).toEqual("https://whoarewe.mediarevolution.ca");
  });
  it("supports HTTPS Preview and HTTP localhost", () => {
    expect(
      publicOrigin(
        request({
          "x-forwarded-host": "example.manus.computer",
          host: "127.0.0.1:3000",
        })
      )
    ).toEqual("https://example.manus.computer");
    expect(publicOrigin(request({ host: "localhost:3000" }))).toEqual(
      "http://localhost:3000"
    );
  });
  it("rejects ambiguous authorities", () => {
    expect(() =>
      publicOrigin(request({ "x-original-host": "one.example,other.example" }))
    ).toThrow();
  });
});
