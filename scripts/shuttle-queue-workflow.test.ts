// @vitest-environment node
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/publish-shuttle-admin.yml", "utf8").replace(/\r\n/g, "\n");
const bash = process.platform === "win32" ? path.join(process.env.ProgramFiles ?? "C:/Program Files", "Git/bin/bash.exe") : "bash";
const sha = "a".repeat(40), other = "b".repeat(40);

describe("shuttle queue recovery after main push CI", () => {
  it("accepts only the current repository's successful main push for the additional trigger", () => {
    expect(workflow).toContain("workflow_run:\n    workflows: [CI]\n    types: [completed]\n    branches: [main]");
    expect(workflow).toContain(`(github.event_name != 'workflow_run' ||
       (github.event.workflow_run.event == 'push' &&
        github.event.workflow_run.conclusion == 'success' &&
        github.event.workflow_run.head_repository.full_name == github.repository &&
        github.event.workflow_run.head_branch == 'main' &&
        github.event.workflow_run.head_sha == github.sha))`);
    expect(workflow).toContain("github.repository != 'syu-kr/campus.syu.kr' && github.event_name == 'workflow_dispatch'");
    expect(workflow).toContain("vars.SHUTTLE_PUBLICATION_STAGING == '1' && inputs.request_id != ''");
    expect(workflow).toContain("group: public-data-firebase\n      cancel-in-progress: false\n      queue: max");
    expect(workflow).toContain("ref: ${{ github.sha }}");
    expect(workflow).toContain("SOURCE_SHA: ${{ github.sha }}");
    expect(workflow).toContain("cron: '*/5 * * * *'");
  });

  it.each([
    [sha, sha, sha, true],
    [other, sha, sha, false],
    [sha, other, sha, false],
    [sha, sha, "", false],
    [sha, sha, other, false],
  ] as const)("checks the live main ref and verified checkout again after waiting for the lock (%#)", (checkout, latest, verified, publish) => {
    const step = workflow.split("      - name: Verify successful push CI on current main")[1].split("        run: |\n")[1]
      .split("\n      - name:")[0].replace(/^          /gm, "");
    const mocks = `git() { echo "$CHECKOUT"; }
gh() {
  case "$*" in
    "api repos/syu-kr/campus.syu.kr/git/ref/heads/main "*) echo "$LATEST";;
    "run list --workflow ci.yml --branch main --commit $SOURCE_SHA --event push --status success "*) echo "$VERIFIED";;
    *) return 92;;
  esac
}
`;
    const result = spawnSync(bash, ["--noprofile", "--norc", "-c", mocks + step.replace(' >> "$GITHUB_OUTPUT"', "")], {
      env: { ...process.env, SOURCE_SHA: sha, GITHUB_REPOSITORY: "syu-kr/campus.syu.kr", CHECKOUT: checkout, LATEST: latest, VERIFIED: verified },
      encoding: "utf8",
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout.includes("publish=true")).toBe(publish);
  });
});
