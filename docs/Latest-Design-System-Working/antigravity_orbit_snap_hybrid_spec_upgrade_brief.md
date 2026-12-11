# Antigravity Upgrade Brief: Orbit Snap (Hybrid Platform + Session Upgrades)

**Target File / Game:** `/arcade/orbit-snap` (`Orbit Snap`)  
**Objective:** Preserve the signature physics feel, planetary variety, timed nova tension, and lush multi-hued nebula backdrop of the original GAMEPAD.win **Orbit Snap** build while integrating the visual, procedural, and audio upgrades designed in this session.

---

## 1. Original Platform Mechanics & Visuals to Preserve (MANDATORY)

1. **Comet Flight Velocity & Smooth Trajectory Feel:**
   * Maintain crisp, high-momentum tangential launch velocity (`560–620 px/s`) with smooth `60fps` delta-time (`dt`) camera tracking (`lerp` vertical follow with subtle forward look-ahead) so slingshotting between distant wells feels fluid and weighty.
2. **Wide Varying Planetary Radii:**
   * Keep strong visual and mechanical contrast between planet sizes (`coreRadius` spanning `16px` compact fast-spin moons up to `38px` massive gravity giants), with proportional capture ring radii (`coreRadius + 30px..48px`) and inverse-size angular velocity (`smaller moons spin faster; larger giants spin steadier`).
3. **Timed Blast-Off Planets (`Unstable Nova` / Fuse Wells):**
   * Certain planets feature a visible **countdown radial fuse ring** (`3.5s–5.0s`) that activates the moment the comet lands on them.
   * The player **must launch again before the fuse ring expires**, or the star goes supernova (`triggerGameOver('Supernova blast! Launch before the fuse expires')`). Include subtle audio warning ticks in the final `1.2s`.
4. **Multi-Hued Nebula Clouds & Parallax Starfield:**
   * Render layered, soft radial nebula clouds drifting at deep parallax (`0.08–0.18` scroll factor) in shifting cosmic hues (**Electric Cyan `#2BE4FF`**, **Cosmic Violet `#B24BF3`**, **Royal Cobalt `#1D6EFF`**, and **Solar Amber `#FFB81C`**) beneath multi-depth twinkling stars.

---

## 2. Session Upgrades to Integrate (MANDATORY)

1. **Persistent 4-Layer Additive Golden Flame Comet (`globalCompositeOperation = 'lighter'`):**
   * Keep the exact 4-layer flame comet active **both** while orbiting a planet **and** while rocketing through space:
     1. **Hot Core Orb:** Solid bright cream-white `#FFFBEB` leading circle (`5–6px`).
     2. **Radial Flame Bloom:** Soft additive radial gradient (`2.8×–3.8×` core radius) fading from molten gold (`0.92` alpha) through amber (`0.28` at `50%`) to `0` at the edge.
     3. **Tapered Dual-Pass Flame Ribbon Trail:** `24–44` point polyline (`lineCap = 'round'`) drawn in two additive passes—wide soft golden **Outer Aura** (`2.5×` core radius) and bright **Inner Plasma Filament** (`1.05×` core radius).
     4. **Shedding Ember Sparks & Target-Lock Tangent Ray:** Emit tiny amber/gold embers (`1.6–4px`, `0.26–0.48s` life) behind the head; project a dashed (`[5, 6]`, `2px`) tangent aim ray that shifts from molten gold (`#FBBF24`) to **Target-Lock Emerald (`#34D399`)** with a lock-on ring when lined up on a target planet's gravity well.
2. **Natural Deep-Space Flame Burn-Out ("Diminish into Zilch"):**
   * Never terminate a vertical flight with an invisible ceiling explosion. Instead, give deep-space flight a `~2.3s` fuel curve (`fuelRatio: 1 → 0`) that smoothly shrinks the comet's core radius, bloom, ribbon length, and alpha until it fizzles quietly into embers if no planet is intercepted.
3. **Data-Driven 500-Stage Generator (`STAGE_DATA_SOURCE` + Anti-Memorization Salt):**
   * Generate `500` progressive stages from structured sector configs (biome names, gap ranges, planet size variance, nova fuse timers, and drift probabilities).
   * In **Endless** mode, mix a fresh per-run random salt into the `Mulberry32` PRNG so planet positions and sizes randomize on every play; in **Daily UTC** and **1v1 Duel** modes, lock the PRNG to the deterministic seed.
4. **1v1 Seed-Matched Duels (Async Share Link + Live Rival Ghost):**
   * Support sharing a deterministic `DUEL-XXXXXX` seed link (identical 500-stage universe on any device) and render a live **Cosmic Violet Rival Ghost Comet** (`40-byte` state sync model) racing up the same seeded planets.
5. **Selectable 4-Track Synthwave Playlist & Dynamic In-Level Intensity:**
   * Include the platform-wide track switcher (`Neon Nebula`, `Solar Drift`, `Hyperdrive 128`, `Midnight Pulsar`) and smoothly scale musical intensity (`Tier 0 → Tier 3`: adding kick pulse, upper-octave arpeggios, and harmonic fifths) as the player advances stages and builds combo streaks.