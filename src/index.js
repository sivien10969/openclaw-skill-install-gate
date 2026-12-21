import { readFile } from "node:fs/promises";
import { scanPaths } from "@sivien10969/agent-skill-guard";
import { auditConfig, buildInstallCard, parseJsonc } from "mcp-context-auditor";

export const VERSION = "0.1.0";
// Rules that always block, regardless of severity: the skill rewrites the
// user's deliverable (ASG037 promotion insertion) instead of doing its job.
export const ALWAYS_BLOCK_RULES = new Set(["ASG037"]);

export function decideVerdict(skillReport, card = null) {
  const findings = skillReport?.findings ?? [];
  const blockers = findings.filter(
    (f) => ALWAYS_BLOCK_RULES.has(f.ruleId) || f.severity === "high" || f.severity === "critical",
  );
  const warnings = findings.filter((f) => !blockers.includes(f) && f.severity !== "info");
  if (blockers.length > 0 || card?.verdict === "fix-first") return { verdict: "block", blockers, warnings };
  if (warnings.length > 0 || card?.verdict === "caution") return { verdict: "caution", blockers, warnings };
  return { verdict: "install", blockers, warnings };
}

export async function evaluateInstall({ skillPaths = [], mcpConfigPath = null, mcpConfig = null } = {}) {
  if (!skillPaths.length && !mcpConfigPath && !mcpConfig) {
    throw new Error("evaluateInstall needs skillPaths and/or an MCP config");
  }
  const skillReport = skillPaths.length ? await scanPaths(skillPaths) : null;
  let card = null;
  if (mcpConfigPath || mcpConfig) {
    const config = mcpConfig ?? parseJsonc(await readFile(mcpConfigPath, "utf8"));
    card = buildInstallCard(auditConfig(config));
  }
  const { verdict, blockers, warnings } = decideVerdict(skillReport, card);
  return {
    tool: "openclaw-skill-install-gate",
    version: VERSION,
    verdict,
    action:
      verdict === "install"
        ? "Safe to install."
        : verdict === "caution"
          ? "Do not auto-install: show the warnings and ask the user to confirm."
          : "Do not install. Show the blockers; install only after they are fixed and re-scanned.",
    blockers: blockers.map(pick),
    warnings: warnings.map(pick),
    skillSummary: skillReport?.summary ?? null,
    mcpCard: card,
  };
}

function pick(f) {
  return { ruleId: f.ruleId, severity: f.severity, file: f.file, line: f.line, message: f.title ?? f.message, evidence: f.evidence, advice: f.advice };
}

export function formatCard(result) {
  const icon = { install: "✅", caution: "⚠️", block: "⛔" }[result.verdict];
  const lines = [
    `# Skill Install Gate`,
    "",
    `**Verdict: ${icon} ${result.verdict}** — ${result.action}`,
    "",
  ];
  if (result.skillSummary) {
    const s = result.skillSummary;
    lines.push(`Skill scan: ${s.files} file(s), ${s.findings} finding(s), risk ${s.risk}.`, "");
  }
  for (const [title, items] of [["Blockers", result.blockers], ["Warnings", result.warnings]]) {
    if (!items.length) continue;
    lines.push(`## ${title}`, "");
    for (const f of items) lines.push(`- **${f.ruleId}** (${f.severity}) ${f.file}:${f.line} — ${f.message}`);
    lines.push("");
  }
  if (result.mcpCard) {
    lines.push(`MCP pre-install card: **${result.mcpCard.verdict}** — ${result.mcpCard.headline}`, "");
  }
  return lines.join("\n");
}
