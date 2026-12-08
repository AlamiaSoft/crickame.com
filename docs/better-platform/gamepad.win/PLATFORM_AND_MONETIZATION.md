# gamepad.win — Platform & Monetization Architecture

`gamepad.win` is an instant-play HTML5 arcade web platform hosting six deterministic skill games designed for one-thumb mobile play and keyboard/mouse desktop play. All progression, deterministic daily seeds, URL-based 1v1 duels, Arcade Coins, cosmetics, and ad-adapter hooks run client-side with zero backend dependencies.

---

## 1. Platform Core Systems

### Deterministic Seeds & Game Modes (`src/game/prng.ts`, `src/game/types.ts`)
Every game supports three modes:
- **Daily (`daily`)**: Uses a UTC date hash (`YYYY-MM-DD`) so every player worldwide gets the exact same sequence of levels, shapes, snacks, planets, or waves.
- **Endless (`endless`)**: Generates a fresh random seed per run for high-score chasing. Rewarded revives and tactical boosts are available exclusively in this mode.
- **1v1 Duel (`duel`)**: Replays an exact `seed` from a shared duel link against a friend's target score.

### Zero-Backend 1v1 Duels & Viral Share (`src/game/duel.ts`, `src/game/share.ts`, `src/components/ShareDuelActions.tsx`)
- Completed runs build a compact `DuelChallenge` (`{ id, game, seed, challenger, targetScore, targetMetric }`) encoded as Base64URL in `?duel=...`.
- Opening a duel URL launches an incoming duel banner in `HubView.tsx` and sets up a head-to-head run on the identical seed.
- Post-run summaries generate spoiler-free emoji logs (accuracy grids, flight logs, drop logs, upgrade loadouts, snack evolution strips) with 1-tap **WhatsApp**, **Native Share**, and **Copy Link** actions.
- Up to the last 10 duel outcomes are saved locally in `duelHistory` with 1-tap **Rematch** buttons.

### Persistence & Storage (`src/game/storage.ts`)
- Stored under `localStorage` key `gamepad_win_progress_v2` (with seamless migration from legacy `orbit_snap_progress_v1`).
- Tracks per-game high scores, daily streaks, `arcadeCoins`, `adFreePass`, `runsSinceInterstitial`, `unlockedCosmetics`, `equippedCosmetics`, `duelHistory`, and audio mute state (`src/game/audio.ts`).

---

## 2. Game Catalog (6 Titles)

| # | Game | Core Mechanic | Modes | Engine / Component | Equipped Cosmetic Type |
|---|------|---------------|-------|--------------------|------------------------|
| 01 | **Slice & Balance** | Swipe across 2D polygons to slice target percentages/grams on a digital scale (`TOTAL_SLICE_DAILY_ROUNDS = 8`). | Daily (8 cuts) / Endless / 1v1 Duel | `src/game/sliceEngine.ts` | Blade (`chef`, `katana`, `laser`, `wheel`) |
| 02 | **Snack Drop** | Rigid-body circle physics merge & overflow container with 10 snack tiers (`🫐` → `👑`). | Daily / Endless / 1v1 Duel | `src/game/mergeEngine.ts` | Container Jar (`classic`, `frosted`, `neon_jar`, `bento`) |
| 03 | **Orbit Snap** | One-tap tangential orbital slingshot across Anchor, Spinner, Drifter, Unstable, and Booster planets. | Daily / Endless / 1v1 Duel | `src/game/engine.ts` | Comet Trail (`streak`, `solar`, `aurora`, `void`) |
| 04 | **Tiny Horde** | Virtual thumbstick / WASD auto-shooter with XP gems and 3-choice upgrade drafting (`HordeUpgradeModal.tsx`). | Daily / Endless / 1v1 Duel | `src/game/hordeEngine.ts` | Ship Hull (`amber`, `cyan`, `crimson`, `emerald`) |
| 05 | **Signal Zero** | 6×6 interactive laser-routing grid (mirrors, splitters, prism elbows) traced live via SVG overlay. | Daily (5 boards) / 60s Blitz / 1v1 Duel | `src/components/SignalZeroGame.tsx` + `src/game/signalGenerator.ts` | Circuit Board (`slate`, `blueprint`, `matrix`, `terminal`) |
| 06 | **Stack & Crush** | Precision timing tower stacker with overhang debris, atmospheric altitude progression, and 5th-floor Crush combos. | Daily / Endless / 1v1 Duel | `src/game/stackEngine.ts` | Tower Finish (`prism`, `titanium`, `marble`, `obsidian`) |

