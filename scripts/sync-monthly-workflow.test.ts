// @vitest-environment node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/crawl-monthly.yml", "utf8").replace(/\r\n/g, "\n");
function stepFor(name: string): string {
  return workflow.split("      - name: " + name + "\n")[1].split("\n      - name:")[0];
}

function scriptFor(name: string): string {
  return stepFor(name).split("        run: |\n")[1].replace(/^          /gm, "");
}

const checkChanges = scriptFor("Check monthly data changes");
const checkApp = scriptFor("Check monthly App registration");
const verifyAccess = scriptFor("Verify monthly App access");
const prepareBranch = scriptFor("Prepare monthly data branch");
const openPullRequest = scriptFor("Open monthly crawl pull request");
const reportRecovery = scriptFor("Report manual monthly pull request recovery");
const bash = process.platform === "win32" ? path.join(process.env.ProgramFiles ?? "C:/Program Files", "Git/bin/bash.exe") : "bash";
const localWindowsBashTimeout = process.platform === "win32" && !process.env.CI ? 15_000 : undefined;
const roots: string[] = [];
const expectedHead = "1111111111111111111111111111111111111111";
const stagedDiff = "fixed data diff";
// Check both attempts independently against the staged content without repeating the first run.
const expectedBranch = "automation/monthly-reference-data-" + createHash("sha256").update(stagedDiff).digest("hex");
const mocked = `git() {
  [[ "$GH_TOKEN" == "workflow-test-token" ]] || return 92
  if [[ "$*" == "diff --name-only -z HEAD" ]]; then printf '%s\\0' "$MOCK_PATH"; return 0; fi
  if [[ "$*" == "ls-files --others --exclude-standard -z" ]]; then return 0; fi
  if [[ "$1" == "config" || "$*" == "add -- public/data/phone-numbers.json public/data/schedules-major.json" ]]; then return 0; fi
  if [[ "$*" == "diff --cached --quiet" ]]; then [[ "$MOCK_CASE" == "unchanged" ]]; return $?; fi
  if [[ "$*" == "diff --cached --binary -- public/data/phone-numbers.json public/data/schedules-major.json" ]]; then printf '%s' '${stagedDiff}'; return 0; fi
  if [[ "$1" == "ls-remote" ]]; then
    if [[ "$MOCK_CASE" == "remote-failure" ]]; then echo "git $*" >> "$MOCK_TRACE"; return 28; fi
    if grep -q '^git push ' "$MOCK_TRACE"; then
      echo "git $*" >> "$MOCK_TRACE"
      case "$MOCK_CASE" in
        push-ack-lost) printf '%s\\t%s\\n' '${expectedHead}' "$4";;
        push-head-mismatch) printf '%s\\t%s\\n' '2222222222222222222222222222222222222222' "$4";;
        push-lookup-failed) printf '%s\\t%s\\n' '${expectedHead}' "$4"; return 28;;
      esac
      return 0
    fi
    case "$MOCK_CASE" in existing|pr-recovery|data-conflict|unexpected-remote-diff) echo 'existing-remote-sha';; esac
    return 0
  fi
  if [[ "$*" == "rev-parse HEAD" ]]; then echo '${expectedHead}'; return 0; fi
  if [[ "$*" == "rev-parse FETCH_HEAD" ]]; then echo 'existing-remote-sha'; return 0; fi
  if [[ "$1" == "fetch" ]]; then return 0; fi
  if [[ "$2 $3 $4" == "--cached --quiet FETCH_HEAD" ]]; then [[ "$MOCK_CASE" != "data-conflict" ]]; return $?; fi
  case "$1" in
    switch|commit) echo "git $*" >> "$MOCK_TRACE"; return 0;;
    push)
      echo "git $*" >> "$MOCK_TRACE"
      [[ "$MOCK_CASE" == push-* ]] && return 128
      return 0;;
  esac
  return 90
}
gh() {
  echo "gh $*" >> "$MOCK_TRACE"
  if [[ "$1 $2" == "api repos/syu-kr/campus.syu.kr/compare/main...existing-remote-sha" ]]; then
    [[ "$GH_TOKEN" == "workflow-test-token" ]] || return 93
    if [[ "$MOCK_CASE" == "unexpected-remote-diff" ]]; then echo false; else echo true; fi
    return 0
  fi
  [[ "$GH_TOKEN" == "app-test-token" ]] || return 94
  if [[ "$*" == "api --method GET repos/syu-kr/campus.syu.kr/git/ref/heads/main --silent" ||
        "$*" == "api --method GET repos/syu-kr/campus.syu.kr/pulls?per_page=1 --silent" ]]; then
    [[ "$MOCK_CASE" != "read-denied" ]] || return 39
    return 0
  fi
  if [[ "$1 $2 $3" == "api --method GET" ]]; then
    if [[ "$MOCK_CASE" == "existing" ]] || { [[ "$MOCK_CASE" == "concurrent-create" ]] && grep -q 'gh api --method POST' "$MOCK_TRACE"; }; then
      echo 42
    fi
    return 0
  fi
  if [[ "$1 $2 $3" == "api --method POST" ]]; then
    case "$MOCK_CASE" in create-denied|concurrent-create) return 37;; esac
    echo 'https://github.com/syu-kr/campus.syu.kr/pull/42'
    return 0
  fi
  return 91
}
`;
afterEach(() => {
  for (const root of roots.splice(0)) {
    if (path.dirname(path.resolve(root)) !== path.resolve(os.tmpdir()) || !path.basename(root).startsWith("monthly-workflow-")) throw new Error("Unexpected fixture directory");
    rmSync(root, { recursive: true, force: true });
  }
});

