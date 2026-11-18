# GamePad Platform Revamp — Skill Register

This register tracks all reusable capabilities extracted into the Alamia Skills System during development per `skills-during-development.md`.

| Skill Name | Path | Purpose | Extraction Phase | Status | Reuse Triggers |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `gamepad-game-authoring` | [`skills/gamepad-game-authoring`](../../skills/gamepad-game-authoring/SKILL.md) | Author self-contained, portable, zero-dependency game packages conforming to GameAdapter Contract v1 and GDK Base Engine. | P1, P5, P7, P8 | Active / Maintained | Backlog game creation, candidate prototypes, GDK game modules |
| `gamepad-platform-feature` | [`skills/gamepad-platform-feature`](../../skills/gamepad-platform-feature/SKILL.md) | Disciplined 6-layer protocol for Cloudflare D1, Hono APIs, Durable Objects, Session Store, and Accessible Design Primitives. | P3, P4, P6, P7, P8 | Active / Maintained | New platform APIs, sessions, migrations, UI primitives, rooms |

| `cloudflare-isolated-staging` | [`skills/cloudflare-isolated-staging`](../../skills/cloudflare-isolated-staging/SKILL.md) | Isolate staging deployments to `gamepad-db-staging` and staging workers; zero production collisions. | P4 | Active / Maintained | Deployment, migrations, preview environments |
| `gamepad-browser-testing` | [`skills/gamepad-browser-testing`](../../skills/gamepad-browser-testing/SKILL.md) | Autonomous browser testing via Playwright MCP & Chrome DevTools MCP across mobile/desktop, live interactive games, and offline mode. | P7 | Active / Validated | Staging verification, game interaction smoke tests, UI audits |
