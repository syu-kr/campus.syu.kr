// @vitest-environment node
import { generateKeyPairSync, sign } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifySchedulerOidc } from "./scheduler-oidc";

const target = { audience: "https://isolated.example.test/api/internal/job", subject: "123456789012345678901" };
const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const cert = keys.publicKey.export({ type: "spki", format: "pem" }).toString();
const issuer = "https://accounts.google.com";
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

function jwt(claims: Record<string, string | number> = {}, key = keys.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: issuer, sub: target.subject, aud: target.audience, iat: now - 10, exp: now + 300, ...claims };
  const body = `${encode({ alg: "RS256", kid: "fixture" })}.${encode(payload)}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), key).toString("base64url")}`;
}

function request(authorization?: string) {
  return new Request(target.audience, { headers: authorization === undefined ? {} : { authorization } });
}

describe("scheduled job Google OIDC", () => {
  beforeEach(() => {
    type CertResponse = Awaited<ReturnType<OAuth2Client["getFederatedSignonCertsAsync"]>>;
    vi.spyOn(OAuth2Client.prototype, "getFederatedSignonCertsAsync").mockResolvedValue({
      certs: { fixture: cert },
      format: "PEM" as CertResponse["format"],
    });
  });

  it("accepts only the signed token for the configured service account and audience", async () => {
    expect(await verifySchedulerOidc(request(`Bearer ${jwt()}`), target)).toBe(true);
  });

  it.each([
    ["an unrelated audience", { aud: "https://other.example.test" }],
    ["an unrelated account", { sub: "123456789012345678902" }],
    ["an unrelated issuer", { iss: "https://other.example.test" }],
    ["an already expired token even within library clock skew", { exp: Math.floor(Date.now() / 1000) - 5 }],
  ])("rejects %s", async (_why, claims) => {
    expect(await verifySchedulerOidc(request(`Bearer ${jwt(claims)}`), target)).toBe(false);
  });

  it("rejects a different signing key and avoids certificate fetch for malformed authorization or missing config", async () => {
    expect(await verifySchedulerOidc(request(`Bearer ${jwt({}, other.privateKey)}`), target)).toBe(false);
    const getCerts = vi.mocked(OAuth2Client.prototype.getFederatedSignonCertsAsync);
    getCerts.mockClear();
    expect(await verifySchedulerOidc(request(), target)).toBe(false);
    expect(await verifySchedulerOidc(request("Bearer invalid"), target)).toBe(false);
    expect(await verifySchedulerOidc(request(`Bearer ${jwt()}`), { ...target, subject: "" })).toBe(false);
    expect(getCerts).not.toHaveBeenCalled();
  });
});