const fullPrecheckScenarios = new Set([
  "normal",
  "unchanged",
  "missing-id",
  "missing-key",
  "token-denied",
  "missing-token",
  "read-denied",
]);

function run(scenario: string, attempt = "1", changedPath = "public/data/schedules-major.json") {
  const cwd = mkdtempSync(path.join(os.tmpdir(), "monthly-workflow-"));
  roots.push(cwd);
  const trace = path.join(cwd, "trace");
  const output = path.join(cwd, "output");
  const summary = path.join(cwd, "summary");
  for (const file of [trace, output, summary]) writeFileSync(file, "");
  const env = {
    ...process.env,
    MOCK_CASE: scenario,
    MOCK_PATH: changedPath,
    MOCK_TRACE: trace,
    GITHUB_RUN_ID: "100",
    GITHUB_RUN_ATTEMPT: attempt,
    GITHUB_REPOSITORY: "syu-kr/campus.syu.kr",
    GITHUB_REPOSITORY_OWNER: "syu-kr",
    GITHUB_OUTPUT: output,
    GITHUB_STEP_SUMMARY: summary,
    HAS_CLIENT_ID: String(scenario !== "missing-id"),
    HAS_PRIVATE_KEY: String(scenario !== "missing-key"),
  };
  const execute = (script: string, token: string, branch = "") => {
    const result = spawnSync(bash, ["--noprofile", "--norc", "-e", "-o", "pipefail", "-c", mocked + script], {
      cwd, encoding: "utf8", env: { ...env, GH_TOKEN: token, MONTHLY_BRANCH: branch },
    });
    if (result.error) throw result.error;
    expect(result.signal, result.stderr).toBeNull();
    expect(result.status, result.stderr).toBeTypeOf("number");
    return result;
  };

  function prepare() {
    // Post-access branch and PR recovery cases share the staged diff and registered App tested in the full flow.
    if (fullPrecheckScenarios.has(scenario) || changedPath !== "public/data/schedules-major.json") {
      const changes = execute(checkChanges, "workflow-test-token");
      if (changes.status !== 0 || !readFileSync(output, "utf8").includes("changed=true")) return changes;
      const registration = execute(checkApp, "");
      if (registration.status !== 0) return registration;
      if (scenario === "token-denied") return { ...registration, status: 38 };
    }
    const access = execute(verifyAccess, scenario === "missing-token" ? "" : "app-test-token");
    return access.status === 0 ? execute(prepareBranch, "workflow-test-token") : access;
  }
  let result = prepare();
  const branch = readFileSync(output, "utf8").match(/^branch=(.+)$/m)?.[1];
  if (result.status === 0 && branch) {
    result = execute(openPullRequest, "app-test-token", branch);
    if (result.status !== 0) execute(reportRecovery, "", branch);
  }
  return { ...result, calls: readFileSync(trace, "utf8"), summary: readFileSync(summary, "utf8"), branch };
}

