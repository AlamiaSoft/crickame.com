import { hashSeed } from '../../prng';
import type {
  GalaxyInvadersCommand,
  GalaxyInvadersConfig,
  GalaxyInvadersEvent,
  GalaxyInvadersState,
  PowerUpKind,
  Projectile,
  WeaponKind,
} from './types';
import {
  buildWaveDefinition,
  createShieldBunkers,
  DEFAULT_GALAXY_INVADERS_CONFIG,
} from './waves';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Pure deterministic linear-congruential step so PRNG state lives in immutable state */
function nextRand(seed: number): [number, number] {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return [next / 4294967296, next];
}

function weaponCooldown(weapon: WeaponKind): number {
  switch (weapon) {
    case 'overdrive':
      return 0.11;
    case 'twin':
      return 0.2;
    case 'spread':
      return 0.24;
    default:
      return 0.23;
  }
}

export function createInitialGalaxyInvadersState(
  config: GalaxyInvadersConfig = DEFAULT_GALAXY_INVADERS_CONFIG,
  wave = 1
): GalaxyInvadersState {
  const def = buildWaveDefinition(wave, config, 100);
  const rngSeed = hashSeed(`galaxy-invaders:${config.seed}:${wave}`);
  return {
    phase: 'READY',
    wave,
    endlessUnlocked: false,
    inEndless: config.mode === 'endless',
    score: 0,
    lives: config.lives,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    kills: 0,
    elapsedSeconds: 0,
    rngState: rngSeed,
    nextEntityId: 1000,
    formationDir: 1,
    formationOffsetX: 0,
    formationOffsetY: 0,
    enemyFireTimer: 1.1,
    diveTimer: wave >= 2 ? 2.8 : 99,
    ufoTimer: 11,
    player: {
      x: config.worldWidth / 2,
      y: config.worldHeight - 48,
      width: 56,
      height: 28,
      weapon: 'laser',
      weaponTimer: 0,
      fireCooldown: 0,
      burstCooldown: 0,
      invulnerableTimer: 0,
      firing: false,
    },
    invaders: def.invaders,
    boss: def.boss,
    shields: createShieldBunkers(config.worldWidth),
    projectiles: [],
    powerUps: [],
    ufo: null,
    lastEvents: [],
  };
}

function spawnWaveState(
  prev: GalaxyInvadersState,
  nextWave: number,
  config: GalaxyInvadersConfig,
  inEndless: boolean
): GalaxyInvadersState {
  const def = buildWaveDefinition(nextWave, config, prev.nextEntityId + 10);
  return {
    ...prev,
    phase: 'PLAYING',
    wave: nextWave,
    inEndless,
    formationDir: 1,
    formationOffsetX: 0,
    formationOffsetY: 0,
    enemyFireTimer: Math.max(0.45, 1.05 - nextWave * 0.06),
    diveTimer: nextWave >= 2 ? Math.max(1.4, 3.0 - nextWave * 0.18) : 99,
    ufoTimer: 10,
    invaders: def.invaders,
    boss: def.boss,
    projectiles: [],
    powerUps: [],
    ufo: null,
    nextEntityId: prev.nextEntityId + 200,
    player: {
      ...prev.player,
      x: config.worldWidth / 2,
      fireCooldown: 0.12,
      invulnerableTimer: 1.0,
    },
    lastEvents: [],
  };
}

