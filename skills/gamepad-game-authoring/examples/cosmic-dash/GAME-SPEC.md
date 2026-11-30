# Cosmic Dash — Game Specification

**Game Name:** Cosmic Dash  
**Category:** Arcade / Action  
**Audience:** General (Casual & Retro Gamers)  
**Target Duration:** 60–120 seconds per run  
**Engine:** 60 FPS HTML5 Canvas (Zero Third-Party Game Engine Dependency)  
**Contract Conformance:** GameAdapter Contract v1  

---

## 1. Core Mechanics
1. **Pilot & Thrusters**: Player controls a futuristic spacecraft dodging incoming asteroid clusters.
2. **Dynamic Asteroid Waves**: Asteroids spawn with varied radii, tumble rotations, and velocities, scaling with difficulty.
3. **Energy Crystals**: Golden gems drifting downwards. Collecting them increments combo multiplier (up to 10x), boosts score, and replenishes shield energy.
4. **Energy Shield**: Player can activate temporary force field (Spacebar or Click) to vaporize asteroids on contact, consuming shield energy.
5. **Near-Miss Bonus**: Grazing an asteroid without touching grants bonus score and combo advancement.
6. **Damage & Lives**: 3 Hull Integrity lives. Getting hit resets combo and triggers 2.0s invincibility recovery flashing.

---

## 2. Controls
- **Desktop**: Mouse pointer follow, Keyboard (`ArrowLeft` / `ArrowRight` / `A` / `D`, `ArrowUp` / `ArrowDown` / `W` / `S`), `Space` for Shield burst.
- **Mobile/Touch**: Direct finger drag steering, tap to activate shield burst.

---

## 3. Audio & Juice
- Built with procedural Web Audio:
  - Multi-tone crystal collection chimes.
  - Sub-bass collision explosions.
  - Resonant harmonic shield deflection pulse.
  - Parallax dual starfield depth rendering.
  - Particle sparks for collisions, shield hits, and gem collections.
