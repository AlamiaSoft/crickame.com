import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  applyGalaxyInvadersCommand,
  buildGalaxyInvadersShareText,
  buildWaveDefinition,
  calculateGalaxyInvadersScore,
  createInitialGalaxyInvadersState,
  DEFAULT_GALAXY_INVADERS_CONFIG,
  haptics,
  type GalaxyInvadersState,
  type InvaderEntity,
  type PowerUpKind,
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import {
  clientToLogicalPoint,
  computeSafeStageViewport,
  getHudSafeInsets,
  type SafeStageViewport,
} from '../components/hud/responsive-stage';
import { reportGameScore } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'galaxy-invaders',
      backHref: '/arcade',
      primaryMetric: { label: 'Score', selector: '#hud-score' },
      secondaryMetric: { label: 'Lives', selector: '#hud-lives' },
      menuSelectors: ['#btn-pause', '#btn-restart', '#btn-fullscreen'],
      settingsSelectors: ['#btn-sound'],
      toolSelectors: ['#btn-burst'],
      statusSelector: '#hud-wave',
      stageSelector: '#gi-stage-wrap',
    });
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(mountHud, 0));
  } else {
    setTimeout(mountHud, 0);
  }
}
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountStudioRemixBanner,
  resolveFxColorOverride,
  resolveWorldSpecOverride,
} from '../services/studio-slot-runtime';
import { renderStudioWorldSpec2D } from '../services/world-backdrop-2d';

let studioWorldOverride = resolveWorldSpecOverride(null);
let studioFxOverride = resolveFxColorOverride(null);
if (typeof window !== 'undefined') {
  const applyGalaxyStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    studioFxOverride = resolveFxColorOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/arcade/galaxy-invaders');
    }
  };
  applyGalaxyStudio(hydrateActiveStudioProject('galaxy-invaders', applyGalaxyStudio));
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
}

const INVADER_COLORS: Record<InvaderEntity['kind'], { top: string; dark: string; eye: string }> = {
  scout: { top: '#34D399', dark: '#065F46', eye: '#FEF9C3' },
  striker: { top: '#38BDF8', dark: '#075985', eye: '#FFFFFF' },
  diver: { top: '#FB7185', dark: '#881337', eye: '#FDE047' },
  tank: { top: '#FBBF24', dark: '#92400E', eye: '#FFFFFF' },
  commander: { top: '#C084FC', dark: '#581C87', eye: '#38F2FF' },
};

const POWERUP_META: Record<PowerUpKind, { color: string; short: string }> = {
  twin: { color: '#38BDF8', short: '2X' },
  spread: { color: '#FFC21C', short: '3W' },
  overdrive: { color: '#F472B6', short: 'OD' },
  shield: { color: '#34D399', short: '+S' },
};

class GalaxyInvadersController {
  private readonly canvas = document.getElementById('gi-canvas') as HTMLCanvasElement;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly stageWrap = document.getElementById('gi-stage-wrap')!;
  private readonly overlay = document.getElementById('gi-overlay')!;
  private readonly overlayBadge = document.getElementById('overlay-badge')!;
  private readonly overlayTitle = document.getElementById('overlay-title')!;
  private readonly overlayCopy = document.getElementById('overlay-copy')!;
  private readonly overlayCta = document.getElementById('btn-overlay-primary') as HTMLButtonElement;
  private readonly overlayCtaLabel = document.getElementById('overlay-cta-label')!;
  private readonly overlaySecondaryRow = document.getElementById('overlay-secondary-row')!;
  private readonly overlaySecondaryBtn = document.getElementById('btn-overlay-secondary') as HTMLButtonElement;
  private readonly shareBtn = document.getElementById('btn-share-run') as HTMLButtonElement;

  private readonly hudWave = document.getElementById('hud-wave')!;
  private readonly hudScore = document.getElementById('hud-score')!;
  private readonly hudLives = document.getElementById('hud-lives')!;
  private readonly hudWeapon = document.getElementById('hud-weapon')!;
  private readonly hudCombo = document.getElementById('hud-combo')!;
  private readonly burstBtn = document.getElementById('btn-burst') as HTMLButtonElement;
  private readonly burstLabel = document.getElementById('burst-label')!;
  private readonly soundIcon = document.getElementById('sound-icon')!;
  private readonly pauseIcon = document.getElementById('pause-icon')!;