---

## 3. Monetization Architecture & Rules

### Competitive Integrity Guardrail
- **Daily Seeds (`daily`) and 1v1 Duels (`duel`) never permit revives or mid-run gameplay boosts.** All competitive scores reflect pure deterministic skill.
- **Cosmetics are 100% visual** and work across all modes.
- **Endless (`endless`) only** enables Second Chance revives (max `1` per run) and mid-run tactical boosts (max `1` per run).

### Pluggable Ad Adapter (`src/game/ads.ts`, `src/components/AdModal.tsx`)
All ad requests route through the `AdProvider` interface:
- `requestRewardedAd(placement, title, rewardLabel)` (`durationSeconds: 5`)
- `requestInterstitialAd()` (`durationSeconds: 4`)

By default, `defaultSimulatedAdProvider` (`UiDrivenAdProvider`) drives `AdModal.tsx` with a countdown preview overlay (cancellable on rewarded clips; unskippable countdown on interstitial breaks). To connect Google H5 Games Ads (`adBreak`), Poki, or CrazyGames in production, implement `AdProvider` and register it via `setAdProvider(customProvider)`.

### Economy Loops (`src/game/cosmetics.ts`, `src/game/storage.ts`)
- **Starter Balance**: New players begin with `120` Arcade Coins.
- **Per-Run Payouts (`computeCoinsForRun`)**:
  - Score payout: `8` to `80` coins (`clamp(8, 80, round(score / 45))`)
  - Daily run bonus: `+25` coins
  - Full Daily clear bonus (`failureReason === 'complete'`): `+25` coins
  - 1v1 Duel victory bonus: `+25` coins
- **Rewarded Shop Drop**: Watching a 5s rewarded clip in `ShopModal.tsx` awards `+75` Arcade Coins (`REWARDED_SHOP_COINS = 75`).
- **Ad-Free Pass**: Unlocked permanently for `500` Arcade Coins (`AD_FREE_PASS_PRICE = 500`), setting `adFreePass: true` and disabling all between-run interstitials.

### Endless Second Chance Revives (`src/components/ReviveModal.tsx`)
When an Endless run ends with `canRevive === true`, `App.tsx` pauses before finalizing `recordRunResult` (preventing double-counting coins or interstitial counters) and offers a choice of **Watch 5s Clip (Free Revive)** or **Spend 60 Coins** (`ENDLESS_REVIVE_COIN_COST = 60`):
- **Slice & Balance**: Restores `+1` Strike (`lives`) while preserving current round and streak.
- **Snack Drop**: Clears the upper ~30% of stacked snacks / rim hazards with particle shockwaves and resets the overflow timer.
- **Orbit Snap**: Places the comet safely back into orbit on the last reached planet (stabilizing it if unstable).
- **Tiny Horde**: Restores `3 HP`, grants `2.4s` invulnerability, and triggers an EMP knockback blast.
- **Signal Zero**: Grants `+15s` Blitz Surge without resetting the active circuit board.
- **Stack & Crush**: Restores ledge width (`+28px`, min `88px`) and slows the next 2 slabs.
- **Flip & Stick**: Respawns safely on the rail with a `2.4s` Phase Shield and clears nearby hazards.
- **Pocket Golf**: Restores `+1` Heart and grants `+2` extra strokes on the active hole.

### Endless Tactical Boosts (`App.tsx`)
While playing Endless mode, a slim bottom action bar offers a once-per-run tactical boost via a **5s Clip** or **35 Arcade Coins** (`ENDLESS_BOOST_COIN_COST = 35`):
- **Slice & Balance**: `+2 Laser Guides`
- **Snack Drop**: `Swap + Settle` (swaps held snack with next snack and settles the stack)
- **Orbit Snap**: `3x Magnet` (`1.24x` capture radius and stronger magnetic pull for 3 landings)
- **Tiny Horde**: `Bonus Draft` (opens an immediate 3-upgrade draft)
- **Signal Zero**: `Pulse Hint` (evaluates candidate tile rotations and highlights/rotates 1 helpful tile)
- **Stack & Crush**: `Slow-Mo (4)` (`0.72x` horizontal slab speed for the next 4 floors)
- **Flip & Stick**: `Phase Shield` (absorbs 1 collision / `8.0s` shield bubble)
- **Pocket Golf**: `Pro Aim (3)` (extends aim preview across double wall bounces for 3 shots)