export function applyGalaxyInvadersCommand(
  state: GalaxyInvadersState,
  command: GalaxyInvadersCommand,
  config: GalaxyInvadersConfig = DEFAULT_GALAXY_INVADERS_CONFIG
): GalaxyInvadersState {
  if (command.type === 'RESTART') {
    const fresh = createInitialGalaxyInvadersState(config, 1);
    return { ...fresh, phase: 'PLAYING' };
  }

  if (command.type === 'START') {
    if (state.phase === 'READY') {
      return { ...state, phase: 'PLAYING', lastEvents: [] };
    }
    return state;
  }

  if (command.type === 'NEXT_WAVE') {
    if (state.phase === 'WAVE_CLEAR') {
      return spawnWaveState(state, state.wave + 1, config, state.inEndless);
    }
    return state;
  }

  if (command.type === 'CONTINUE_ENDLESS') {
    if (state.phase === 'BOSS_CLEAR') {
      return spawnWaveState(
        { ...state, endlessUnlocked: true },
        state.wave + 1,
        config,
        true
      );
    }
    return state;
  }

  if (command.type === 'FINISH_CAMPAIGN') {
    if (state.phase === 'BOSS_CLEAR') {
      return {
        ...state,
        phase: 'VICTORY',
        endlessUnlocked: true,
        lastEvents: [{ type: 'victory' }],
      };
    }
    return state;
  }

  if (command.type === 'SET_PLAYER_X') {
    const half = state.player.width / 2;
    const x = clamp(command.x, half + 12, config.worldWidth - half - 12);
    return {
      ...state,
      player: {
        ...state.player,
        x,
        firing: command.firing !== undefined ? command.firing : state.player.firing,
      },
    };
  }

  if (command.type === 'MOVE_PLAYER') {
    const half = state.player.width / 2;
    const speed = 520;
    const x = clamp(
      state.player.x + command.dir * speed * Math.min(0.05, Math.max(0, command.dt)),
      half + 12,
      config.worldWidth - half - 12
    );
    return {
      ...state,
      player: {
        ...state.player,
        x,
        firing: command.firing !== undefined ? command.firing : state.player.firing,
      },
    };
  }

  if (command.type === 'SET_FIRING') {
    return {
      ...state,
      player: { ...state.player, firing: command.firing },
    };
  }

  if (command.type === 'BURST') {
    if (state.phase !== 'PLAYING' || state.player.burstCooldown > 0) {
      return { ...state, lastEvents: [] };
    }
    let nextId = state.nextEntityId;
    const angles = [-0.32, -0.16, 0, 0.16, 0.32];
    const burstShots: Projectile[] = angles.map((angle) => ({
      id: nextId++,
      from: 'player',
      x: state.player.x,
      y: state.player.y - 18,
      vx: Math.sin(angle) * 680,
      vy: -Math.cos(angle) * 680,
      radius: 5,
      damage: 2,
      color: '#FFC21C',
    }));
    return {
      ...state,
      nextEntityId: nextId,
      projectiles: [...state.projectiles, ...burstShots],
      player: { ...state.player, burstCooldown: 3.5 },
      lastEvents: [{ type: 'burst', x: state.player.x, y: state.player.y - 18 }],
    };
  }

  // TICK
  if (state.phase !== 'PLAYING') {
    return { ...state, lastEvents: [] };
  }

  const dt = Math.min(0.035, Math.max(0.001, command.dt));
  const events: GalaxyInvadersEvent[] = [];
  let rng = state.rngState;
  let nextId = state.nextEntityId;
  let score = state.score;
  let lives = state.lives;
  let combo = state.combo;
  let maxCombo = state.maxCombo;
  let comboTimer = Math.max(0, state.comboTimer - dt);
  if (comboTimer === 0) combo = 0;
  let kills = state.kills;
  let phase: GalaxyInvadersState['phase'] = state.phase;
  let endlessUnlocked = state.endlessUnlocked;

  const player = { ...state.player };
  player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  player.burstCooldown = Math.max(0, player.burstCooldown - dt);
  player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);
  if (player.weapon !== 'laser') {
    player.weaponTimer = Math.max(0, player.weaponTimer - dt);
    if (player.weaponTimer <= 0) {
      player.weapon = 'laser';
    }
  }

  const projectiles = state.projectiles.map((p) => ({ ...p }));
  const powerUps = state.powerUps.map((p) => ({ ...p }));
  const shields = state.shields.map((s) => ({ ...s }));
  const invaders = state.invaders.map((inv) => ({ ...inv }));
  let boss = state.boss ? { ...state.boss } : null;
  let ufo = state.ufo ? { ...state.ufo } : null;

  // 1. Auto-fire when player is holding/moving
  if (player.firing && player.fireCooldown <= 0) {
    player.fireCooldown = weaponCooldown(player.weapon);
    if (player.weapon === 'twin') {
      projectiles.push(
        { id: nextId++, from: 'player', x: player.x - 14, y: player.y - 16, vx: 0, vy: -720, radius: 4, damage: 1, color: '#08BCEB' },
        { id: nextId++, from: 'player', x: player.x + 14, y: player.y - 16, vx: 0, vy: -720, radius: 4, damage: 1, color: '#08BCEB' }
      );
    } else if (player.weapon === 'spread') {
      const spreadAngles = [-0.2, 0, 0.2];
      for (const a of spreadAngles) {
        projectiles.push({
          id: nextId++,
          from: 'player',
          x: player.x,
          y: player.y - 16,
          vx: Math.sin(a) * 690,
          vy: -Math.cos(a) * 690,
          radius: 4.5,
          damage: 1,
          color: '#FFC21C',
        });
      }
    } else if (player.weapon === 'overdrive') {
      projectiles.push({
        id: nextId++,
        from: 'player',
        x: player.x,
        y: player.y - 18,
        vx: 0,
        vy: -820,
        radius: 5,
        damage: 1.5,
        color: '#F472B6',
      });
    } else {
      projectiles.push({
        id: nextId++,
        from: 'player',
        x: player.x,
        y: player.y - 16,
        vx: 0,
        vy: -700,
        radius: 4,
        damage: 1,
        color: '#38BDF8',
      });
    }
    events.push({ type: 'shoot', x: player.x, y: player.y - 16 });
  }

  // 2. Formation march + adaptive dive-bombers
  const aliveInvaders = invaders.filter((i) => i.alive);
  const aliveRatio = invaders.length > 0 ? aliveInvaders.length / invaders.length : 1;
  const marchSpeed = (44 + state.wave * 7) * (1 + (1 - aliveRatio) * 1.45);
  let formationDir = state.formationDir;
  let formationOffsetX = state.formationOffsetX + formationDir * marchSpeed * dt;
  let formationOffsetY = state.formationOffsetY;

  let hitEdge = false;
  for (const inv of aliveInvaders) {
    if (inv.diving) continue;
    const candidateX = inv.homeX + formationOffsetX;
    if (candidateX - inv.width / 2 <= 24 && formationDir < 0) hitEdge = true;
    if (candidateX + inv.width / 2 >= config.worldWidth - 24 && formationDir > 0) hitEdge = true;
  }

  if (hitEdge) {
    formationDir = formationDir === 1 ? -1 : 1;
    formationOffsetY += boss?.alive ? 6 : 18;
  }

  // Trigger adaptive dive-bomber (Wave 2+)
  let diveTimer = state.diveTimer - dt;
  if (diveTimer <= 0 && aliveInvaders.length > 0) {
    const candidates = aliveInvaders.filter((i) => !i.diving && (i.kind === 'diver' || i.kind === 'striker' || i.kind === 'scout'));
    if (candidates.length > 0) {
      let r: number;
      [r, rng] = nextRand(rng);
      const chosen = candidates[Math.floor(r * candidates.length)]!;
      chosen.diving = true;
      chosen.divePhase = 0;
      chosen.diveOriginX = chosen.homeX + formationOffsetX;
      chosen.diveOriginY = chosen.homeY + formationOffsetY;
      chosen.diveTargetX = clamp(player.x, 60, config.worldWidth - 60);
    }
    diveTimer = Math.max(1.5, 3.6 - state.wave * 0.16);
  }

  let breachedBottom = false;
  for (const inv of aliveInvaders) {
    if (inv.diving) {
      inv.divePhase += dt * 0.72;
      if (inv.divePhase >= 1) {
        inv.diving = false;
        inv.divePhase = 0;
        inv.x = inv.homeX + formationOffsetX;
        inv.y = inv.homeY + formationOffsetY;
      } else {
        const t = inv.divePhase;
        const swoopArc = Math.sin(t * Math.PI);
        const homeNowX = inv.homeX + formationOffsetX;
        const homeNowY = inv.homeY + formationOffsetY;
        inv.x = homeNowX * (1 - swoopArc) + inv.diveTargetX * swoopArc + Math.sin(t * Math.PI * 2) * 34;
        inv.y = homeNowY + swoopArc * (config.worldHeight - 130 - homeNowY);
      }
    } else {
      inv.x = inv.homeX + formationOffsetX;
      inv.y = inv.homeY + formationOffsetY;
      if (inv.y + inv.height / 2 >= player.y - 26) {
        breachedBottom = true;
      }
    }
  }

  // 3. Boss AI (Wave 5, 10, ...)
  if (boss && boss.alive) {
    boss.phase = boss.hp <= boss.maxHp * 0.5 ? 2 : 1;
    const speedMult = boss.phase === 2 ? 1.45 : 1;
    boss.x += boss.vx * speedMult * dt;
    if (boss.x - boss.width / 2 <= 36) {
      boss.x = 36 + boss.width / 2;
      boss.vx = Math.abs(boss.vx);
    } else if (boss.x + boss.width / 2 >= config.worldWidth - 36) {
      boss.x = config.worldWidth - 36 - boss.width / 2;
      boss.vx = -Math.abs(boss.vx);
    }

    boss.fireTimer -= dt;
    if (boss.fireTimer <= 0) {
      const spread = boss.phase === 2 ? [-0.3, -0.14, 0, 0.14, 0.3] : [-0.18, 0, 0.18];
      for (const ang of spread) {
        projectiles.push({
          id: nextId++,
          from: 'enemy',
          x: boss.x + ang * 110,
          y: boss.y + boss.height / 2,
          vx: Math.sin(ang) * 280,
          vy: Math.cos(ang) * (boss.phase === 2 ? 320 : 265),
          radius: 5.5,
          damage: 1,
          color: '#FF4D6D',
        });
      }
      boss.fireTimer = boss.phase === 2 ? 0.95 : 1.35;
    }
  }

  // 4. Regular enemy firing
  let enemyFireTimer = state.enemyFireTimer - dt;
  if (enemyFireTimer <= 0 && aliveInvaders.length > 0) {
    let r: number;
    [r, rng] = nextRand(rng);
    const shooter = aliveInvaders[Math.floor(r * aliveInvaders.length)]!;
    const dx = player.x - shooter.x;
    const aimVx = shooter.kind === 'commander' || shooter.diving ? clamp(dx * 0.35, -110, 110) : 0;
    projectiles.push({
      id: nextId++,
      from: 'enemy',
      x: shooter.x,
      y: shooter.y + shooter.height / 2,
      vx: aimVx,
      vy: 260 + state.wave * 16,
      radius: 4.5,
      damage: 1,
      color: shooter.kind === 'diver' ? '#FB7185' : '#A855F7',
    });
    enemyFireTimer = Math.max(0.32, 1.05 - state.wave * 0.065);
  }

  // 5. Mystery UFO flyby
  let ufoTimer = state.ufoTimer - dt;
  if (!ufo && ufoTimer <= 0) {
    let r: number;
    [r, rng] = nextRand(rng);
    const fromLeft = r < 0.5;
    ufo = {
      x: fromLeft ? -40 : config.worldWidth + 40,
      y: 44,
      vx: fromLeft ? 165 : -165,
      width: 56,
      height: 24,
      points: 300 + state.wave * 50,
      alive: true,
    };
    ufoTimer = 16;
  } else if (ufo && ufo.alive) {
    ufo.x += ufo.vx * dt;
    if (ufo.x < -70 || ufo.x > config.worldWidth + 70) {
      ufo = null;
    }
  }

  // Helper to spawn power-ups deterministically
  const maybeDropPowerUp = (x: number, y: number, guaranteed: boolean) => {
    let r: number;
    [r, rng] = nextRand(rng);
    if (!guaranteed && r > 0.16) return;
    let r2: number;
    [r2, rng] = nextRand(rng);
    const kinds: PowerUpKind[] = ['twin', 'spread', 'overdrive', 'shield'];
    const kind = kinds[Math.floor(r2 * kinds.length)]!;
    powerUps.push({ id: nextId++, kind, x, y, vy: 145, radius: 14 });
  };

  // 6. Advance projectiles & resolve collisions
  const survivingProjectiles: Projectile[] = [];
  for (const p of projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y < -20 || p.y > config.worldHeight + 20 || p.x < -20 || p.x > config.worldWidth + 20) {
      continue;
    }

    let consumed = false;

    // Check shield bunker collisions
    for (const sh of shields) {
      if (sh.hp <= 0) continue;
      if (
        p.x + p.radius >= sh.x &&
        p.x - p.radius <= sh.x + sh.width &&
        p.y + p.radius >= sh.y &&
        p.y - p.radius <= sh.y + sh.height
      ) {
        if (p.from === 'enemy') {
          sh.hp = Math.max(0, sh.hp - 1);
          consumed = true;
        } else {
          // Player shots pass cleanly through their own energy bunkers!
        }
        break;
      }
    }
    if (consumed) continue;

    if (p.from === 'player') {
      // Hit Mystery UFO
      if (
        ufo &&
        ufo.alive &&
        Math.abs(p.x - ufo.x) <= ufo.width / 2 + p.radius &&
        Math.abs(p.y - ufo.y) <= ufo.height / 2 + p.radius
      ) {
        score += ufo.points;
        combo += 1;
        maxCombo = Math.max(maxCombo, combo);
        comboTimer = 2.8;
        events.push({ type: 'ufo_kill', x: ufo.x, y: ufo.y, points: ufo.points, label: `+${ufo.points} UFO` });
        maybeDropPowerUp(ufo.x, ufo.y, true);
        ufo = null;
        continue;
      }

      // Hit Boss
      if (
        boss &&
        boss.alive &&
        Math.abs(p.x - boss.x) <= boss.width / 2 + p.radius &&
        Math.abs(p.y - boss.y) <= boss.height / 2 + p.radius
      ) {
        boss.hp = Math.max(0, boss.hp - p.damage);
        if (boss.hp <= 0) {
          boss.alive = false;
          const bonus = 1500 + state.wave * 200;
          score += bonus;
          kills += 1;
          events.push({ type: 'boss_kill', x: boss.x, y: boss.y, points: bonus, label: `+${bonus} BOSS!` });
          maybeDropPowerUp(boss.x, boss.y, true);
        } else {
          score += 20;
          events.push({ type: 'boss_hit', x: p.x, y: p.y });
        }
        continue;
      }

      // Hit Invader
      for (const inv of invaders) {
        if (!inv.alive) continue;
        if (
          Math.abs(p.x - inv.x) <= inv.width / 2 + p.radius &&
          Math.abs(p.y - inv.y) <= inv.height / 2 + p.radius
        ) {
          inv.hp -= p.damage;
          consumed = true;
          if (inv.hp <= 0) {
            inv.alive = false;
            kills += 1;
            combo += 1;
            maxCombo = Math.max(maxCombo, combo);
            comboTimer = 2.4;
            const mult = Math.min(4, 1 + Math.floor(combo / 4) * 0.5);
            const pts = Math.round(inv.points * mult);
            score += pts;
            events.push({ type: 'invader_kill', x: inv.x, y: inv.y, points: pts });
            maybeDropPowerUp(inv.x, inv.y, false);
          } else {
            events.push({ type: 'invader_hit', x: inv.x, y: inv.y });
          }
          break;
        }
      }
      if (!consumed) survivingProjectiles.push(p);
    } else {
      // Enemy projectile hitting player
      if (
        player.invulnerableTimer <= 0 &&
        Math.abs(p.x - player.x) <= player.width / 2 - 4 + p.radius &&
        Math.abs(p.y - player.y) <= player.height / 2 + p.radius
      ) {
        lives = Math.max(0, lives - 1);
        combo = 0;
        comboTimer = 0;
        player.weapon = 'laser';
        player.weaponTimer = 0;
        player.invulnerableTimer = 1.8;
        events.push({ type: 'player_hit', x: player.x, y: player.y });
        continue;
      }
      survivingProjectiles.push(p);
    }
  }

  // 7. Diving invader body collision with player
  if (player.invulnerableTimer <= 0) {
    for (const inv of invaders) {
      if (!inv.alive || !inv.diving) continue;
      if (
        Math.abs(inv.x - player.x) <= (inv.width + player.width) * 0.42 &&
        Math.abs(inv.y - player.y) <= (inv.height + player.height) * 0.42
      ) {
        inv.alive = false;
        lives = Math.max(0, lives - 1);
        combo = 0;
        player.weapon = 'laser';
        player.weaponTimer = 0;
        player.invulnerableTimer = 1.8;
        events.push({ type: 'player_hit', x: player.x, y: player.y });
        break;
      }
    }
  }

  // 8. Power-Up Drops collection
  const survivingPowerUps = [];
  for (const drop of powerUps) {
    drop.y += drop.vy * dt;
    if (drop.y > config.worldHeight + 24) continue;
    if (
      Math.abs(drop.x - player.x) <= player.width / 2 + drop.radius &&
      Math.abs(drop.y - player.y) <= player.height / 2 + drop.radius
    ) {
      if (drop.kind === 'shield') {
        if (lives < config.maxLives) lives += 1;
        for (const sh of shields) {
          sh.hp = Math.min(sh.maxHp, sh.hp + 1);
        }
        events.push({ type: 'powerup', x: drop.x, y: drop.y, label: 'SHIELD +1' });
      } else {
        player.weapon = drop.kind;
        player.weaponTimer = drop.kind === 'overdrive' ? 9 : drop.kind === 'spread' ? 11 : 12;
        events.push({ type: 'powerup', x: drop.x, y: drop.y, label: drop.kind.toUpperCase() });
      }
      score += 100;
      continue;
    }
    survivingPowerUps.push(drop);
  }

  // 9. Terminal / Wave Transition Evaluation
  const remainingInvaders = invaders.filter((i) => i.alive).length;
  const bossAlive = Boolean(boss && boss.alive);

  if (lives <= 0 || breachedBottom) {
    lives = 0;
    phase = 'GAME_OVER';
    events.push({ type: 'game_over' });
  } else if (remainingInvaders === 0 && !bossAlive) {
    const waveClearBonus = 250 + state.wave * 75;
    score += waveClearBonus;
    if (!state.inEndless && state.wave === config.campaignWaves) {
      endlessUnlocked = true;
      phase = 'BOSS_CLEAR';
      events.push({ type: 'boss_clear', points: waveClearBonus });
    } else {
      phase = 'WAVE_CLEAR';
      events.push({ type: 'wave_clear', points: waveClearBonus });
    }
  }

  return {
    ...state,
    phase,
    endlessUnlocked,
    score,
    lives,
    combo,
    maxCombo,
    comboTimer,
    kills,
    elapsedSeconds: state.elapsedSeconds + dt,
    rngState: rng,
    nextEntityId: nextId,
    formationDir,
    formationOffsetX,
    formationOffsetY,
    enemyFireTimer,
    diveTimer,
    ufoTimer,
    player,
    invaders,
    boss,
    shields,
    projectiles: survivingProjectiles,
    powerUps: survivingPowerUps,
    ufo,
    lastEvents: events,
  };
}

export function calculateGalaxyInvadersScore(state: GalaxyInvadersState): number {
  const waveBonus = (state.wave - 1) * 150;
  const lifeBonus = state.phase === 'VICTORY' ? state.lives * 250 : 0;
  return Math.max(0, Math.round(state.score + waveBonus + lifeBonus));
}

export function buildGalaxyInvadersShareText(
  state: GalaxyInvadersState,
  url = 'https://play.gamepad.win/arcade/galaxy-invaders'
): string {
  const finalScore = calculateGalaxyInvadersScore(state);
  const badge =
    state.inEndless
      ? `Endless Wave ${state.wave}`
      : state.phase === 'VICTORY' || state.phase === 'BOSS_CLEAR'
        ? 'Sector 5 Boss Cleared!'
        : `Wave ${state.wave}`;
  return [
    `👾 Galaxy Invaders — GAMEPAD.win`,
    `⚡ ${badge} · Score: ${finalScore.toLocaleString()} · Kills: ${state.kills}`,
    `🔥 Max Combo: ×${Math.max(1, state.maxCombo)}`,
    `Play free: ${url}`,
  ].join('\n');
}
