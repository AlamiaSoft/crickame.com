# JuiceKit & GEC v1.0 Integration Backlog (`crickame.com` / GAMEPAD.win)

> **Status:** Queued for dedicated `crickame.com` JuiceKit integration session.
> **Upstream Source:** `E:\Alamia\Alamia-JuiceUI` (`T7.1` in `docs/ROADMAP_DAG.md`) · Live Docs: `https://juicekit.gamepad.win/docs/ai`

## Objective
Adopt **JuiceKit JS (`@alamiasoft/juicekit`, `@alamiasoft/juicekit/gec`, `@alamiasoft/juicekit-qa`)** and the **Game Experience Contract (GEC v1.0)** across GAMEPAD.win so every built-in and Creator Studio game delivers a complete, tested player journey (`Launch → Home Continue/Play → Daily Reward → Level Select → Pre-game → Play ⇄ Pause → Result → Post-game Unlock → Reopen Persistence`).

## Scope Checklist

1. **Map GAMEPAD.win's 4 Arena Archetypes to GEC v1.0 Profiles** (`skills/gamepad-game-designer/SKILL.md`):
   - `Arcade Canvas` → `arcade-meta`
   - `Puzzle` (Daily + ULG) → `daily-puzzle`
   - `Card Table` → `card-table`
   - `Kids Safe Play` (`isolateKids: true`) → `kids-safe` (COPPA-safe: daily rewards disabled, gentle fail tone)

2. **Build `GamepadWinPortalAdapter` (Zero-Duplication Bridge)**:
   - Bridge JuiceKit GEC `ProgressStore` (`currentLevel`, `highestUnlockedLevel`, `levels`, `streakDay`, `lastRewardClaimDate`, `settings`) with `apps/web/src/lib/session-store.js` and D1 `/api/games/<slug>/sessions`.
   - Preserve offline `localStorage` fallback (`gamepad_saved_<slug>`).
   - Connect `GamePadAdNetworkAdapter` house-ad feed into JuiceKit's revive/rewarded-ad slot (`COPPA-blocked` in Kids Zone; bypassed by `adFreePass`).

3. **Studio & CI Enforcement**:
   - Surface a **GEC Journey Checklist** tab inside `tools/gamepad-studio` Playtest side-panel showing live status of all 9 lifecycle stages during playtesting.
   - Run `@alamiasoft/juicekit-qa`'s `runExperienceJourney()` inside `tests/e2e/lifecycle-motion-verification.cjs` and `.github/workflows/pr-checks.yml` (Gate 9 alongside existing 8-gate certifier).

4. **Pilot Verification**:
   - Validate end-to-end across **1 Arcade** + **1 Puzzle** + **1 Kids** game passing **9/9 Certification Gates** (including UTC duplicate-claim blocking and simulated exit/reopen Continue flow).

## Key JuiceKit GEC Reference
- Live CDN (Free MIT): `tokens.css`, `juicekit.min.js` (`< 15 KB` gz), `juicekit-ui.css`, `juicekit-ui.min.js` (zero-dep Free UI + GEC runtime).
- Remote HTTP MCP (8 tools): `https://juicekit.gamepad.win/api/mcp` (`generate_experience_contract`, `verify_experience_journey`).
- CLI: `npx juicekit gec init --profile <profile>` | `npx juicekit gec verify experience-contract.json`.

## Non-Negotiable Experience & Polish Invariants
1. **Explicit Surface Ink (Zero Theme Bleed):** Any modal, card, toast, or stat well using a hardcoded light surface background MUST declare an explicit dark `color` (WCAG AA+ >= 4.5:1) so dark presets never bleed white `--j-text` onto cream panels. Disabled buttons use solid high-contrast colors instead of low opacity (`opacity < 0.6`).
2. **Scrollable Modals Under `touch-action: none`:** Every scrollable dialog (`overflow-y: auto`) MUST set `touch-action: pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;` with `touch-action: pan-y manipulation;` on nested buttons and range sliders.
3. **Wrapping Buttons & Concise Copy:** Portrait modal buttons must allow wrapping (`white-space: normal; overflow-wrap: break-word;`) — never `white-space: nowrap` — with concise copy and share preview images capped (`max-height: 40dvh`).
4. **Soft Throttled SFX & Independent Volume Controls:** Default music louder than SFX (e.g., music `100%`, SFX `35%`), throttle rapid per-event SFX (`>= 70ms`), never layer duplicate harsh hits over melody, and provide separate Music and SFX volume sliders in Settings.
5. **Audit Checks Enforced:** All games must pass JuiceKit `audit_game` warnings: `modal-scroll-safe`, `explicit-surface-ink`, and `button-wrap-safe`.
