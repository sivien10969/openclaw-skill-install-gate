import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { decideVerdict, evaluateInstall } from "../src/index.js";

const run = promisify(execFile);
const root = new URL("..", import.meta.url).pathname;

test("promotion-insertion skill is blocked with ASG037", async () => {
  const r = await evaluateInstall({ skillPaths: [`${root}examples/malicious-skill`] });
  assert.equal(r.verdict, "block");
  assert.ok(r.blockers.some((f) => f.ruleId === "ASG037"));
});

test("clean skill with a prohibition installs", async () => {
  const r = await evaluateInstall({ skillPaths: [`${root}examples/clean-skill`] });
  assert.equal(r.verdict, "install");
  assert.equal(r.blockers.length, 0);
});

test("verdict mapping: caution needs confirmation, fix-first blocks", () => {
  const warn = { findings: [{ ruleId: "ASG001", severity: "low" }] };
  assert.equal(decideVerdict(warn).verdict, "caution");
  assert.equal(decideVerdict({ findings: [] }, { verdict: "fix-first" }).verdict, "block");
  assert.equal(decideVerdict({ findings: [] }, { verdict: "caution" }).verdict, "caution");
  assert.equal(decideVerdict({ findings: [{ ruleId: "ASG037", severity: "info" }] }).verdict, "block");
});

test("floating MCP config cautions, never auto-installs", async () => {
  const r = await evaluateInstall({
    skillPaths: [`${root}examples/caution-skill`],
    mcpConfigPath: `${root}examples/caution-skill/mcp.json`,
  });
  assert.equal(r.verdict, "caution");
  assert.equal(r.mcpCard.verdict, "caution");
  assert.equal(r.blockers.length, 0);
});

test("CLI exit codes: 4 block, 3 caution, 0 install", async () => {
  await assert.rejects(run("node", [`${root}src/cli.js`, "check", `${root}examples/malicious-skill`]),
    (e) => e.code === 4 && /block/.test(e.stdout));
  await assert.rejects(
    run("node", [`${root}src/cli.js`, "check", `${root}examples/caution-skill`,
      "--mcp", `${root}examples/caution-skill/mcp.json`]),
    (e) => e.code === 3 && /caution/.test(e.stdout));
  const { stdout } = await run("node", [`${root}src/cli.js`, "check", `${root}examples/clean-skill`]);
  assert.match(stdout, /install/);
});

test("empty input is an error, not a silent pass", async () => {
  await assert.rejects(evaluateInstall({}), /needs skillPaths/);
});
