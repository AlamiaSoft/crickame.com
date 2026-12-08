# Platform-Wide Monetization & Rewarded Economy Plan

Introduce a non-intrusive, arcade-first monetization architecture across **gamepad.win** and all six games (**Slice & Balance**, **Snack Drop**, **Orbit Snap**, **Tiny Horde**, **Signal Zero**, and **Stack & Crush**) powered by a pluggable ad adapter, a shared Arcade Coins economy, a cross-game Cosmetic Shop, and an Ad-Free Pass—while keeping Daily Seeds and 1v1 Duels strictly boost-free.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All four architectural pillars below reflect your confirmed Phase 1 choices and will govern implementation once approved.

- **Confirmed Decision 1 — Pluggable Ad Adapter & Local Coin Economy**: Implement a clean `AdProvider` interface with a default interactive simulated ad overlay (5-second countdown preview + coin grant) so every rewarded prompt, interstitial slot, and shop purchase works end-to-end immediately, while allowing one-file swaps to Google H5 Games Ads, Poki, or CrazyGames SDKs.
- **Confirmed Decision 2 — Strict Competitive Fairness**: Rewarded second-chance revives and tactical power-ups are restricted strictly to **Endless** mode (`mode === 'endless'`). **Daily Seeds** and **1v1 Duels** lock out gameplay boosts so scores shared to WhatsApp remain 100% skill-pure (cosmetic trails/skins remain usable everywhere).
- **Confirmed Decision 3 — Gentle Interstitial Cadence**: Brief skippable interstitial breaks trigger **only when restarting or returning to the hub after every 4th completed run**, never mid-gameplay, and never when the **Ad-Free Pass** is active.
- **Confirmed Decision 4 — Platform-Wide Economy**: Tie all six games together with shared **Arcade Coins** (earned from milestones, Daily clears, and optional rewarded clips), a **Cosmetic Shop** (orb trails, ship hulls, board themes, slab finishes, snack jar themes, blade skins), and an unlockable/toggleable **Ad-Free Pass**.

---

## 1. Overview & Core Concept

- **What It Does**: Adds cohesive opt-in rewarded moments, earned Arcade Coins, cosmetic customization, and paced interstitial slots across the entire hub without breaking instant 0–3 second onboarding or cluttering gameplay screens.
- **Target Audience / Persona**: Mobile-thumb commuters and competitive friend groups sharing Daily and 1v1 Duel links who expect fast restarts, zero pay-to-win in duels, and rewarding side progression in Endless runs.
- **Key Value**: Transforms single-session high-score chasing into a persistent cross-game meta-loop—coins earned slicing cheese in *Slice & Balance* or routing beams in *Signal Zero* unlock custom orb trails in *Orbit Snap* or hulls in *Tiny Horde*.

### Per-Game Rewarded & Cosmetic Matrix

Every Endless run offers up to **1 Revive / Mulligan** per run (preventing infinite pay-to-win loops) plus an optional tactical boost, plus game-specific cosmetics purchasable with Arcade Coins:

