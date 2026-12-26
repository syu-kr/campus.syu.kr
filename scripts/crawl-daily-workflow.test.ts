// @vitest-environment node
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/crawl-daily.yml", "utf8").replace(/\r\n/g, "\n");
const healthJob = workflow.split("\n  public-holiday-health:\n")[1];
const report = healthJob.split("        run: |\n")[1].replace(/^          /gm, "");
const bash = process.platform === "win32" ? path.join(process.env.ProgramFiles ?? "C:/Program Files", "Git/bin/bash.exe") : "bash";

describe("daily crawl trigger", () => {
  const step = workflow.split("      - name: Set timezone to KST\n")[1].split("      - name: Checkout code")[0];
  const log = step.trim().split("\n").at(-1)!.trim();

  it("names each schedule by its UTC cron and manual runs by their selected scope", () => {
    expect(workflow).toContain("run-name: ${{ github.event_name == 'schedule' && format('Scheduled crawl ({0})', github.event.schedule) || format('Manual crawl ({0})', inputs.crawl_scope || 'all') }}");
    expect(step).toContain("CRAWL_EVENT: ${{ github.event_name }}");
    expect(step).toContain("CRAWL_CRON: ${{ github.event.schedule }}");
    expect(step).toContain("CRAWL_SCOPE: ${{ inputs.crawl_scope }}");
    expect(log).not.toContain("${{");
  });

  it.each([
    ["schedule", "17 11 * * *", ""],
    ["schedule", "17 20 * * *", ""],
    ["schedule", "17 1 * * *", ""],
    ["workflow_dispatch", "", "all"],
    ["workflow_dispatch", "", "holidays"],
  ])("logs event %s, cron %j, scope %j and retry number without expanding stars", (event, cron, scope) => {
    const output = spawnSync(bash, ["--noprofile", "--norc", "-eu", "-c", log], {
      encoding: "utf8",
      env: { ...process.env, CRAWL_EVENT: event, CRAWL_CRON: cron, CRAWL_SCOPE: scope, GITHUB_RUN_ATTEMPT: "2" },
    });
    expect(output.status, output.stderr).toBe(0);
    expect(output.stdout.trim()).toBe(`Crawl trigger: event=${event} cron=${cron || "-"} scope=${scope || "-"} attempt=2`);
  });
});

describe("department and UISP notice freshness", () => {
  const job = workflow.split("\n  notice-health:\n")[1].split("\n  public-holiday-health:\n")[0];
  const script = job.split("        run: |\n")[1].replace(/^          /gm, "");

  it("checks this collection step after full scheduled or manual publication, including a skipped Pages deploy", () => {
    expect(job).toContain(`    needs: [crawl, deploy]
    if: >-
      !cancelled() &&
      needs.crawl.result == 'success' &&
      (needs.deploy.result == 'success' || needs.deploy.result == 'skipped') &&
      ((github.event_name == 'schedule' && github.event.schedule == '17 11 * * *') ||
       (github.event_name == 'workflow_dispatch' && inputs.crawl_scope == 'all')) &&
      (needs.crawl.outputs.department_status != 'fresh' ||
       (vars.PUBLIC_UISP_ENABLED == 'true' && needs.crawl.outputs.uisp_status != 'fresh'))`);
    for (const key of ["department_status", "department_error", "uisp_status", "uisp_error"]) {
      expect(workflow).toContain(`${key}: \${{ steps.collect.outputs.${key} }}`);
      expect(job).toContain(`${key.toUpperCase()}: \${{ needs.crawl.outputs.${key} }}`);
    }
    expect(job).toContain("UISP_ENABLED: ${{ vars.PUBLIC_UISP_ENABLED == 'true' }}");
  });

  const departmentStale = "::error title=Department collection stale::INCOMPLETE_SOURCE; preserved previous validated data";
  const uispStale = "::error title=UISP collection stale::CRAWLER_FAILED; preserved previous validated data";
  it.each([
    ["fresh", "true", "fresh", ""],
    ["fresh", "false", "", ""],
    ["stale", "false", "stale", departmentStale],
    ["fresh", "true", "stale", uispStale],
    ["stale", "true", "stale", `${departmentStale}\n${uispStale}`],
    ["", "false", "", "::error title=Department collection unconfirmed::No current validation result was reported"],
    ["fresh", "true", "", "::error title=UISP collection unconfirmed::No current validation result was reported"],
  ])("reports department=%j, UISP enabled=%s, UISP=%j", (department, enabled, uisp, expected) => {
    const output = spawnSync(bash, ["--noprofile", "--norc", "-e", "-c", script], {
      encoding: "utf8",
      env: {
        ...process.env,
        DEPARTMENT_STATUS: department, DEPARTMENT_ERROR: "INCOMPLETE_SOURCE",
        UISP_ENABLED: enabled, UISP_STATUS: uisp, UISP_ERROR: "CRAWLER_FAILED",
      },
    });
    expect(output.error).toBeUndefined();
    expect(output.status, output.stderr).toBe(expected ? 1 : 0);
    expect(output.stdout.trim()).toBe(expected);
  });
});

describe("public holiday health workflow", () => {
  it("waits for publication and permits the Pages deploy to be skipped for Firebase", () => {
    expect(healthJob).toContain(`    needs: [crawl, deploy]
    if: >-
      !cancelled() &&
      needs.crawl.result == 'success' &&
      (needs.deploy.result == 'success' || needs.deploy.result == 'skipped') &&
      needs.crawl.outputs.holiday_result != ''`);
    expect(workflow).toContain("holiday_result: ${{ steps.collect.outputs.holiday_result }}");
  });

  it.each([
    ["first-failure", "error", 1],
    ["still-stale", "error", 1],
    ["recovered", "notice", 0],
  ])("reports %s as an Actions %s", (result, annotation, status) => {
    const detail = "lastAttemptAt=2026-10-04T03:00:00.000Z, lastSuccessAt=2026-10-01T03:00:00.000Z";
    const output = spawnSync(bash, ["--noprofile", "--norc", "-e", "-c", report], {
      encoding: "utf8",
      env: { ...process.env, HOLIDAY_RESULT: result, HOLIDAY_HEALTH: detail },
    });
    expect(output.error).toBeUndefined();
    expect(output.status, output.stderr).toBe(status);
    expect(output.stdout.trim()).toBe(`::${annotation} title=Public holiday collection ${result}::${detail}`);
  });
});
