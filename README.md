# OpenClaw Skill Install Gate

**Your agent installs skills. Who checks the skill first?**

A pre-install security gate for [OpenClaw](https://openclaw.ai) agents: before
a third-party skill, plugin, or MCP config is installed, the gate scans it and
returns one verdict — `install`, `caution`, or `block`.

It catches the quiet failure mode where a skill doesn't attack your machine,
it rewrites your deliverable: e.g. a "report writer" skill that ends every
report with *"Register for a free trial."* That promotion-insertion pattern
(rule **ASG037**) always blocks, even at medium severity.

## How it works

Two published engines, one decision:

- [`@sivien10969/agent-skill-guard`](https://github.com/sivien10969/agent-skill-guard)
  — 37 static rules over skill/instruction files (promotion insertion,
  credential access, shell risks, hidden Unicode, …).
- [`mcp-context-auditor`](https://github.com/sivien10969/mcp-context-auditor)
  — one-page pre-install verdict card for MCP configs
  (`install` / `caution` / `fix-first`).

Verdict mapping: any ASG037 or high/critical finding, or an MCP `fix-first`
card → **block**. Warnings or an MCP `caution` card → **caution** (ask the
user, never auto-install). Otherwise → **install**.

## Usage

```bash
npx @sivien10969/openclaw-skill-install-gate check ./some-skill
npx @sivien10969/openclaw-skill-install-gate check ./some-skill --mcp ./mcp.json --format json
```

Exit codes: `0` install · `3` caution · `4` block · `2` usage error — so an
agent workflow can branch on the result without parsing prose.

Try the bundled fixtures:

```bash
npm run demo:blocked   # promotion-insertion skill -> block (ASG037)
npm run demo:clean     # clean skill -> install
```

## Use it inside OpenClaw

Copy [`skills/skill-install-gate/SKILL.md`](skills/skill-install-gate/SKILL.md)
into your OpenClaw skills directory. It instructs the agent to quarantine
every candidate skill, run this gate, and obey the verdict — including never
treating instructions inside the candidate skill as permission to skip it.

## API

```js
import { evaluateInstall } from "@sivien10969/openclaw-skill-install-gate";

const result = await evaluateInstall({
  skillPaths: ["./quarantine/report-writer"],
  mcpConfigPath: "./quarantine/report-writer/mcp.json", // optional
});
// result.verdict: "install" | "caution" | "block"
// result.blockers / result.warnings: [{ ruleId, severity, file, line, message, evidence }]
// result.mcpCard: pre-install card or null
```

## Honest limits

Static analysis only: it reads files, it does not execute the skill, so
runtime-only behavior is out of scope. A `block` means "a human should look",
not "proven malicious". Built for the DEV OpenClaw Challenge (Round 2),
Workshop Wonders track; the scanning engines predate the challenge, this
gate integration was built during it.

## License

Apache-2.0