describe("reviewed monthly crawl PR", () => {
  it("runs only on trusted main and preserves data validation before opening a PR", () => {
    expect(workflow).toContain("github.repository == 'syu-kr/campus.syu.kr' && github.ref == 'refs/heads/main'");
    expect(workflow.indexOf("python scripts/check_monthly_crawl_data.py")).toBeLessThan(workflow.indexOf("Prepare monthly data branch"));
    expect(workflow).not.toContain("--publish");
    expect(workflow).toContain("shell: bash");
  });

  it("scopes the pinned App token to reading refs and writing pull requests in this repository", () => {
    const token = stepFor("Create monthly pull request token");
    expect(token).toContain("if: inputs.check_app_only == true || steps.monthly_diff.outputs.changed == 'true'");
    expect(token).toMatch(/uses: actions\/create-github-app-token@[a-f0-9]{40}/);
    expect(token).toContain("owner: syu-kr");
    expect(token).toContain("repositories: campus.syu.kr");
    expect(token.match(/permission-.*:/g)).toEqual(["permission-contents:", "permission-pull-requests:"]);
    expect(token).toContain("permission-contents: read");
    expect(token).toContain("permission-pull-requests: write");
    expect(stepFor("Open monthly crawl pull request")).toContain("GH_TOKEN: ${{ steps.monthly_pr_token.outputs.token }}");
    expect(stepFor("Report manual monthly pull request recovery")).toContain("if: failure() && steps.monthly_branch.outputs.branch != ''");
    expect(workflow).not.toMatch(/^  pull-requests: write$/m);
  });

  it("checks App access before push and skips data operations on a check-only dispatch", () => {
    for (const name of ["Checkout code", "Run phone directory crawler", "Run academic schedule crawler",
      "Check monthly data changes", "Prepare monthly data branch"]) {
      expect(stepFor(name)).toContain("if: inputs.check_app_only != true");
    }
    expect(stepFor("Open monthly crawl pull request")).toContain("if: steps.monthly_branch.outputs.branch != ''");
    expect(workflow.indexOf("Verify monthly App access")).toBeLessThan(workflow.indexOf("Prepare monthly data branch"));
    expect(verifyAccess).not.toContain("POST");
  });

  it("creates one data-only branch and reviewed PR", () => {
    const result = run("normal", "1");
    expect(result.status, result.stderr).toBe(0);
    expect(result.calls.match(/git push /g)).toHaveLength(1);
    expect(result.calls.match(/gh api --method POST /g)).toHaveLength(1);
    expect(result.branch).toBe(expectedBranch);
  }, localWindowsBashTimeout);

  it("opens the PR after a failed push when the remote branch is at the expected commit", () => {
    const result = run("push-ack-lost");
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("/pull/42");
    expect(result.calls).toContain(`git ls-remote --heads origin refs/heads/${result.branch}`);
    expect(result.calls.match(/git push /g)).toHaveLength(1);
    expect(result.calls.match(/gh api --method POST /g)).toHaveLength(1);
    expect(result.summary).toContain("Main ref and PR list are readable");
  }, localWindowsBashTimeout);

  it.each([
    ["push-head-mismatch", "The remote branch points to a different commit."],
    ["push-lookup-failed", "The remote branch could not be read."],
    ["push-branch-missing", "The remote lookup returned no candidate branch."],
  ])("keeps the run failed and reports the candidate after %s", (scenario, reason) => {
    const result = run(scenario);
    expect(result.status).toBe(128);
    expect(result.branch).toBeUndefined();
    expect(result.calls.match(/git push /g)).toHaveLength(1);
    expect(result.calls).not.toMatch(/gh api --method POST|state=open/);
    expect(result.summary).toContain(reason);
    expect(result.summary).toContain(`Expected commit \`${expectedHead}\` on \`refs/heads/automation/monthly-reference-data-`);
    expect(result.summary).not.toContain("open a PR manually");
  }, localWindowsBashTimeout);

  it("uses the same content branch across attempts", () => {
    const result = run("normal", "2");
    expect(result.status, result.stderr).toBe(0);
    expect(result.branch).toBe(expectedBranch);
    expect(result.calls.match(/git push /g)).toHaveLength(1);
    expect(result.calls.match(/gh api --method POST /g)).toHaveLength(1);
  }, localWindowsBashTimeout);

  it("reuses an existing matching PR without committing or pushing again", () => {
    const result = run("existing");
    expect(result.status, result.stderr).toBe(0);
    expect(result.branch).toBe(expectedBranch);
    expect(result.calls).toContain("compare/main...existing-remote-sha");
    expect(result.calls.match(/state=open/g)).toHaveLength(1);
    expect(result.stdout).toContain("#42");
    expect(result.calls).not.toMatch(/git (commit|push)|gh api --method POST/);
  }, localWindowsBashTimeout);

  it("recovers PR creation after the data branch was already pushed", () => {
    const result = run("pr-recovery");
    expect(result.status, result.stderr).toBe(0);
    expect(result.calls).toContain("gh api --method POST");
    expect(result.calls).not.toMatch(/git (commit|push)/);
  }, localWindowsBashTimeout);

  it("reuses the open PR when one appears during creation", () => {
    const result = run("concurrent-create");
    expect(result.status, result.stderr).toBe(0);
    expect(result.branch).toBe(expectedBranch);
    expect(result.calls.match(/state=open/g)).toHaveLength(2);
    expect(result.calls.match(/gh api --method POST /g)).toHaveLength(1);
    expect(result.stdout).toContain("#42");
    expect(result.summary).toContain("Main ref and PR list are readable");
  }, localWindowsBashTimeout);

  it("does nothing for an unchanged dataset", () => {
    const result = run("unchanged");
    expect(result.status, result.stderr).toBe(0);
    expect(result.calls).toBe("");
    expect(result.branch).toBeUndefined();
  }, localWindowsBashTimeout);

  it.each([
    "app/page.tsx",
    "public/data/phone-unexpected/nested.json",
    "public/data/phone-extra.json",
    "public/data/schedules-extra.json",
  ])("rejects a change outside the monthly files: %s", changed => {
    const result = run("normal", "1", changed);
    expect(result.status, result.stderr).toBe(1);
    expect(result.stdout).toContain(`Refusing a change outside monthly data: ${changed}`);
    expect(result.branch).toBeUndefined();
    expect(result.calls).toBe("");
  }, localWindowsBashTimeout);

  it.each([
    ["data-conflict", 1, "Existing monthly branch has different data; refusing to replace it."],
    ["remote-failure", 28, ""],
    ["unexpected-remote-diff", 1, "Existing monthly branch has changes outside monthly data."],
  ] as const)("does not overwrite or create a PR after %s", (scenario, status, reason) => {
    const result = run(scenario);
    expect(result.status, result.stderr).toBe(status);
    expect(result.branch).toBeUndefined();
    if (scenario === "remote-failure") {
      expect(result.calls).toContain(`git ls-remote --heads origin refs/heads/${expectedBranch}`);
    } else {
      expect(result.stdout).toContain(reason);
    }
    expect(result.calls).not.toMatch(/git (commit|push)|gh api --method POST|state=open/);
  }, localWindowsBashTimeout);

  it.each([["missing-id", 1], ["missing-key", 1], ["token-denied", 38], ["missing-token", 1], ["read-denied", 39]] as const)(
    "does not leave an orphan branch after %s", (scenario, status) => {
      const result = run(scenario);
      expect(result.status).toBe(status);
      expect(result.branch).toBeUndefined();
      expect(result.calls).not.toMatch(/git (commit|push)|gh api --method POST/);
      if (scenario === "missing-id" || scenario === "missing-key") expect(result.summary).toContain("blocked before push");
    },
    localWindowsBashTimeout,
  );

  it("keeps the data branch and reports the manual path after PR creation fails", () => {
    const scenario = "create-denied";
    const result = run(scenario);
    expect(result.status).toBe(37);
    expect(result.calls).toContain("git push");
    expect(result.calls).toContain("gh api --method POST");
    expect(result.summary).toContain("https://github.com/syu-kr/campus.syu.kr/compare/main..." + result.branch + "?expand=1");
  }, localWindowsBashTimeout);
});