### Interstitial Cadence (`App.tsx`)
- `runsSinceInterstitial` increments on each completed run when `!adFreePass`.
- When clicking **Play Again**, **Switch Mode**, or returning to **All Games** after a finished run, `maybeShowInterstitial()` displays a 4s break only if `!progress.adFreePass && progress.runsSinceInterstitial >= 4`, then resets `runsSinceInterstitial` to `0`.
- Interstitials never interrupt active gameplay.

### Cosmetic Shop (`src/components/ShopModal.tsx`, `src/game/cosmetics.ts`)
- Contains **32 items** (4 per game across 8 games: 1 unlocked starter + 3 unlockable items priced between `120` and `320` coins).
- Slice & Balance blades (`chef`, `katana`, `laser`, `wheel`) can be unlocked either via in-game skill milestones in `recordRunResult` or directly in the Shop.

---

## 4. Year-Round Level Generation & UGC (`src/game/levelGenerator.ts`, `scripts/generate-year-levels.ts`, `src/game/golfUgc.ts`)

- **Deterministic 365+ Day Levels**: `levelGenerator.ts` uses `mulberry32` + `hashString` (`YYYY-MM-DD` + `game` + `stageIndex`) to generate 5-stage Daily tours and infinite Endless stages for **Flip & Stick** (solvable gravity-flip corridors with robot vacuums, saws, pulsed lasers, and boost pads) and **Pocket Golf** (reachability-validated trickshot holes with angled rails, bumpers, sand traps, warp portals, and moving gates), plus cross-game stage specs across all 8 games.
- **CLI Generator Script**: `npx tsx scripts/generate-year-levels.ts` exercises `generateYearLevelPack(365)` to generate and verify 365 days × 5 stages across all 8 games (`--days`, `--stages`, `--year`, `--out` flags supported).
- **Pocket Golf Course Maker (UGC)**: Players can build custom Pocket Golf courses in `GolfMakerModal.tsx`, verify solvability via mandatory `Test & Verify`, save locally (`My Courses`), and share zero-server `?golf_ugc=...` links.
- **Developer Agent Guide**: See [`LEVEL_GENERATION_GUIDE.md`](./LEVEL_GENERATION_GUIDE.md) for complete schemas, seeding rules, solvability invariants, and extension playbooks.

---

## 5. Source File Reference

- `src/App.tsx`: Top-level state machine (`HUB` / `GAME`), engine lifecycle for 8 games, Endless boost bar, revive orchestration, and interstitial pacing.
- `src/components/HubView.tsx`: Arcade hub UI, top-bar Coins/Shop trigger, 8-game launcher cards, incoming duel banner, and recent duel history.
- `src/components/GameHUD.tsx`: Shared top telemetry HUD across all 8 games.
- `src/components/GameOverModal.tsx`: Post-run stats, `+Coins Earned` readout, spoiler-free logs, and rematch/share actions.
- `src/components/ShopModal.tsx`: Coin balance, rewarded clip button, Ad-Free Pass purchase, game filter tabs, and 32-item cosmetic catalog.
- `src/components/ReviveModal.tsx`: Endless-only Second Chance prompt (5s clip or 60 Coins).
- `src/components/AdModal.tsx`: Simulated H5 ad countdown presenter wired to `defaultSimulatedAdProvider`.
- `src/game/flipEngine.ts` & `src/game/golfEngine.ts`: Canvas engines for **Flip & Stick** and **Pocket Golf**.
- `src/game/levelGenerator.ts` & `scripts/generate-year-levels.ts`: Reusable 365-day multi-game deterministic level generator and CLI script.
- `src/game/ads.ts`: Pluggable `AdProvider` contract and request helpers.
- `src/game/cosmetics.ts`: Central pricing constants and 32-item cosmetic catalog.
- `src/game/storage.ts`: LocalStorage persistence, coin payouts, cosmetic unlocks, and interstitial counter management.

