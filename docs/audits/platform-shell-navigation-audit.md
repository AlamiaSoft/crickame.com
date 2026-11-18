# Cross-Screen Navigation & Platform Shell Audit (P9-00)

**Date:** 18 November 2026  
**Auditor:** Antigravity (Principal Software Architect & Lead Engineer)  
**Governance:** Conforms to AGENTS.md Rule 4 (Product-Wide Audit Discipline) and GP-ADR-001 (Unified PWA Foundation).

---

## 1. Executive Summary & Problem Definition

The GamePad client interface across `apps/web/` suffers from significant template drift and code duplication in its shell structure:
1. **Divergent Bottom Navigation**:
   - `index.html` implements the target 5-tab Category Navigation: `Home`, `Cards`, `Puzzles`, `Kids`, `Ranks`.
   - `ranks.html`, `stats.html`, `duels.html`, `games.html`, `target-six.html`, `daily-flip.html`, `word-ladder.html` render the legacy CrickIQ-era 5-tab navigation: `Home`, `Games`, `Ranks`, `Duels`, `Stats`.
   - Result: Users tapping a bottom tab navigate to pages with inconsistent navigation paradigms and missing categories (e.g. no direct access to Kids Zone or Card Table).
2. **Duplicated & Fragile Slide-Out Drawer**:
   - Over **120 lines of identical slide-out drawer markup** (`#nav-drawer`, `#drawer-backdrop`, and ~10 navigation links) are copy-pasted across 8 separate HTML files. Any link addition or fix requires editing 8+ files manually.
3. **Fragmented Top Headers**:
   - Live platform metrics (streak flame counter, wallet balance, profile avatar) only exist on `index.html` and `stats.html`. Other discovery views display either hardcoded dummy metrics or no player status.

---

## 2. Cross-Screen Inventory Matrix

| Page Template | Top Header Structure | Bottom Navigation Bar | Slide-out Drawer Markup | Identified Drift & Defects |
| :--- | :--- | :--- | :--- | :--- |
| `index.html` | Logo, Drawer Btn, Streak Badge, Profile Link | **5-Tab Category**: Home, Cards, Puzzles, Kids, Ranks | Duplicate ~120 lines inline | Category nav present; drawer copy-pasted. |
| `ranks.html` | Logo, Rules modal trigger, Share btn | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Wrong navigation tabs; missing Cards & Kids. |
| `stats.html` | Logo, Drawer Btn, Share Profile | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Wrong navigation tabs; missing Cards & Kids. |
| `duels.html` | Logo, Drawer Btn, Duels filters | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Wrong navigation tabs; missing Cards & Kids. |
| `games.html` | Logo, Drawer Btn | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Deprecated lobby duplicate; legacy tabs. |
| `kids.html` | Kids Brand, Child Mode Badge, Exit | Custom Kids Bottom Nav (Games, Awards, Parents) | Custom Kids Safe Drawer | Clean child-safe separation, but needs unified tokens. |
| `card-table.html` | Exit Btn, Table #402, Emote Trigger | None (Full-screen Felt Arena) | None | Immersive HUD; needs standard GamePad back routing. |
| `play.html` | Exit Btn, Game Title, Pause, Restart | None (Universal Arena Host) | None | Immersive HUD conforms to P7-08. |
| `target-six.html` | Logo, Drawer Btn | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Legacy tabs. |
| `daily-flip.html` | Logo, Drawer Btn | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Legacy tabs. |
| `word-ladder.html`| Logo, Drawer Btn | **Legacy 5-Tab**: Home, Games, Ranks, Duels, Stats | Duplicate inline | Legacy tabs. |

---

## 3. The Reusable Component Architecture

To solve this permanently, we establish **Native Web Components** (Custom Elements) in `apps/web/src/components/shell/`:

```
apps/web/src/components/shell/
├── header.ts           # <gamepad-header>
├── bottom-nav.ts       # <gamepad-bottom-nav active="...">
├── drawer.ts           # <gamepad-drawer>
├── arena-hud.ts        # <gamepad-arena-hud>
└── index.ts            # Entry point auto-registering custom elements
```

### 3.1 `<gamepad-header>`
- **Attributes**: `variant="hub" | "minimal"`, `title=""`
- **Capabilities**:
  - Unified branding (`GAMEPAD.win` logo).
  - Menu toggle trigger dispatching `gamepad:toggle-drawer`.
  - Reactive Player Metrics: Automatically subscribes to `session-store.js` (`gamepad-session-updated`) and renders live streak count and wallet balance pill.
  - Profile avatar linking to `/stats.html`.

### 3.2 `<gamepad-bottom-nav active="home|cards|puzzles|kids|ranks">`
- **Attributes**: `active` (specifies which tab is currently selected).
- **Canonical 5 Tabs**:
  1. **Home**: `/` (Icon: `home`)
  2. **Cards**: `/card-table.html` (Icon: `style`)
  3. **Puzzles**: `/play.html?game=merge-rush` (Icon: `extension` / `bolt` with featured badge)
  4. **Kids**: `/kids.html` (Icon: `child_care` / `balloon` with vibrant pill)
  5. **Ranks**: `/ranks.html` (Icon: `trophy`)
- Sets `aria-current="page"` and active color styling (`text-[#08BCEB]`) based on the `active` attribute.

### 3.3 `<gamepad-drawer>`
- Single authoritative slide-out navigation menu.
- Replaces ~1,200 lines of copy-pasted HTML across 8+ pages.
- Includes quick navigation, sound settings, install PWA prompt, and account management.

---

## 4. Remediation Implementation Steps
1. Create `apps/web/src/components/shell/` custom elements.
2. Write unit tests in `apps/web/tests/shell-components.test.ts` verifying rendering, active tab highlighting, and drawer toggle events.
3. Migrate `index.html`, `ranks.html`, `stats.html`, `duels.html`, and `games.html` to use `<gamepad-header>`, `<gamepad-drawer>`, and `<gamepad-bottom-nav>`.
4. Verify via Playwright MCP across mobile and desktop.
5. Conclude task P9-00 and advance to P9-01.