  private readonly config = { ...DEFAULT_GALAXY_INVADERS_CONFIG };
  private state: GalaxyInvadersState;
  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];
  private stars: Star[] = [];
  private paused = false;
  private keys = { left: false, right: false };
  private pointerActive = false;
  private shakeTimer = 0;
  private lastTs = 0;
  private animTime = 0;
  private dpr = 1;
  private stage: SafeStageViewport = computeSafeStageViewport(
    960,
    600,
    DEFAULT_GALAXY_INVADERS_CONFIG.worldWidth,
    DEFAULT_GALAXY_INVADERS_CONFIG.worldHeight
  );

  constructor() {
    this.state = createInitialGalaxyInvadersState(this.config, 1);
    this.initStars();
    this.bindEvents();
    this.resizeStage();
    this.syncHud();
    this.showOverlayForPhase();
    requestAnimationFrame(this.loop);
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 64; i++) {
      this.stars.push({
        x: Math.random() * this.config.worldWidth,
        y: Math.random() * this.config.worldHeight,
        r: i % 5 === 0 ? 1.9 : 1.1,
        speed: i % 5 === 0 ? 48 : 22,
        alpha: 0.25 + (i % 7) * 0.1,
      });
    }
  }

  private bindEvents(): void {
    const ro = new ResizeObserver(() => this.resizeStage());
    ro.observe(this.stageWrap);
    window.addEventListener('resize', () => this.resizeStage());

    // Pointer / touch drag steering + auto-fire while pressed
    const mapClientX = (clientX: number): number => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width) return this.config.worldWidth / 2;
      const pt = clientToLogicalPoint(clientX, 0, rect, this.stage);
      return Math.max(0, Math.min(this.config.worldWidth, pt.x));
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerActive = true;
      this.canvas.setPointerCapture?.(e.pointerId);
      if (this.state.phase === 'READY') {
        this.startOrAdvance();
      }
      this.state = applyGalaxyInvadersCommand(
        this.state,
        { type: 'SET_PLAYER_X', x: mapClientX(e.clientX), firing: true },
        this.config
      );
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerActive && e.pointerType !== 'mouse') return;
      const shouldFire = this.pointerActive || e.buttons > 0;
      this.state = applyGalaxyInvadersCommand(
        this.state,
        {
          type: 'SET_PLAYER_X',
          x: mapClientX(e.clientX),
          firing: shouldFire ? true : this.state.player.firing,
        },
        this.config
      );
    });

    const releasePointer = () => {
      this.pointerActive = false;
      if (!this.keys.left && !this.keys.right) {
        this.state = applyGalaxyInvadersCommand(this.state, { type: 'SET_FIRING', firing: false }, this.config);
      }
    };
    this.canvas.addEventListener('pointerup', releasePointer);
    this.canvas.addEventListener('pointercancel', releasePointer);

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        this.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        this.keys.right = true;
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (this.state.phase !== 'PLAYING') {
          this.startOrAdvance();
        } else {
          this.triggerBurst();
        }
      } else if (e.key === 'p' || e.key === 'P') {
        this.togglePause();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        this.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        this.keys.right = false;
      }
    });

    // HUD & Overlay buttons
    this.burstBtn.addEventListener('click', () => this.triggerBurst());
    this.overlayCta.addEventListener('click', () => this.startOrAdvance());
    this.overlaySecondaryBtn.addEventListener('click', () => {
      if (this.state.phase === 'BOSS_CLEAR') {
        this.state = applyGalaxyInvadersCommand(this.state, { type: 'FINISH_CAMPAIGN' }, this.config);
        this.syncHud();
        this.showOverlayForPhase();
      } else {
        this.restart();
      }
    });

    this.shareBtn.addEventListener('click', async () => {
      const shareUrl = `${getSiteUrl()}/arcade/galaxy-invaders`;
      const text = buildGalaxyInvadersShareText(this.state, shareUrl);
      try {
        if (navigator.share) {
          await navigator.share({ title: 'Galaxy Invaders — GAMEPAD.win', text, url: shareUrl });
          return;
        }
        await navigator.clipboard.writeText(text);
        this.shareBtn.textContent = '✓ Copied!';
        setTimeout(() => {
          this.shareBtn.textContent = 'Copy Share';
        }, 2000);
      } catch {
        /* user cancelled */
      }
    });

    const syncSoundIcon = () => {
      this.soundIcon.textContent = adultSound.isMuted() ? 'volume_off' : 'volume_up';
    };
    syncSoundIcon();
    window.addEventListener(AUDIO_SETTINGS_EVENT, syncSoundIcon);

    document.getElementById('btn-sound')?.addEventListener('click', () => {
      adultSound.setMuted(!adultSound.isMuted());
      syncSoundIcon();
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => this.togglePause());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.restart());
    bindFullscreenButton(document.getElementById('btn-fullscreen'), {
      targetEl: document.getElementById('gi-shell'),
      onToggle: () => adultSound.playUiTap(),
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.phase === 'PLAYING' && !this.paused) {
        this.togglePause();
      }
    });
  }

  private resizeStage(): void {
    const rect = this.stageWrap.getBoundingClientRect();
    const cssW = Math.max(260, Math.round(rect.width || window.innerWidth));
    const cssH = Math.max(200, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.dpr = dpr;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.stage = computeSafeStageViewport(
      cssW,
      cssH,
      this.config.worldWidth,
      this.config.worldHeight,
      getHudSafeInsets(false)
    );
  }

  private togglePause(): void {
    if (this.state.phase !== 'PLAYING') return;
    this.paused = !this.paused;
    this.pauseIcon.textContent = this.paused ? 'play_arrow' : 'pause';
    if (this.paused) {
      this.overlayBadge.textContent = 'PAUSED';
      this.overlayTitle.textContent = 'Sector Paused';
      this.overlayCopy.textContent = 'Take a breather — your shields and wave progress are locked in.';
      this.overlayCtaLabel.textContent = 'RESUME DEFENSE';
      this.overlaySecondaryRow.hidden = true;
      this.overlay.hidden = false;
    } else {
      this.overlay.hidden = true;
    }
  }

  private restart(): void {
    this.paused = false;
    this.pauseIcon.textContent = 'pause';
    this.particles = [];
    this.callouts = [];
    this.state = applyGalaxyInvadersCommand(this.state, { type: 'RESTART' }, this.config);
    this.overlay.hidden = true;
    this.syncHud();
  }

  private triggerBurst(): void {
    if (this.paused || this.state.phase !== 'PLAYING') return;
    const prevCooldown = this.state.player.burstCooldown;
    this.state = applyGalaxyInvadersCommand(this.state, { type: 'BURST' }, this.config);
    if (prevCooldown <= 0 && this.state.player.burstCooldown > 0) {
      this.playSfx('burst');
      haptics.step();
    }
  }

  private startOrAdvance(): void {
    if (this.paused) {
      this.togglePause();
      return;
    }

    if (this.state.phase === 'READY') {
      this.state = applyGalaxyInvadersCommand(this.state, { type: 'START' }, this.config);
      this.overlay.hidden = true;
      this.playSfx('powerup');
    } else if (this.state.phase === 'WAVE_CLEAR') {
      this.state = applyGalaxyInvadersCommand(this.state, { type: 'NEXT_WAVE' }, this.config);
      this.overlay.hidden = true;
      this.playSfx('powerup');
    } else if (this.state.phase === 'BOSS_CLEAR') {
      this.state = applyGalaxyInvadersCommand(this.state, { type: 'CONTINUE_ENDLESS' }, this.config);
      this.overlay.hidden = true;
      this.playSfx('powerup');
    } else if (this.state.phase === 'GAME_OVER' || this.state.phase === 'VICTORY') {
      this.restart();
    }
    this.syncHud();
  }

  private showOverlayForPhase(): void {
    const p = this.state.phase;
    if (p === 'PLAYING') {
      this.overlay.hidden = true;
      return;
    }

    this.overlay.hidden = false;
    if (p === 'READY') {
      this.overlayBadge.textContent = 'ARCADE · 60 FPS · SECTOR DEFENSE';
      this.overlayTitle.textContent = 'Galaxy Invaders';
      this.overlayCopy.innerHTML =
        'Slide or use <strong>←/→</strong> to steer &amp; auto-fire. Tap <strong>BURST</strong> (or Space) for a 5-bolt plasma fan. Defeat 5 waves &amp; the Sector 5 Boss to unlock Endless Mode!';
      this.overlayCtaLabel.textContent = 'LAUNCH SECTOR 1';
      this.overlaySecondaryRow.hidden = true;
    } else if (p === 'WAVE_CLEAR') {
      const nextDef = buildWaveDefinition(this.state.wave + 1, this.config, 100);
      this.overlayBadge.textContent = `WAVE ${this.state.wave} CLEARED`;
      this.overlayTitle.textContent = nextDef.title;
      this.overlayCopy.textContent = nextDef.subtitle;
      this.overlayCtaLabel.textContent = `LAUNCH WAVE ${this.state.wave + 1}`;
      this.overlaySecondaryRow.hidden = true;
    } else if (p === 'BOSS_CLEAR') {
      const score = calculateGalaxyInvadersScore(this.state);
      this.overlayBadge.textContent = 'SECTOR 5 DREADNOUGHT DESTROYED!';
      this.overlayTitle.textContent = 'Endless Mode Unlocked!';
      this.overlayCopy.textContent = `Campaign cleared with ${score.toLocaleString()} pts and ${this.state.kills} alien kills! Push into Endless Wave 6+ or claim your victory scorecard.`;
      this.overlayCtaLabel.textContent = 'ENTER ENDLESS MODE (WAVE 6)';
      this.overlaySecondaryBtn.textContent = 'Claim Victory';
      this.overlaySecondaryRow.hidden = false;
    } else if (p === 'VICTORY') {
      const score = calculateGalaxyInvadersScore(this.state);
      this.overlayBadge.textContent = 'GALAXY DEFENDED · VICTORY';
      this.overlayTitle.textContent = `${score.toLocaleString()} PTS`;
      this.overlayCopy.textContent = `Sector 5 Dreadnought defeated! ${this.state.kills} kills · Max Combo ×${Math.max(1, this.state.maxCombo)}.`;
      this.overlayCtaLabel.textContent = 'PLAY AGAIN';
      this.overlaySecondaryBtn.textContent = 'Restart';
      this.overlaySecondaryRow.hidden = false;
      void reportGameScore({
        gameId: 'galaxy-invaders',
        rawScore: score,
        won: true,
        mode: 'arcade',
        durationSeconds: Math.round(this.state.elapsedSeconds),
        mountEl: this.overlay.querySelector('.gi-card') as HTMLElement | null,
      });
    } else if (p === 'GAME_OVER') {
      const score = calculateGalaxyInvadersScore(this.state);
      this.overlayBadge.textContent = this.state.inEndless
        ? `ENDLESS RUN ENDED · WAVE ${this.state.wave}`
        : `SECTOR OVERWHELMED · WAVE ${this.state.wave}`;
      if (score > 0) {
        void reportGameScore({
          gameId: 'galaxy-invaders',
          rawScore: score,
          won: false,
          mode: 'arcade',
          durationSeconds: Math.round(this.state.elapsedSeconds),
          mountEl: this.overlay.querySelector('.gi-card') as HTMLElement | null,
        });
      }
      this.overlayTitle.textContent = `${score.toLocaleString()} PTS`;
      this.overlayCopy.textContent = `Destroyed ${this.state.kills} alien craft with a ×${Math.max(1, this.state.maxCombo)} max combo. Ready for another sortie?`;
      this.overlayCtaLabel.textContent = 'RETRY MISSION';
      this.overlaySecondaryBtn.textContent = 'Restart';
      this.overlaySecondaryRow.hidden = false;
    }
  }

  private syncHud(): void {
    this.hudWave.textContent = this.state.inEndless
      ? `∞ ${this.state.wave}`
      : `${this.state.wave}/${this.config.campaignWaves}`;
    this.hudScore.textContent = calculateGalaxyInvadersScore(this.state).toLocaleString();
    this.hudLives.textContent = String(this.state.lives);
    this.hudWeapon.textContent =
      this.state.player.weapon === 'laser'
        ? 'LASER'
        : `${this.state.player.weapon.toUpperCase()} ${Math.ceil(this.state.player.weaponTimer)}s`;
    this.hudCombo.textContent = `×${Math.max(1, this.state.combo)}`;

    const cd = this.state.player.burstCooldown;
    if (cd > 0.05) {
      this.burstBtn.disabled = true;
      this.burstLabel.textContent = `${cd.toFixed(1)}s`;
    } else {
      this.burstBtn.disabled = this.state.phase !== 'PLAYING';
      this.burstLabel.textContent = 'BURST';
    }
  }

  private playSfx(kind: 'shoot' | 'burst' | 'kill' | 'hit' | 'powerup' | 'boss' | 'win' | 'gameover'): void {
    if (adultSound.isMuted()) return;
    try {
      if (kind === 'shoot') adultSound.playUiTap();
      else if (kind === 'burst') adultSound.playStep(4);
      else if (kind === 'kill') adultSound.playStep(Math.min(7, Math.max(0, this.state.combo % 8)));
      else if (kind === 'powerup') adultSound.playMatch();
      else if (kind === 'hit') adultSound.playMismatch();
      else if (kind === 'boss' || kind === 'win') adultSound.playVictory();
      else if (kind === 'gameover') adultSound.playMismatch();
    } catch {
      /* ignore audio unlock errors */
    }
  }

  private spawnExplosion(x: number, y: number, color: string, count = 12): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 65 + Math.random() * 175;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 2.2 + Math.random() * 2.8,
      });
    }
  }

  private handleEvents(): void {
    for (const ev of this.state.lastEvents) {
      if (ev.type === 'shoot') {
        this.playSfx('shoot');
      } else if (ev.type === 'invader_kill' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#38F2FF', 10);
        if (ev.points) {
          this.callouts.push({ x: ev.x, y: ev.y - 10, text: `+${ev.points}`, color: '#FDE047', life: 0.75 });
        }
        this.playSfx('kill');
      } else if (ev.type === 'invader_hit' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#FBBF24', 5);
      } else if (ev.type === 'boss_hit' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#F472B6', 6);
        this.shakeTimer = 0.08;
      } else if (ev.type === 'boss_kill' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#FDE047', 34);
        this.spawnExplosion(ev.x, ev.y, '#C084FC', 28);
        this.callouts.push({ x: ev.x, y: ev.y, text: ev.label || 'BOSS DOWN!', color: '#FDE047', life: 1.4 });
        this.shakeTimer = 0.35;
        this.playSfx('boss');
        haptics.victory();
      } else if (ev.type === 'ufo_kill' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#F472B6', 18);
        this.callouts.push({ x: ev.x, y: ev.y, text: ev.label || '+300 UFO', color: '#F472B6', life: 1.1 });
        this.playSfx('powerup');
      } else if (ev.type === 'powerup' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#34D399', 12);
        this.callouts.push({ x: ev.x, y: ev.y - 14, text: ev.label || 'UPGRADE!', color: '#34D399', life: 1.0 });
        this.playSfx('powerup');
        haptics.step();
      } else if (ev.type === 'player_hit' && ev.x !== undefined && ev.y !== undefined) {
        this.spawnExplosion(ev.x, ev.y, '#FB7185', 22);
        this.shakeTimer = 0.25;
        this.playSfx('hit');
        haptics.error();
      } else if (ev.type === 'wave_clear' || ev.type === 'boss_clear') {
        this.playSfx('win');
        this.showOverlayForPhase();
      } else if (ev.type === 'game_over') {
        this.playSfx('gameover');
        this.showOverlayForPhase();
      }
    }
  }

  private loop = (ts: number): void => {
    const dt = this.lastTs ? Math.min(0.033, (ts - this.lastTs) / 1000) : 0.016;
    this.lastTs = ts;
    this.animTime += dt;

    // Drift background stars always for living space feel
    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > this.config.worldHeight) {
        s.y = -2;
        s.x = Math.random() * this.config.worldWidth;
      }
    }

    if (!this.paused && this.state.phase === 'PLAYING') {
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (dir !== 0) {
        this.state = applyGalaxyInvadersCommand(
          this.state,
          { type: 'MOVE_PLAYER', dir: dir as -1 | 0 | 1, dt, firing: true },
          this.config
        );
      } else if (!this.pointerActive && this.state.player.firing) {
        this.state = applyGalaxyInvadersCommand(this.state, { type: 'SET_FIRING', firing: false }, this.config);
      }

      this.state = applyGalaxyInvadersCommand(this.state, { type: 'TICK', dt }, this.config);
      this.handleEvents();
      this.syncHud();
    }

    // Update particles & callouts
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
    this.callouts = this.callouts.filter((c) => {
      c.y -= 36 * dt;
      c.life -= dt;
      return c.life > 0;
    });

    this.render();
    requestAnimationFrame(this.loop);
  };

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const dpr = this.dpr;
    const s = this.stage.scale * dpr;
    const ox = this.stage.offsetX * dpr;
    const oy = this.stage.offsetY * dpr;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (studioWorldOverride) {
      const elapsed = performance.now() * 0.001;
      renderStudioWorldSpec2D(ctx, cw, ch, studioWorldOverride, elapsed, elapsed * 10, 0);
    } else {
      // Deep cosmos backdrop (full-bleed)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, ch);
      bgGrad.addColorStop(0, '#050817');
      bgGrad.addColorStop(0.55, '#090F29');
      bgGrad.addColorStop(1, '#0D1333');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Subtle luminous playfield frame inside HUD-safe rect
    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 30, 0.28)';
    ctx.strokeStyle = 'rgba(43, 228, 255, 0.16)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.roundRect(ox, oy, this.stage.drawW * dpr, this.stage.drawH * dpr, 14 * dpr);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Uniform scale into logical 960x600 coordinate space + subtle hit shake
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 9 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 9 : 0;
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.translate(shakeX, shakeY);

    // Parallax stars
    for (const s of this.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Energy shield bunkers
    for (const sh of this.state.shields) {
      if (sh.hp <= 0) continue;
      const alpha = sh.hp / sh.maxHp;
      ctx.fillStyle = `rgba(16, 185, 129, ${0.25 + alpha * 0.65})`;
      ctx.strokeStyle = `rgba(110, 231, 183, ${0.4 + alpha * 0.55})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(sh.x, sh.y, sh.width, sh.height, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Mystery UFO
    if (this.state.ufo && this.state.ufo.alive) {
      const u = this.state.ufo;
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.fillStyle = '#F472B6';
      ctx.shadowColor = '#F472B6';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(0, 2, u.width / 2, u.height / 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.ellipse(0, -5, u.width / 4, u.height / 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sector 5 Dreadnought Boss
    if (this.state.boss && this.state.boss.alive) {
      const b = this.state.boss;
      ctx.save();
      ctx.translate(b.x, b.y);
      const pulse = 0.8 + Math.sin(this.animTime * 8) * 0.2;
      ctx.shadowColor = b.phase === 2 ? '#FF4D6D' : '#A855F7';
      ctx.shadowBlur = 24;

      // Armored hull
      const hullGrad = ctx.createLinearGradient(0, -b.height / 2, 0, b.height / 2);
      hullGrad.addColorStop(0, b.phase === 2 ? '#FB7185' : '#C084FC');
      hullGrad.addColorStop(1, '#31105E');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(0, -b.height / 2);
      ctx.lineTo(b.width / 2, -6);
      ctx.lineTo(b.width * 0.36, b.height / 2);
      ctx.lineTo(-b.width * 0.36, b.height / 2);
      ctx.lineTo(-b.width / 2, -6);
      ctx.closePath();
      ctx.fill();

      // Glowing power core
      ctx.fillStyle = `rgba(255, 194, 28, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, 2, 16, 0, Math.PI * 2);
      ctx.fill();

      // Boss health bar above ship
      ctx.shadowBlur = 0;
      const barW = 190;
      const ratio = Math.max(0, b.hp / b.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(-barW / 2, -b.height / 2 - 20, barW, 8);
      ctx.fillStyle = b.phase === 2 ? '#FF4D6D' : '#38BDF8';
      ctx.fillRect(-barW / 2, -b.height / 2 - 20, barW * ratio, 8);
      ctx.restore();
    }

    // Alien Invaders
    const wingBeat = Math.sin(this.animTime * 7) * 3.5;
    for (const inv of this.state.invaders) {
      if (!inv.alive) continue;
      const pal = INVADER_COLORS[inv.kind];
      ctx.save();
      ctx.translate(inv.x, inv.y);
      if (inv.diving) {
        ctx.shadowColor = '#FB7185';
        ctx.shadowBlur = 16;
      }

      const hw = inv.width / 2;
      const hh = inv.height / 2;
      ctx.fillStyle = pal.dark;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh + 3, inv.width, inv.height, 8);
      ctx.fill();

      ctx.fillStyle = pal.top;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, inv.width, inv.height - 2, 8);
      ctx.fill();

      // Animated side pods
      ctx.fillStyle = pal.top;
      ctx.fillRect(-hw - 5, -4 + wingBeat, 5, 10);
      ctx.fillRect(hw, -4 - wingBeat, 5, 10);

      // Glowing eyes
      ctx.fillStyle = pal.eye;
      ctx.fillRect(-9, -3, 6, 5);
      ctx.fillRect(3, -3, 6, 5);

      // Multi-HP bar for armored invaders
      if (inv.maxHp > 1 && inv.hp < inv.maxHp) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-hw + 4, -hh - 6, inv.width - 8, 3);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-hw + 4, -hh - 6, (inv.width - 8) * (inv.hp / inv.maxHp), 3);
      }
      ctx.restore();
    }

    // Power-up Orbs
    for (const drop of this.state.powerUps) {
      const meta = POWERUP_META[drop.kind];
      ctx.save();
      ctx.translate(drop.x, drop.y);
      ctx.shadowColor = meta.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(0, 0, drop.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#070B1E';
      ctx.font = '800 10px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.short, 0, 0.5);
      ctx.restore();
    }

    // Projectiles
    for (const p of this.state.projectiles) {
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(p.x - p.radius * 0.65, p.y - p.radius * 2, p.radius * 1.3, p.radius * 4, p.radius);
      ctx.fill();
      ctx.restore();
    }

    // Player Starfighter
    const pl = this.state.player;
    const blinkHide = pl.invulnerableTimer > 0 && Math.floor(this.animTime * 16) % 2 === 0;
    if (!blinkHide) {
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.shadowColor = pl.weapon === 'overdrive' ? '#F472B6' : '#08BCEB';
      ctx.shadowBlur = 18;

      // Engine thruster glow
      ctx.fillStyle = '#FFC21C';
      ctx.beginPath();
      ctx.moveTo(-8, 12);
      ctx.lineTo(8, 12);
      ctx.lineTo(0, 22 + Math.sin(this.animTime * 28) * 4);
      ctx.closePath();
      ctx.fill();

      // Main swept delta hull
      const shipGrad = ctx.createLinearGradient(0, -18, 0, 14);
      shipGrad.addColorStop(0, '#FFFFFF');
      shipGrad.addColorStop(0.45, '#38BDF8');
      shipGrad.addColorStop(1, '#1D4ED8');
      ctx.fillStyle = shipGrad;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(pl.width / 2, 13);
      ctx.lineTo(10, 9);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 9);
      ctx.lineTo(-pl.width / 2, 13);
      ctx.closePath();
      ctx.fill();

      // Cockpit canopy
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(0, -2, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = studioFxOverride?.primary ?? pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Callouts
    ctx.font = '800 14px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    for (const c of this.callouts) {
      ctx.globalAlpha = Math.min(1, c.life * 1.4);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}

new GalaxyInvadersController();
