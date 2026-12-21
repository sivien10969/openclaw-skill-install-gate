#!/usr/bin/env node
import { evaluateInstall, formatCard } from "./index.js";

const args = process.argv.slice(2);
if (args[0] !== "check" || args.length < 2) {
  console.log(`OpenClaw Skill Install Gate

Usage:
  openclaw-skill-install-gate check <skill-path...> [--mcp <mcp.json>] [--format card|json]

Exit codes: 0 install, 3 caution (ask the user), 4 block (do not install), 2 usage error.`);
  process.exit(args.includes("--help") || args.includes("-h") ? 0 : 2);
}
const skillPaths = [];
let mcpConfigPath = null;
let format = "card";
for (let i = 1; i < args.length; i += 1) {
  if (args[i] === "--mcp") mcpConfigPath = args[++i];
  else if (args[i] === "--format") format = args[++i];
  else if (args[i].startsWith("-")) { console.error(`Unknown option: ${args[i]}`); process.exit(2); }
  else skillPaths.push(args[i]);
}
try {
  const result = await evaluateInstall({ skillPaths, mcpConfigPath });
  console.log(format === "json" ? JSON.stringify(result, null, 2) : formatCard(result));
  process.exit(result.verdict === "install" ? 0 : result.verdict === "caution" ? 3 : 4);
} catch (error) {
  console.error(`install-gate: ${error.message}`);
  process.exit(2);
}