| Game | Endless Revive (1/Run Max) | Endless Tactical Boost | Unlockable Cosmetics (Coin Shop) |
| :--- | :--- | :--- | :--- |
| **Slice & Balance** | **Mulligan Cut**: Re-slice a missed cut (`🟥`) within 2% of target or restore 1 strike | **+2 Laser Guides**: Live `%` split preview overlay while aiming | **Blades**: Neon Katana, Plasma Laser, Pizza Wheel, Obsidian Cleaver |
| **Snack Drop** | **Rim Rescue**: Clear the top 30% of snacks from the jar with a shockwave when overflowing | **Swap & Shake**: Reroll current drop snack or nudge-settle the jar once | **Jar Themes**: Frosted Crystal, Retro Neon Glass, Bento Wood |
| **Orbit Snap** | **Warp Anchor**: Respawn safely orbiting the last missed planet with streak intact | **Magnet Tether**: Temporarily widen the next 3 planet capture rings by 20% | **Orb Trails**: Solar Flare, Aurora Ribbon, Prism Spark, Void Comet |
| **Tiny Horde** | **Emergency Repair**: Restore 3 HP + emit a screen-clearing EMP blast on fatal hit | **Starter Draft**: Pick 1 bonus weapon upgrade right at Wave 1 | **Starfighter Hulls**: Amber Interceptor, Cyan Stealth, Crimson Wing |
| **Signal Zero** | **+15s Surge**: Add 15 seconds on Blitz clock when time runs out | **Pulse Hint**: Highlight 1 unrotated tile toward the par solution | **Circuit Boards**: Blueprint Slate, Emerald Matrix, Amber Terminal |
| **Stack & Crush** | **Width Restore**: Undo the miss and restore your last safe slab width | **Precision Slow**: Slow slab swing speed by 25% for the next 5 floors | **Tower Finishes**: Brushed Titanium, Neon Marble, Obsidian Gold |

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Earning Coins Naturally**: Every completed run awards Arcade Coins proportional to score and milestones (plus a **+50 Coin Daily Bonus** for finishing a Daily Seed), displayed cleanly in the Game Over summary (`+35 Coins`).
  2. **Opt-In Rewarded Moments (Endless Only)**:
     - *Pre-Run / In-Run Boost*: Compact unintrusive action inside Endless mode (e.g., *Laser Guide* or *+15s Blitz Surge*) offers *"Watch Clip"* if charges are `0` or purchase via Coins.
     - *Near-Miss Revive Modal*: On fatal failure in Endless (once per run), the Game Over modal leads cleanly with an optional **"Second Chance (Watch Clip / 60 Coins)"** row right above the standard **Play Again** CTA—or one tap skips straight to results.
  3. **Interstitial Pacing**: On every 4th run restart (`runsSinceInterstitial >= 4`) when **Ad-Free Pass** is inactive, a sleek 4-second **"Sponsored Break"** curtain with a live countdown and skip button plays *before* the next run spawns—never interrupting active physics or timing.
  4. **Hub Top Bar & Cosmetic Shop Modal**:
     - The Hub Top Bar adds a compact **Coin Balance** readout (`1,240 Coins`) and a **"Shop"** button opening a single-elevation dark modal with clean game filter tabs (`All · Slice · Drop · Orbit · Horde · Signal · Stack`), coin-unlockable skins, a **Watch Clip (+75 Coins)** dispenser, and the **Ad-Free Pass** toggle/unlock card (`500 Coins` or VIP pass trigger).
- **Visual Identity & Theme**:
  - Preserves the established **gamepad.win** dark midnight slate (`#060914`), elevated card surface (`#0D1426`), and crisp domain accents (`#F59E0B` Amber for Coins/Daily, `#38BDF8` Sky/Cyan for Shop controls, `#10B981` Emerald for Unlocked/Active states, `#FB7185` Rose for Revive alerts).
  - **Typography**: `Outfit` (ExtraBold headings), `Plus Jakarta Sans` (body/buttons), `JetBrains Mono` (`font-mono-tabular` for coin counts, countdowns, and prices).
  - **UI Discipline**: Follows strict anti-slop rules—zero static pill enclosures around coin tags or prices (use clean unboxed metadata with `·` separators), no pulsing decorative dots, single-line `whitespace-nowrap` filter tabs and buttons, `>= 44px` mobile touch targets, and explicit text labels alongside every status color.
- **Interactive Feedback & Motion**:
  - Coin awards count up smoothly (`<= 300ms`) with a crisp chime; equipping a cosmetic updates the preview immediately and applies to the live canvas engine on next frame or launch; simulated ad playback shows a deterministic progress bar and unlocks the reward cleanly even if reduced motion is enabled.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Pluggable `AdProvider` Abstraction with Simulated Curtain**:
  - *Chosen Approach*: Define an async `AdProvider` contract (`showRewarded(placement)`, `showInterstitial(placement)`, `isAdFree()`) backed by a clean `SimulatedAdAdapter` UI modal that runs a short 4–5 second preview timer and resolves `'completed' | 'skipped' | 'failed'`.
  - *Why*: Guarantees every button, revive flow, coin grant, and interstitial counter works reliably in the browser with zero third-party script blockers or broken stubs, while letting you plug in Google H5 Games (`adBreak`) or Poki SDK in one adapter later.
  - *Alternatives Considered*: Loading external unconfigured ad tags directly (causes blocked requests and broken UI in preview sandboxes).
- **Decision 2 — Endless-Only Power Revives vs. Global Boosts**:
  - *Chosen Approach*: Enforce a `canUseRevive = mode === 'endless' && !reviveUsedThisRun` guard inside both the UI and every game engine. Daily Seeds and 1v1 Duels skip the Revive prompt and disable consumable gameplay boosts, while still allowing purely visual equipped cosmetics.
  - *Why*: Protects the viral integrity of WhatsApp 1v1 Duels—challengers always compete on identical seed conditions without buying extra lives.
  - *Alternatives Considered*: Letting players buy revives in 1v1 Duels (undermines bragging rights and rematch fairness).
