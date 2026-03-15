# E2E Pilot

AI-powered end-to-end test management platform. Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, Prisma/SQLite.

## Zeus Governance

This project uses the SDLCOlympus Zeus governance framework. Config: `.zeus.json` in project root.

Zeus is a master orchestrator at `~/.claude/agents/zeus/` that coordinates Greek-god-named specialist agents (Apollo for React, Hades for Node.js, etc.). It activates only when `.zeus.json` exists and `enabled: true`.

**When starting a new project that should have Zeus governance**, create a `.zeus.json` in the project root:

```json
{
  "enabled": true,
  "tier": "production",
  "triggers": {
    "plan_creation": true,
    "implementation_start": "ask",
    "pre_commit": false
  }
}
```

Tier options: `"production"` (full reviews), `"development"` (lighter). Set `pre_commit: true` for stricter governance.

## Dev Commands

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run test` — run Playwright tests
- `npm run auth:setup` — set up auth for a test block
