import { createPrivateKey, sign } from "node:crypto";
import { ShuttleDispatchProviderError, type ShuttlePublicationDispatcher } from "./shuttle-publication-dispatch";

const PRODUCTION_REPOSITORY = "syu-kr/campus.syu.kr";
const PRODUCTION_WORKFLOW = "publish-shuttle-admin.yml";
const GITHUB_API = "https://api.github.com";

function githubPost(path: string, token: string, body: unknown) {
  return fetch(`${GITHUB_API}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2026-03-10",
    },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

export function createShuttleGitHubDispatcher(): ShuttlePublicationDispatcher {
  const mode = process.env.SHUTTLE_DISPATCH_TARGET;
  const repository = process.env.SHUTTLE_DISPATCH_GITHUB_REPOSITORY;
  const ref = process.env.SHUTTLE_DISPATCH_GITHUB_REF;
  const workflow = process.env.SHUTTLE_DISPATCH_GITHUB_WORKFLOW;
  const appId = process.env.SHUTTLE_DISPATCH_GITHUB_APP_ID;
  const installationId = process.env.SHUTTLE_DISPATCH_GITHUB_INSTALLATION_ID;
  const pem = process.env.SHUTTLE_DISPATCH_GITHUB_PRIVATE_KEY;
  if (!repository || !/^[a-z0-9-]+\/[a-z0-9_][a-z0-9_.-]*$/i.test(repository)
    || !ref || !/^[a-z0-9_][a-z0-9_./-]*$/i.test(ref) || ref.includes("..")
    || !workflow || !/^[a-z0-9_-]+\.ya?ml$/i.test(workflow)
    || !appId || !/^[1-9]\d*$/.test(appId) || !installationId || !/^[1-9]\d*$/.test(installationId)
    || !pem) {
    throw new Error("Invalid GitHub shuttle dispatch configuration");
  }
  const isProductionRepository = repository.toLowerCase() === PRODUCTION_REPOSITORY;
  if (mode === "production" ? !isProductionRepository || ref !== "main" || workflow !== PRODUCTION_WORKFLOW
    : mode !== "staging" || isProductionRepository) {
    throw new Error("Invalid GitHub shuttle dispatch target");
  }
  const key = createPrivateKey(pem.replace(/\\n/g, "\n"));
  if (key.asymmetricKeyType !== "rsa") throw new Error("Invalid GitHub shuttle dispatch private key");
  const repositoryName = repository.split("/")[1];

  async function mintInstallationToken() {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const claims = Buffer.from(JSON.stringify({ iss: appId, iat: now - 60, exp: now + 9 * 60 })).toString("base64url");
    const signed = `${header}.${claims}`;
    const jwt = `${signed}.${sign("RSA-SHA256", Buffer.from(signed), key).toString("base64url")}`;
    const response = await githubPost(`/app/installations/${installationId}/access_tokens`, jwt, {
      repositories: [repositoryName],
      permissions: { actions: "write" },
    });
    if (response.status !== 201) throw new ShuttleDispatchProviderError("installation-token", response.status, "GitHub installation token request failed");
    const body = await response.json() as {
      token?: string;
      repositories?: Array<{ full_name?: string }>;
      permissions?: Record<string, string>;
      expires_at?: string;
    };
    if (!body?.token || typeof body.token !== "string"
      || !Array.isArray(body.repositories) || body.repositories.length !== 1
      || body.repositories[0]?.full_name?.toLowerCase() !== repository?.toLowerCase()
      || body.permissions?.actions !== "write"
      || Object.entries(body.permissions).some(([permission, access]) => (
        permission !== "actions" && (permission !== "metadata" || access !== "read")
      ))
      || !(Date.parse(body.expires_at ?? "") > Date.now() + 20_000)) {
      throw new ShuttleDispatchProviderError("installation-token", response.status, "GitHub installation token scope could not be verified");
    }
    return body.token;
  }

  // One short-lived dispatcher instance handles a single relay invocation.
  let installationToken: Promise<string> | undefined;
  return async requestId => {
    if (!/^[a-f0-9]{64}$/.test(requestId)) throw new Error("Invalid shuttle publication request ID");
    installationToken ??= mintInstallationToken().catch(error => {
      installationToken = undefined;
      throw error;
    });
    const response = await githubPost(`/repos/${repository}/actions/workflows/${workflow}/dispatches`,
      await installationToken, { ref, inputs: { request_id: requestId } });
    if (response.status === 204) return {};
    if (response.status !== 200) throw new ShuttleDispatchProviderError("workflow-dispatch", response.status, "GitHub shuttle dispatch failed");
    const body = await response.json().catch(() => ({})) as { workflow_run_id?: number };
    const runId = body?.workflow_run_id;
    return runId && Number.isSafeInteger(runId) && runId > 0 ? { runId } : {};
  };
}
