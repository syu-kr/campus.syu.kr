// @vitest-environment node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("student restaurant workflow security", () => {
  it("restricts secret collection to scheduled or manual main runs and serializes all Pages publishers", async () => {
    const workflow = await readFile(path.join(process.cwd(), ".github/workflows/student-restaurant.yml"), "utf8");
    const triggers = workflow.split("permissions:")[0];
    expect(triggers).toContain("schedule:");
    expect(triggers).toContain("workflow_dispatch:");
    expect([...triggers.matchAll(/cron: "([^"]+)"/g)].map((match) => match[1])).toEqual(["0 22 * * *", "0 0 * * *"]);
    const workflowName = workflow.split(/\r?\n/)[0].replace("name: ", "");
    expect(await readFile(path.join(process.cwd(), ".github/workflows/indexnow.yml"), "utf8"))
      .toContain(`      - ${workflowName}`);
    expect(triggers).not.toMatch(/pull_request|push:|workflow_run/);
    expect(workflow).toContain("github.ref == 'refs/heads/main'");
    expect(workflow).not.toContain("contents: write");
    for (const file of ["student-restaurant.yml", "crawl-daily.yml", "rollback-crawl-data.yml"]) {
      expect(await readFile(path.join(process.cwd(), ".github/workflows", file), "utf8"))
        .toContain("group: ${{ vars.PUBLIC_DATA_BACKEND == 'firebase' && 'public-data-firebase' || 'crawl-data-pages' }}\n  cancel-in-progress: false");
    }

    const secretSteps = workflow.split(/\n      - name:/).filter((step) => step.includes("HAKSIK_API_URL:") || step.includes("OPENAI_API_KEY:"));
    expect(secretSteps).toHaveLength(1);
    expect(secretSteps[0]).toContain("Collect and validate 만나의집 menu");
    expect(secretSteps[0]).toContain("id: collect");
    expect(secretSteps[0]).toContain("HAKSIK_API_URL: ${{ secrets.HAKSIK_API_URL }}");
    expect(secretSteps[0]).toContain("OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}");
    expect(secretSteps[0]).toContain("run: npm run collect:student-restaurant");
    const storageSteps = workflow.split(/\n      - name:/).filter(step => step.includes("FIREBASE_SERVICE_ACCOUNT:"));
    expect(storageSteps).toHaveLength(2);
    expect(storageSteps[0]).toContain("Restore current public data");
    expect(storageSteps[1]).toContain("if: inputs.validate_only != true && env.PUBLIC_DATA_BACKEND == 'firebase' && steps.collect.outputs.status != 'skipped_stale'");
    expect(storageSteps[1]).toContain("--publish --scope student-restaurant");
  });

  it("keeps manual validation out of publishing, checkpoints, and search notifications, and keeps stale skips out of publishing", async () => {
    const workflow = await readFile(path.join(process.cwd(), ".github/workflows/student-restaurant.yml"), "utf8");
    expect(workflow).toMatch(/validate_only:\s+description: [^\n]+\s+type: boolean\s+default: false/);
    expect(workflow).toMatch(/reanalyze_image:\s+description: [^\n]+\s+type: boolean\s+default: false/);
    expect(workflow).toContain("inputs.validate_only && 'Manna House validation only'");
    const steps = workflow.split(/\n      - name: /);
    for (const name of [
      "Publish validated Firebase snapshot",
      "Prepare public Pages artifact",
      "Configure GitHub Pages",
      "Upload public Pages artifact",
      "Deploy public Pages artifact",
      "Save successful internal image state",
    ]) {
      expect(steps.find((step) => step.startsWith(name))).toMatch(/if: [^\n]*inputs\.validate_only != true/);
    }
    for (const name of [
      "Publish validated Firebase snapshot",
      "Prepare public Pages artifact",
    ]) {
      expect(steps.find((step) => step.startsWith(name))).toMatch(/if: [^\n]*steps\.collect\.outputs\.status != 'skipped_stale'/);
    }
    expect(await readFile(path.join(process.cwd(), ".github/workflows/indexnow.yml"), "utf8"))
      .toContain("github.event.workflow_run.display_title != 'Manna House validation only'");
  });

  it("persists internal state only after deployment, verified no-op, or newly recorded stale-skip state and uploads only prepared public artifacts", async () => {
    const workflow = await readFile(path.join(process.cwd(), ".github/workflows/student-restaurant.yml"), "utf8");
    const steps = workflow.split(/\n      - name:/);
    const upload = steps.find((step) => step.includes("actions/upload-pages-artifact@"))!;
    expect(upload).toContain("path: ${{ runner.temp }}/crawl-data-pages-${{ github.run_id }}");
    expect(upload).not.toMatch(/path: (?:\.|public|\.cache)\s*$/m);
    const saveIndex = workflow.indexOf("name: Save successful internal image state");
    expect(saveIndex).toBeGreaterThan(workflow.indexOf("uses: actions/deploy-pages@"));
    const save = workflow.slice(saveIndex);
    expect(save).toContain("if: success() && inputs.validate_only != true && ((steps.collect.outputs.status != 'skipped_stale' && (steps.firebase.outcome == 'success' || steps.deployment.outcome == 'success' || steps.prepare.outputs.changed == 'false')) || (steps.collect.outputs.status == 'skipped_stale' && steps.collect.outputs.state_updated == 'true'))");
    expect(save).toContain("path: .cache/student-restaurant/state.json");
    expect(workflow).not.toMatch(/uses: actions\/cache@|upload-artifact@|set -x|printenv/);
  });
});
