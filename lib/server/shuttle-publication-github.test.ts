// @vitest-environment node
import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createShuttleGitHubDispatcher } from "./shuttle-publication-github";

const repository = "fixture/shuttle-staging";
const requestId = "a".repeat(64);
const fetchMock = vi.fn<typeof fetch>();
let privateKey: string;

function installationToken(repositories = [{ full_name: repository }]) {
  return Response.json({ token: "test-installation-token", expires_at: "2099-01-01T00:00:00Z",
    repositories, permissions: { actions: "write", metadata: "read" } }, { status: 201 });
}

beforeAll(() => {
  privateKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
});

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SHUTTLE_DISPATCH_TARGET", "staging");
  vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_REPOSITORY", repository);
  vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_REF", "main");
  vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_WORKFLOW", "publish-shuttle-admin.yml");
  vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_APP_ID", "123");
  vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_INSTALLATION_ID", "456");
  vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_PRIVATE_KEY", privateKey);
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("GitHub shuttle publication dispatch", () => {
  it("requests narrowly scoped installation credentials and dispatches only the ID to the configured workflow", async () => {
    fetchMock.mockResolvedValueOnce(installationToken()).mockResolvedValueOnce(Response.json({ workflow_run_id: 42 }));
    expect(await createShuttleGitHubDispatcher()(requestId)).toEqual({ runId: 42 });
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://api.github.com/app/installations/456/access_tokens", expect.objectContaining({
      headers: expect.objectContaining({ Authorization: expect.stringMatching(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/) }),
      body: '{"repositories":["shuttle-staging"],"permissions":{"actions":"write"}}', redirect: "error",
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, `https://api.github.com/repos/${repository}/actions/workflows/publish-shuttle-admin.yml/dispatches`,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer test-installation-token", "X-GitHub-Api-Version": "2026-03-10" }),
        body: JSON.stringify({ ref: "main", inputs: { request_id: requestId } }), redirect: "error",
      }));
  });

  it("rejects unexpected repository access before sending a workflow request", async () => {
    fetchMock.mockResolvedValueOnce(installationToken([{ full_name: repository }, { full_name: "fixture/other" }]));
    await expect(createShuttleGitHubDispatcher()(requestId)).rejects.toThrow("scope could not be verified");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("requires distinct staging and production targets before making network calls", () => {
    vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_REPOSITORY", "SYU-KR/CAMPUS.SYU.KR");
    expect(() => createShuttleGitHubDispatcher()).toThrow("Invalid GitHub shuttle dispatch target");
    vi.stubEnv("SHUTTLE_DISPATCH_TARGET", "production");
    vi.stubEnv("SHUTTLE_DISPATCH_GITHUB_REF", "test-branch");
    expect(() => createShuttleGitHubDispatcher()).toThrow("Invalid GitHub shuttle dispatch target");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