- **Decision 3 — Every-4-Restarts Interstitial Cap**:
  - *Chosen Approach*: Increment `runsCompletedSinceAd` in session/local state on game over; trigger an interstitial curtain only when clicking **Play Again** or **All Games** on the 4th cycle, and bypass entirely if **Ad-Free Pass** is active.
  - *Why*: Matches industry best practices for hyper-casual retention—players never get interrupted mid-flow or punished immediately after their first run.
  - *Alternatives Considered*: Showing interstitials after every single loss (causes high bounce rates on sub-30-second arcade loops).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌──────────────────────────────────────────────────────────────────────┐
│                       Local Persistence Store                        │
│  coins · unlockedCosmetics · equippedSkins · adFreePass · adCounter  │
└───────────────┬──────────────────────────────────┬───────────────────┘
                │                                  │
                ▼                                  ▼
┌───────────────────────────────┐  ┌───────────────────────────────────┐
│   Hub Shell & Shop Curtain    │  │      AdManager & AdModal UI       │
│  Coin Counter · Shop Drawer   │  │  SimulatedAdAdapter (H5-ready)    │
│  Ad-Free Pass · +75 Coin Ad   │  │  Rewarded (5s) · Interstitial (4s)│
└───────────────┬───────────────┘  └───────────────┬───────────────────┘
                │                                  │
                ▼                                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Shared Game Runtime & Modal Layer                  │
│  Endless Revive Gate (1/run) · Game Over Coin Grant · HUD Indicators │
└──────┬──────────┬──────────┬──────────┬──────────┬──────────┬────────┘
       ▼          ▼          ▼          ▼          ▼          ▼
  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
  │ Slice  │ │ Snack  │ │ Orbit  │ │  Tiny  │ │ Signal │ │ Stack  │
  │Balance │ │  Drop  │ │  Snap  │ │ Horde  │ │  Zero  │ │ Crush  │
  └────────┘ └────────┘ └────────┘ └────────┘ └────────┘ └────────┘
  (All 6 engines accept equippedSkin + invoke revive() / applyBoost())
```

- **Data Model & State**:
  - Extend saved progress with:
    - `arcadeCoins: number` (default `100` starter coins so players can test the shop immediately or save up)
    - `unlockedCosmetics: Record<GameId, string[]>` (default starter skin unlocked per game)
    - `equippedCosmetics: Record<GameId, string>` (including synced `sliceBladeSkin`)
    - `adFreePass: boolean` (unlockable via `600 Coins` or one-tap pass card in the Shop)
    - `runsSinceInterstitial: number` (resets to `0` after interstitial plays or when `adFreePass` is active)
- **Interactive Component & State Mapping**:
  - **Coin Grant & Daily Multiplier**: `recordRunResult` computes earned coins (`baseFromScore + dailyClearBonus`), increments `runsSinceInterstitial`, and returns `{ progress, coinsEarned, isNewBest }` to show in the Game Over recap.
  - **Endless Revive Flow**: When an Endless run ends and `!reviveUsed`, the engine pauses/waits in a `REVIVE_OFFER` pre-game-over hook (or transitions into Game Over with a `Can Revive` section). Clicking **Watch Clip** or **Spend 60 Coins** resolves the `AdManager` reward / coin deduction, calls `engine.reviveRun()` (e.g., resets Snack Drop danger rim, gives Tiny Horde 3 HP + EMP blast, places Orbit Snap comet on safe orbit, adds +15s to Signal Zero, restores Stack & Crush previous width, or restores 1 strike in Slice & Balance), and resumes seamless play.
  - **Cosmetic Application**: Every game engine accepts an options parameter for its active cosmetic ID (`bladeSkin`, `jarTheme`, `orbitTrail`, `shipHull`, `boardTheme`, `towerStyle`) so switching skins in the **Cosmetic Shop** immediately alters canvas rendering palettes, trails, and particle effects across all 6 games.
  - **Interstitial Gate**: Clicking **Play Again** or **All Games** checks `shouldShowInterstitial(progress)` (`!adFreePass && runsSinceInterstitial >= 4`). If true, displays the skippable `AdModal` interstitial (`4s` countdown, `Continue` button), resets `runsSinceInterstitial` to `0`, and proceeds directly into the next run or Hub view.
