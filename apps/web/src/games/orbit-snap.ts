import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
  createEarSafeMasterBus,
  getMasterVolume,
  type EarSafeMasterBus,
} from '@crickiq/game-engine';
import { orbitStudioAudio } from './orbit-audio';
import { getGameIconSvg } from '../assets/game-icons';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'orbit-snap',
      backHref: '/arcade',
      primaryMetric: { label: 'Score', selector: '#scoreVal' },
      secondaryMetric: { label: 'Best', selector: '#bestVal' },
      menuSelectors: [
        '.mode-btn[data-mode="endless"]',
        '.mode-btn[data-mode="daily"]',
        '.mode-btn[data-mode="duel"]',
        '#restartBtn',
        '#fullscreenBtn',
        '#copyDuelBtn',
        '#joinDuelBtn',
      ],
      settingsSelectors: ['#trackBtn', '#muteBtn'],
      statusSelector: '#modeBadge',
      stageSelector: '#canvasWrapper',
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

type GameModeId = 'endless' | 'daily' | 'duel';
type PlanetArchetype = 'anchor' | 'relay' | 'nova';
type PlayState = 'ready' | 'orbiting' | 'flying' | 'burning' | 'gameover';

interface StageConfig {
  stageIndex: number;
  dyBase: number;
  dxRange: number;
  speedScale: number;
  captureScale: number;
  relayBias: number;
  novaBias: number;
}

interface OrbitPlanet {
  index: number;
  x: number;
  y: number;
  coreRadius: number;
  orbitRadius: number;
  captureRadius: number;
  type: PlanetArchetype;
  omega: number;
  captureCount: number;
  collapseMax: number;
  collapseTimer: number;
  collapsed: boolean;
  lastWarnTick: number;
  ringPulse: number;
}

interface ParallaxStar {
  x: number;
  y: number;
  size: number;
  parallax: number;
  color: string;
  phase: number;
  twinkleSpeed: number;
}

interface NebulaCloud {
  x: number;
  y: number;
  radius: number;
  parallax: number;
  huePrimary: string;
  hueSecondary: string;
  alpha: number;
  driftSpeed: number;
  phase: number;
}

interface FlameParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface TargetLockInfo {
  planet: OrbitPlanet;
  hitX: number;
  hitY: number;
  dist: number;
}

const TOTAL_STAGES = 500;
const TANGENTIAL_LAUNCH_SPEED = 590;
const MAX_FLIGHT_FUEL = 2.35;
const BURNOUT_DURATION = 0.55;
const BEST_STORAGE_KEY = 'gp_orbit_snap_best_v2';

function createMulberry32(seedInput: number): () => number {
  let a = seedInput >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeedString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getDailyUtcSeedString(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `ORBIT-DAILY-${y}-${m}-${d}`;
}

function generateDuelCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'DUEL-';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)] ?? '7';
  }
  return code;
}

function buildStageCatalog(): StageConfig[] {
  const catalog: StageConfig[] = [];
  for (let i = 0; i < TOTAL_STAGES; i += 1) {
    const progress = i / (TOTAL_STAGES - 1);
    const tierWave = Math.sin(i * 0.45) * 0.08;
    catalog.push({
      stageIndex: i + 1,
      dyBase: 190 + Math.min(90, progress * 100) + Math.cos(i * 0.7) * 16,
      dxRange: 85 + Math.min(70, progress * 75),
      speedScale: 1.0 + progress * 0.58 + tierWave,
      captureScale: Math.max(0.84, 1.08 - progress * 0.24),
      relayBias: Math.max(0.12, 0.22 - progress * 0.08),
      novaBias: i < 2 ? 0 : Math.min(0.42, 0.08 + progress * 0.34),
    });
  }
  return catalog;
}

const STAGE_DATA_SOURCE = buildStageCatalog();

class OrbitSfx {
  private ctx: AudioContext | null = null;
  private masterBus: EarSafeMasterBus | null = null;
  private lastTickAt = 0;

  private isAudioMuted = (): boolean => adultSound.isMuted() || getMasterVolume() <= 0.001;

  private ensureContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
        this.masterBus = createEarSafeMasterBus(
          this.ctx,
          this.isAudioMuted() ? 0 : getMasterVolume()
        );
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.ctx && this.masterBus) {
      this.syncMasterBus();
      orbitStudioAudio.bindContext(this.ctx, this.masterBus.input, this.isAudioMuted);
    }
    return this.ctx;
  }

  public syncMasterBus(): void {
    if (!this.masterBus) return;
    this.masterBus.setGain(this.isAudioMuted() ? 0 : getMasterVolume());
    orbitStudioAudio.syncMuteState(this.isAudioMuted());
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playLaunch(locked: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isAudioMuted()) return;
    orbitStudioAudio.playLaunch(locked);
  }

  public playCapture(type: PlanetArchetype, streakCount: number, skipped = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isAudioMuted()) return;
    orbitStudioAudio.playSnap(type === 'relay' || skipped > 0, Math.max(1, streakCount));
  }

  public playNovaWarnTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isAudioMuted()) return;
    const now = ctx.currentTime;
    if (now - this.lastTickAt < 0.18) return;
    this.lastTickAt = now;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.05);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterBus?.input ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playFail(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isAudioMuted()) return;
    orbitStudioAudio.playCrash();
  }
}

function getEl<T extends Element>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as unknown as T;
}

const canvas = getEl<HTMLCanvasElement>('orbitCanvas');
const ctx = canvas.getContext('2d')!;
const canvasWrapper = getEl<HTMLDivElement>('canvasWrapper');
const scoreVal = getEl<HTMLDivElement>('scoreVal');
const bestVal = getEl<HTMLDivElement>('bestVal');
const streakVal = getEl<HTMLDivElement>('streakVal');
const sectorVal = getEl<HTMLSpanElement>('sectorVal');
const fuelBarFill = getEl<HTMLDivElement>('fuelBarFill');
const targetLockDot = getEl<HTMLSpanElement>('targetLockDot');
const targetLockLabel = getEl<HTMLSpanElement>('targetLockLabel');
const modeBadge = getEl<HTMLSpanElement>('modeBadge');
const sectorSubtitle = getEl<HTMLParagraphElement>('sectorSubtitle');
const duelBanner = getEl<HTMLDivElement>('duelBanner');
const duelCodeText = getEl<HTMLSpanElement>('duelCodeText');
const ghostStatusText = getEl<HTMLSpanElement>('ghostStatusText');
const startOverlay = getEl<HTMLDivElement>('startOverlay');
const gameOverOverlay = getEl<HTMLDivElement>('gameOverOverlay');
const endBadge = getEl<HTMLSpanElement>('endBadge');
const endTitle = getEl<HTMLHeadingElement>('endTitle');
const endReason = getEl<HTMLParagraphElement>('endReason');
const endScoreVal = getEl<HTMLDivElement>('endScoreVal');
const endSectorsVal = getEl<HTMLDivElement>('endSectorsVal');
const endChainVal = getEl<HTMLDivElement>('endChainVal');
const scoreSyncMount = getEl<HTMLDivElement>('scoreSyncMount');
const calloutToast = getEl<HTMLDivElement>('calloutToast');
const trackLabel = getEl<HTMLSpanElement>('trackLabel');
const muteIconOn = getEl<SVGElement>('muteIconOn');
const muteIconOff = getEl<SVGElement>('muteIconOff');

const iconSvg = getGameIconSvg('orbit-snap');
getEl<HTMLDivElement>('gameIconMount').innerHTML = iconSvg;
getEl<HTMLDivElement>('heroIconMount').innerHTML = iconSvg;

bindFullscreenButton(document.getElementById('fullscreenBtn'), {
  targetEl: document.documentElement,
});

const sfx = new OrbitSfx();

let currentMode: GameModeId = 'endless';
let duelRoomCode = generateDuelCode();
let playState: PlayState = 'ready';
let viewWidth = 960;
let viewHeight = 640;
let dpr = 1;

let runSeedString = '';
let rng: () => number = createMulberry32(1);
let planets: OrbitPlanet[] = [];
let hostPlanetIndex = 0;

let orbitTheta = -Math.PI * 0.25;
let podX = 0;
let podY = 0;
let podVx = 0;
let podVy = 0;
let flightFuel = MAX_FLIGHT_FUEL;
let burnoutTimer = 0;
let podScale = 1;

let camX = 0;
let camY = 0;
let targetCamX = 0;
let targetCamY = 0;
let screenShake = 0;

let score = 0;
let bestScore = Number(localStorage.getItem(BEST_STORAGE_KEY) || '0') || 0;
let streak = 0;
let maxStreak = 0;
let sectorsCleared = 0;
let runStartMs = Date.now();
let runElapsedSeconds = 0;
let activeTrackMode: 'original' | 'cosmic' = 'original';
let trackCycleIndex = 0;

let calloutTimeout: number | null = null;
let lastFrameTime = performance.now();

const stars: ParallaxStar[] = [];
const nebulae: NebulaCloud[] = [];
const particles: FlameParticle[] = [];

// Init background nebulae (0.08 - 0.18 parallax) and twinkling starfield
function initBackdropLayers(): void {
  stars.length = 0;
  nebulae.length = 0;

  const starColors = ['#F8FAFC', '#38E8FF', '#B24BF3', '#FBBF24'];
  const layerRng = createMulberry32(0x5a7e91c3);

  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: layerRng() * 2400 - 400,
      y: layerRng() * 1400 - 400,
      size: 0.9 + layerRng() * 2.1,
      parallax: 0.15 + layerRng() * 0.27,
      color: starColors[Math.floor(layerRng() * starColors.length)] ?? '#F8FAFC',
      phase: layerRng() * Math.PI * 2,
      twinkleSpeed: 1.5 + layerRng() * 2.5,
    });
  }

  const nebulaPalettes: Array<[string, string]> = [
    ['rgba(43, 228, 255, 0.24)', 'rgba(29, 110, 255, 0.04)'],
    ['rgba(178, 75, 243, 0.22)', 'rgba(43, 228, 255, 0.03)'],
    ['rgba(29, 110, 255, 0.22)', 'rgba(178, 75, 243, 0.03)'],
    ['rgba(255, 184, 28, 0.14)', 'rgba(178, 75, 243, 0.02)'],
  ];

  for (let i = 0; i < 9; i += 1) {
    const palette = nebulaPalettes[i % nebulaPalettes.length] ?? nebulaPalettes[0]!;
    nebulae.push({
      x: (layerRng() - 0.5) * 620,
      y: i * 320 - 300,
      radius: 260 + layerRng() * 220,
      parallax: 0.08 + (i % 5) * 0.025, // spans 0.08 - 0.18
      huePrimary: palette[0],
      hueSecondary: palette[1],
      alpha: 0.72 + layerRng() * 0.25,
      driftSpeed: 0.2 + layerRng() * 0.25,
      phase: layerRng() * Math.PI * 2,
    });
  }
}

function showCallout(text: string, colorClass = 'text-amber-300'): void {
  calloutToast.textContent = text;
  calloutToast.className = `pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full glass-panel text-xs font-extrabold tracking-wide transition-opacity duration-200 opacity-100 ${colorClass}`;
  if (calloutTimeout !== null) {
    window.clearTimeout(calloutTimeout);
  }
  calloutTimeout = window.setTimeout(() => {
    calloutToast.classList.remove('opacity-100');
    calloutToast.classList.add('opacity-0');
  }, 1150);
}

function syncAudioUi(): void {
  const muted = adultSound.isMuted();
  sfx.syncMasterBus();
  muteIconOn.classList.toggle('hidden', muted);
  muteIconOff.classList.toggle('hidden', !muted);
  if (activeTrackMode === 'original') {
    trackLabel.textContent = 'Orbit Synthwave';
    return;
  }
  const activeId = cosmicPlaylist.getCurrentTrackId();
  const track = COSMIC_TRACK_PLAYLIST.find((t) => t.id === activeId) ?? COSMIC_TRACK_PLAYLIST[0];
  if (track) {
    trackLabel.textContent = track.name;
  }
}

function updateAudioIntensity(): void {
  const tier = streak >= 8 ? 3 : streak >= 4 ? 2 : streak >= 1 ? 1 : 0;
  cosmicPlaylist.setIntensityTier(tier);
  orbitStudioAudio.setIntensity(Math.max(1, streak));
}

function getStageConfig(stageIdx: number): StageConfig {
  const clamped = Math.min(TOTAL_STAGES - 1, Math.max(0, stageIdx));
  return STAGE_DATA_SOURCE[clamped] ?? STAGE_DATA_SOURCE[0]!;
}

function spawnPlanetAt(index: number, prevPlanet: OrbitPlanet | null): OrbitPlanet {
  const cfg = getStageConfig(index);
  let type: PlanetArchetype = 'anchor';
  if (index > 0) {
    const roll = rng();
    if (roll < cfg.novaBias) {
      type = 'nova';
    } else if (roll < cfg.novaBias + cfg.relayBias) {
      type = 'relay';
    }
  }

  // Wide planet radii (16-38px) + proportional capture bands + inverse orbital spin speed
  const coreRadius =
    type === 'relay'
      ? 16 + rng() * 6
      : type === 'nova'
        ? 22 + rng() * 10
        : 16 + rng() * 22;

  const orbitRadius = coreRadius + 15 + rng() * 6;
  const captureRadius = (coreRadius + 30 + rng() * 18) * cfg.captureScale;
  const radiusNorm = 24 / coreRadius;
  const dir = index % 2 === 0 ? 1 : -1;
  const spinDir = index === 0 ? 1 : rng() < 0.72 ? dir : -dir;
  const baseOmega = (1.75 + rng() * 0.65) * radiusNorm * cfg.speedScale;

  let x = 0;
  let y = 0;
  if (prevPlanet) {
    const safeHalf = Math.max(36, Math.min(165, viewWidth * 0.5 - captureRadius - 24));
    const preferredDir =
      prevPlanet.x > 16 ? -1 : prevPlanet.x < -16 ? 1 : index % 2 === 0 ? 1 : -1;
    const lateralStep = (0.35 + rng() * 0.65) * cfg.dxRange * preferredDir;
    const rawX = prevPlanet.x + lateralStep;
    x = Math.max(-safeHalf, Math.min(safeHalf, rawX));
    const minStepY = prevPlanet.captureRadius + captureRadius + 36;
    const stepY = Math.max(minStepY, cfg.dyBase + (rng() - 0.35) * 34);
    y = prevPlanet.y - stepY;
  }

  const collapseMax = Math.max(3.5, 5.0 - Math.min(1.5, index * 0.008));

  return {
    index,
    x,
    y,
    coreRadius,
    orbitRadius,
    captureRadius,
    type,
    omega: baseOmega * spinDir,
    captureCount: index === 0 ? 1 : 0,
    collapseMax,
    collapseTimer: collapseMax,
    collapsed: false,
    lastWarnTick: -1,
    ringPulse: rng() * Math.PI * 2,
  };
}

function ensureLookaheadPlanets(): void {
  while (planets.length < hostPlanetIndex + 9 && planets.length < TOTAL_STAGES) {
    const prev = planets[planets.length - 1] ?? null;
    planets.push(spawnPlanetAt(planets.length, prev));
  }
}

function buildSeedForMode(): string {
  if (currentMode === 'daily') {
    return getDailyUtcSeedString();
  }
  if (currentMode === 'duel') {
    return `ORBIT-DUEL-${duelRoomCode}`;
  }
  // Anti-memorization fresh salt per Endless run
  const salt = `${Date.now()}-${Math.floor(Math.random() * 9999999)}`;
  return `ORBIT-ENDLESS-${salt}`;
}

function setupNewRun(autoPlay: boolean): void {
  runSeedString = buildSeedForMode();
  rng = createMulberry32(hashSeedString(runSeedString));
  planets = [];
  hostPlanetIndex = 0;
  orbitTheta = -Math.PI * 0.35;
  flightFuel = MAX_FLIGHT_FUEL;
  burnoutTimer = 0;
  podScale = 1;
  score = 0;
  streak = 0;
  maxStreak = 0;
  sectorsCleared = 0;
  particles.length = 0;
  runElapsedSeconds = 0;
  runStartMs = Date.now();
  scoreSyncMount.innerHTML = '';

  const first = spawnPlanetAt(0, null);
  planets.push(first);
  ensureLookaheadPlanets();

  orbitTheta = 0.25;
  podX = first.x + Math.cos(orbitTheta) * first.orbitRadius;
  podY = first.y + Math.sin(orbitTheta) * first.orbitRadius;
  podVx = 0;
  podVy = 0;

  targetCamX = 0;
  targetCamY = first.y - Math.min(90, viewHeight * 0.13);
  camX = targetCamX;
  camY = targetCamY;

  playState = autoPlay ? 'orbiting' : 'ready';
  startOverlay.classList.toggle('hidden', autoPlay);
  gameOverOverlay.classList.add('hidden');
  updateHudNumbers();
  updateAudioIntensity();

  if (autoPlay) {
    const modeMap: Record<GameModeId, 'daily' | 'arcade'> = {
      daily: 'daily',
      endless: 'arcade',
      duel: 'arcade',
    };
    void startTrackedGameRun('orbit-snap', modeMap[currentMode]);
    if (!adultSound.isMuted()) {
      if (activeTrackMode === 'original') {
        cosmicPlaylist.stop();
        orbitStudioAudio.startMusic(1);
      } else {
        orbitStudioAudio.stopMusic();
        cosmicPlaylist.start();
      }
    }
  } else {
    orbitStudioAudio.stopMusic();
    cosmicPlaylist.stop();
  }
}

function updateHudNumbers(): void {
  scoreVal.textContent = String(score);
  bestVal.textContent = String(bestScore);
  streakVal.textContent = `${streak}x`;
  sectorVal.textContent = `${Math.min(TOTAL_STAGES, sectorsCleared + 1)}/${TOTAL_STAGES}`;
  const pct = Math.max(0, Math.min(100, (flightFuel / MAX_FLIGHT_FUEL) * 100));
  fuelBarFill.style.width = `${pct.toFixed(1)}%`;
}

function computeAimTargetLock(): TargetLockInfo | null {
  const host = planets[hostPlanetIndex];
  if (!host) return null;

  const tangentSign = host.omega >= 0 ? 1 : -1;
  const tanAngle = orbitTheta + (Math.PI * 0.5) * tangentSign;
  const dirX = Math.cos(tanAngle);
  const dirY = Math.sin(tanAngle);
  const originX = host.x + Math.cos(orbitTheta) * host.orbitRadius;
  const originY = host.y + Math.sin(orbitTheta) * host.orbitRadius;
  const maxRay = 760;

  let bestLock: TargetLockInfo | null = null;
  for (let i = hostPlanetIndex + 1; i < planets.length; i += 1) {
    const p = planets[i];
    if (!p || p.collapsed) continue;
    const toX = p.x - originX;
    const toY = p.y - originY;
    const proj = toX * dirX + toY * dirY;
    if (proj <= 0 || proj > maxRay) continue;
    const perpSq = toX * toX + toY * toY - proj * proj;
    const hitRadius = p.captureRadius * 0.96;
    if (perpSq <= hitRadius * hitRadius) {
      if (!bestLock || proj < bestLock.dist) {
        bestLock = {
          planet: p,
          hitX: originX + dirX * proj,
          hitY: originY + dirY * proj,
          dist: proj,
        };
      }
    }
  }
  return bestLock;
}

function emitParticles(x: number, y: number, count: number, palette: string[], speed = 130): void {
  for (let i = 0; i < count; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const mag = (0.3 + Math.random() * 0.85) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * mag,
      vy: Math.sin(ang) * mag,
      life: 0.35 + Math.random() * 0.45,
      maxLife: 0.8,
      size: 2 + Math.random() * 3.5,
      color: palette[Math.floor(Math.random() * palette.length)] ?? '#FFB81C',
    });
  }
}

function triggerGameOver(reasonType: 'nova' | 'void'): void {
  if (playState === 'gameover') return;
  playState = 'gameover';
  screenShake = reasonType === 'nova' ? 14 : 7;
  sfx.playFail();
  orbitStudioAudio.stopMusic();
  cosmicPlaylist.stop();
  cosmicPlaylist.setIntensityTier(0);

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_STORAGE_KEY, String(bestScore));
  }
  updateHudNumbers();

  endBadge.textContent = reasonType === 'nova' ? 'Nova Detonation' : 'Signal Lost';
  endTitle.textContent = reasonType === 'nova' ? 'Supernova Collapse' : 'Thruster Depleted';
  endReason.textContent =
    reasonType === 'nova'
      ? 'You lingered past the unstable nova countdown fuse.'
      : 'Your flame diminished into zilch in open void.';
  endScoreVal.textContent = String(score);
  endSectorsVal.textContent = String(sectorsCleared);
  endChainVal.textContent = `${maxStreak}x`;

  gameOverOverlay.classList.remove('hidden');

  const durationSeconds = Math.max(1, Math.round((Date.now() - runStartMs) / 1000));
  const modeArg: 'daily' | 'arcade' = currentMode === 'daily' ? 'daily' : 'arcade';
  void reportGameScore({
    gameId: 'orbit-snap',
    rawScore: score,
    won: sectorsCleared >= 3,
    mode: modeArg,
    durationSeconds,
    idempotencyKey: `orbit-snap-${runSeedString}-${Date.now()}`,
    mountEl: scoreSyncMount,
  });
}

function launchPod(): void {
  if (playState === 'ready') {
    setupNewRun(true);
    return;
  }
  if (playState !== 'orbiting') return;
  const host = planets[hostPlanetIndex];
  if (!host) return;

  sfx.unlock();
  const lock = computeAimTargetLock();
  const tangentSign = host.omega >= 0 ? 1 : -1;
  const tanAngle = orbitTheta + (Math.PI * 0.5) * tangentSign;

  podX = host.x + Math.cos(orbitTheta) * host.orbitRadius;
  podY = host.y + Math.sin(orbitTheta) * host.orbitRadius;
  podVx = Math.cos(tanAngle) * TANGENTIAL_LAUNCH_SPEED;
  podVy = Math.sin(tanAngle) * TANGENTIAL_LAUNCH_SPEED;
  flightFuel = MAX_FLIGHT_FUEL;
  podScale = 1;
  playState = 'flying';

  emitParticles(podX, podY, 14, ['#FFFBEB', '#FFB81C', '#2BE4FF'], 160);
  sfx.playLaunch(Boolean(lock));
  if (lock) {
    showCallout('TARGET LOCK!', 'text-emerald-300');
  }
}

function stepSimulation(dt: number): void {
  // Drift nebula phase gently
  for (const cloud of nebulae) {
    cloud.phase += dt * cloud.driftSpeed;
  }

  // Update flame exhaust particles
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const pt = particles[i];
    if (!pt) continue;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) {
      particles.splice(i, 1);
    }
  }

  if (screenShake > 0) {
    screenShake = Math.max(0, screenShake - dt * 28);
  }

  if (playState === 'ready' || playState === 'gameover') {
    const first = planets[0];
    if (first) {
      orbitTheta += first.omega * dt * 0.65;
      podX = first.x + Math.cos(orbitTheta) * first.orbitRadius;
      podY = first.y + Math.sin(orbitTheta) * first.orbitRadius;
    }
    return;
  }

  runElapsedSeconds += dt;

  // Update pulse on nearby planets
  for (let i = Math.max(0, hostPlanetIndex - 1); i < planets.length; i += 1) {
    const p = planets[i];
    if (p) p.ringPulse += dt * 2.6;
  }

  if (playState === 'orbiting') {
    const host = planets[hostPlanetIndex];
    if (!host) return;
    orbitTheta += host.omega * dt;
    podX = host.x + Math.cos(orbitTheta) * host.orbitRadius;
    podY = host.y + Math.sin(orbitTheta) * host.orbitRadius;
    flightFuel = Math.min(MAX_FLIGHT_FUEL, flightFuel + dt * 2.4);

    // Emit faint trailing embers in orbit
    if (Math.random() < 0.45) {
      emitParticles(podX, podY, 1, ['#FFFBEB', '#FFB81C'], 42);
    }

    // Unstable Nova Fuse countdown + final 1.2s audio warning ticks
    if (host.type === 'nova' && !host.collapsed) {
      host.collapseTimer -= dt;
      if (host.collapseTimer <= 1.2 && host.collapseTimer > 0) {
        const tickBucket = Math.ceil((host.collapseMax - host.collapseTimer) * 4);
        if (tickBucket !== host.lastWarnTick) {
          host.lastWarnTick = tickBucket;
          sfx.playNovaWarnTick();
        }
      }
      if (host.collapseTimer <= 0) {
        host.collapsed = true;
        emitParticles(host.x, host.y, 34, ['#FB7185', '#F43F5E', '#FFB81C'], 240);
        triggerGameOver('nova');
        return;
      }
    }

    const lock = computeAimTargetLock();
    targetLockDot.className = lock
      ? 'w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]'
      : 'w-2 h-2 rounded-full bg-slate-600';
    targetLockLabel.textContent = lock ? 'Target Lock' : 'Aligning';
    targetLockLabel.className = lock ? 'text-emerald-300' : 'text-slate-400';

    targetCamX = 0;
    targetCamY = host.y - Math.min(90, viewHeight * 0.13);
  } else if (playState === 'flying') {
    podX += podVx * dt;
    podY += podVy * dt;
    flightFuel -= dt;

    if (Math.random() < 0.85) {
      emitParticles(podX, podY, 2, ['#FFFBEB', '#FFB81C', '#FF5E1A'], 75);
    }

    targetCamX = 0;
    targetCamY = podY - Math.min(110, viewHeight * 0.16);

    // Check capture on forward planets
    for (let i = hostPlanetIndex + 1; i < planets.length; i += 1) {
      const candidate = planets[i];
      if (!candidate || candidate.collapsed) continue;
      const dx = podX - candidate.x;
      const dy = podY - candidate.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= candidate.captureRadius) {
        const skipped = i - hostPlanetIndex - 1;
        hostPlanetIndex = i;
        candidate.captureCount += 1;
        orbitTheta = Math.atan2(dy, dx);
        playState = 'orbiting';
        flightFuel = MAX_FLIGHT_FUEL;
        podScale = 1;

        streak += 1 + skipped;
        maxStreak = Math.max(maxStreak, streak);
        sectorsCleared = Math.max(sectorsCleared, candidate.index);

        const basePts = 10 + skipped * 15 + (candidate.type === 'relay' ? 25 : 0);
        const comboBonus = Math.min(30, streak * 2);
        score += basePts + comboBonus;
        if (score > bestScore) {
          bestScore = score;
          localStorage.setItem(BEST_STORAGE_KEY, String(bestScore));
        }

        ensureLookaheadPlanets();
        updateAudioIntensity();
        sfx.playCapture(candidate.type, streak, skipped);
        emitParticles(
          podX,
          podY,
          18,
          candidate.type === 'relay'
            ? ['#FDE68A', '#FFB81C', '#FFFFFF']
            : ['#2BE4FF', '#60A5FA', '#FFFFFF'],
          170,
        );

        if (skipped > 0) {
          showCallout(`WARP SKIP x${skipped + 1}! +${basePts + comboBonus}`, 'text-cyan-300');
        } else if (candidate.type === 'relay') {
          showCallout(`GOLD RELAY +${basePts + comboBonus}`, 'text-amber-300');
        } else if (candidate.type === 'nova') {
          showCallout('UNSTABLE NOVA — LAUNCH FAST!', 'text-rose-300');
        }

        if (sectorsCleared >= TOTAL_STAGES) {
          showCallout('500 SECTORS CONQUERED!', 'text-emerald-300');
        }
        break;
      }
    }

    if (playState === 'flying' && flightFuel <= 0) {
      flightFuel = 0;
      playState = 'burning';
      burnoutTimer = BURNOUT_DURATION;
    }
  } else if (playState === 'burning') {
    podX += podVx * dt * 0.45;
    podY += podVy * dt * 0.45;
    burnoutTimer -= dt;
    podScale = Math.max(0, burnoutTimer / BURNOUT_DURATION);
    if (burnoutTimer <= 0) {
      triggerGameOver('void');
    }
  }

  // Smooth camera tracking
  const camLerp = 1 - Math.exp(-dt * 6.5);
  camX += (targetCamX - camX) * camLerp;
  camY += (targetCamY - camY) * camLerp;

  updateHudNumbers();
}

function drawOrbitingFlamePointer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
): void {
  if (scale <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = 'lighter';

  // Layer 1: Outer Solar Flare Halo (#FF5E1A or Studio FX override)
  const fxPrimary = studioFxOverride?.primary;
  const fxSecondary = studioFxOverride?.secondary;
  const outerGrad = ctx.createRadialGradient(-8, 0, 1, -8, 0, 22);
  outerGrad.addColorStop(0, fxPrimary ?? 'rgba(255, 94, 26, 0.85)');
  outerGrad.addColorStop(1, 'rgba(255, 94, 26, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.ellipse(-8, 0, 22, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Layer 2: Golden Plasma Comet Tail (#FFB81C or Studio FX override)
  ctx.fillStyle = fxSecondary ?? 'rgba(255, 184, 28, 0.92)';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.quadraticCurveTo(0, -6.5, -22, 0);
  ctx.quadraticCurveTo(0, 6.5, 13, 0);
  ctx.fill();

  // Layer 3: Ion Blue Thruster Edge (#2BE4FF or Studio FX override)
  ctx.fillStyle = fxPrimary ?? 'rgba(43, 228, 255, 0.72)';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.quadraticCurveTo(-1, -4, -14, 0);
  ctx.quadraticCurveTo(-1, 4, 9, 0);
  ctx.fill();

  // Layer 4: White-Hot Core (#FFFBEB)
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.ellipse(3, 0, 6, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPlanet(ctx: CanvasRenderingContext2D, p: OrbitPlanet, isHost: boolean): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Subtle capture halo ring
  const pulse = 1 + Math.sin(p.ringPulse) * 0.03;
  const ringColor =
    p.type === 'relay'
      ? 'rgba(255, 184, 28, 0.28)'
      : p.type === 'nova'
        ? 'rgba(244, 63, 94, 0.34)'
        : 'rgba(43, 228, 255, 0.24)';

  ctx.strokeStyle = isHost ? 'rgba(56, 232, 255, 0.45)' : ringColor;
  ctx.lineWidth = isHost ? 2 : 1.5;
  ctx.setLineDash(isHost ? [] : [5, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, p.captureRadius * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbit path
  ctx.strokeStyle = isHost ? 'rgba(255, 255, 255, 0.24)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, p.orbitRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Unstable Nova radial countdown fuse ring
  if (p.type === 'nova' && !p.collapsed) {
    const ratio = Math.max(0, Math.min(1, p.collapseTimer / p.collapseMax));
    const urgent = p.collapseTimer <= 1.2;
    ctx.strokeStyle = urgent ? '#FB7185' : '#F59E0B';
    ctx.lineWidth = urgent ? 4.5 : 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, p.coreRadius + 8, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
    ctx.stroke();
  }

  // Luminous 3D Planet Sphere (zero dark outline!)
  const grad = ctx.createRadialGradient(
    -p.coreRadius * 0.32,
    -p.coreRadius * 0.35,
    p.coreRadius * 0.1,
    0,
    0,
    p.coreRadius,
  );
  if (p.type === 'relay') {
    grad.addColorStop(0, '#FEF3C7');
    grad.addColorStop(0.45, '#FFB81C');
    grad.addColorStop(1, '#B45309');
  } else if (p.type === 'nova') {
    grad.addColorStop(0, '#FFE4E6');
    grad.addColorStop(0.42, '#FB7185');
    grad.addColorStop(1, '#9F1239');
  } else {
    grad.addColorStop(0, '#E0F2FE');
    grad.addColorStop(0.45, '#2BE4FF');
    grad.addColorStop(1, '#1E3A8A');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, p.coreRadius, 0, Math.PI * 2);
  ctx.fill();

  // Specular top rim arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, p.coreRadius - 2, -Math.PI * 0.85, -Math.PI * 0.25);
  ctx.stroke();

  ctx.restore();
}

function renderScene(): void {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const nowSec = performance.now() * 0.001;
  if (studioWorldOverride) {
    renderStudioWorldSpec2D(ctx, viewWidth, viewHeight, studioWorldOverride, nowSec, camX, camY);
  } else {
    // 1. Deep Cosmic Obsidian Base (Original Classic Cosmos preserved untouched)
    const bgGrad = ctx.createRadialGradient(
      viewWidth * 0.5,
      viewHeight * 0.45,
      40,
      viewWidth * 0.5,
      viewHeight * 0.5,
      Math.max(viewWidth, viewHeight) * 0.85,
    );
    bgGrad.addColorStop(0, '#11182B');
    bgGrad.addColorStop(0.65, '#07090F');
    bgGrad.addColorStop(1, '#05070C');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    // 2. Multi-Hued Layered Nebula Clouds (0.08 - 0.18 vertical parallax drift)
    for (const cloud of nebulae) {
      const spanY = 2600;
      const rawX = viewWidth * 0.5 + cloud.x - camX * cloud.parallax + Math.sin(cloud.phase) * 14;
      const rawY = (((cloud.y - camY * cloud.parallax) % spanY) + spanY) % spanY - 350;
      const nGrad = ctx.createRadialGradient(rawX, rawY, cloud.radius * 0.08, rawX, rawY, cloud.radius);
      nGrad.addColorStop(0, cloud.huePrimary);
      nGrad.addColorStop(0.55, cloud.hueSecondary);
      nGrad.addColorStop(1, 'rgba(7, 9, 15, 0)');
      ctx.globalAlpha = cloud.alpha;
      ctx.fillStyle = nGrad;
      ctx.beginPath();
      ctx.arc(rawX, rawY, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Twinkling Parallax Starfield
    for (const star of stars) {
      const sx = (((star.x - camX * star.parallax) % (viewWidth + 240)) + (viewWidth + 240)) % (viewWidth + 240) - 120;
      const sy = (((star.y - camY * star.parallax) % (viewHeight + 240)) + (viewHeight + 240)) % (viewHeight + 240) - 120;
      const twinkle = 0.45 + 0.55 * Math.sin(nowSec * star.twinkleSpeed + star.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Camera Transform (Centered horizontally, host planet framed in lower third)
  const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  ctx.translate(viewWidth * 0.5 - camX + shakeX, viewHeight * 0.68 - camY + shakeY);

  // 4. Emerald Target-Lock Ray when Orbiting
  if (playState === 'orbiting') {
    const lock = computeAimTargetLock();
    const host = planets[hostPlanetIndex];
    if (host) {
      const tangentSign = host.omega >= 0 ? 1 : -1;
      const tanAngle = orbitTheta + (Math.PI * 0.5) * tangentSign;
      const rayLen = lock ? lock.dist : 220;
      ctx.save();
      ctx.strokeStyle = lock ? 'rgba(16, 185, 129, 0.85)' : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = lock ? 2.5 : 1.5;
      ctx.setLineDash(lock ? [8, 6] : [4, 8]);
      ctx.beginPath();
      ctx.moveTo(podX, podY);
      ctx.lineTo(podX + Math.cos(tanAngle) * rayLen, podY + Math.sin(tanAngle) * rayLen);
      ctx.stroke();
      ctx.restore();

      if (lock) {
        ctx.save();
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(lock.planet.x, lock.planet.y, lock.planet.captureRadius + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 5. Render Active Planets
  for (let i = Math.max(0, hostPlanetIndex - 3); i < planets.length; i += 1) {
    const p = planets[i];
    if (p) {
      drawPlanet(ctx, p, i === hostPlanetIndex);
    }
  }

  // 6. Cosmic Violet Rival Ghost Comet (1v1 Duel or Daily pace reference)
  if ((currentMode === 'duel' || currentMode === 'daily') && (playState === 'orbiting' || playState === 'flying')) {
    const ghostStageProgress = Math.min(planets.length - 1.05, runElapsedSeconds * 0.62);
    const ghostBaseIdx = Math.floor(ghostStageProgress);
    const frac = ghostStageProgress - ghostBaseIdx;
    const pA = planets[ghostBaseIdx];
    const pB = planets[ghostBaseIdx + 1];
    if (pA && pB) {
      const gx = pA.x + (pB.x - pA.x) * frac;
      const gy = pA.y + (pB.y - pA.y) * frac + Math.sin(runElapsedSeconds * 5) * 18;
      ctx.save();
      ctx.fillStyle = 'rgba(178, 75, 243, 0.85)';
      ctx.shadowColor = '#B24BF3';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(gx, gy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F3E8FF';
      ctx.font = 'bold 10px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIVAL', gx, gy - 13);
      ctx.restore();
    }
  }

  // 7. Exhaust Particles
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 8. Player 4-Layer Additive Flame Comet
  const host = planets[hostPlanetIndex];
  const flameAngle =
    playState === 'flying' || playState === 'burning'
      ? Math.atan2(podVy, podVx)
      : host
        ? orbitTheta + (Math.PI * 0.5) * (host.omega >= 0 ? 1 : -1)
        : 0;
  drawOrbitingFlamePointer(ctx, podX, podY, flameAngle, podScale);

  ctx.restore();
}

function resizeCanvas(): void {
  const rect = canvasWrapper.getBoundingClientRect();
  viewWidth = Math.max(300, Math.floor(rect.width));
  viewHeight = Math.max(240, Math.floor(rect.height));
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(viewWidth * dpr);
  canvas.height = Math.floor(viewHeight * dpr);

  // Keep existing planets within horizontal safe bounds on resize/orientation change
  for (const p of planets) {
    const safeHalf = Math.max(36, Math.min(165, viewWidth * 0.5 - p.captureRadius - 24));
    p.x = Math.max(-safeHalf, Math.min(safeHalf, p.x));
  }
  const host = planets[hostPlanetIndex];
  if (host && (playState === 'ready' || playState === 'orbiting')) {
    podX = host.x + Math.cos(orbitTheta) * host.orbitRadius;
    podY = host.y + Math.sin(orbitTheta) * host.orbitRadius;
  }
}

function setMode(mode: GameModeId): void {
  currentMode = mode;
  document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.className = active
      ? 'mode-btn btn-pill px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 cursor-pointer'
      : 'mode-btn btn-pill px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-slate-200 border border-transparent cursor-pointer';
  });

  modeBadge.textContent = mode === 'daily' ? 'Daily UTC' : mode === 'duel' ? '1v1 Duel' : 'Endless';
  duelBanner.classList.toggle('hidden', mode !== 'duel');
  duelCodeText.textContent = duelRoomCode;
  ghostStatusText.textContent = `Seeded Rival Synced (${duelRoomCode})`;
  sectorSubtitle.textContent =
    mode === 'daily'
      ? `${getDailyUtcSeedString()} • Global Equal Seed`
      : mode === 'duel'
        ? `Rival Ghost Active • Share ${duelRoomCode}`
        : '500 Cosmic Sectors • Fresh Endless Run';

  setupNewRun(false);
}

// Event bindings
document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const m = btn.dataset.mode as GameModeId | undefined;
    if (m) setMode(m);
  });
});

getEl<HTMLButtonElement>('launchStartBtn').addEventListener('click', () => {
  sfx.unlock();
  setupNewRun(true);
});

getEl<HTMLButtonElement>('playAgainBtn').addEventListener('click', () => {
  sfx.unlock();
  setupNewRun(true);
});

getEl<HTMLButtonElement>('restartBtn').addEventListener('click', () => {
  sfx.unlock();
  setupNewRun(true);
});

getEl<HTMLButtonElement>('muteBtn').addEventListener('click', () => {
  const nextMuted = !adultSound.isMuted();
  adultSound.setMuted(nextMuted);
  if (!nextMuted) {
    sfx.unlock();
    if (activeTrackMode === 'original') {
      cosmicPlaylist.stop();
      if (playState === 'orbiting' || playState === 'flying') {
        orbitStudioAudio.startMusic(Math.max(1, streak));
      }
    } else {
      orbitStudioAudio.stopMusic();
      cosmicPlaylist.start();
    }
  } else {
    orbitStudioAudio.stopMusic();
    cosmicPlaylist.stop();
  }
  syncAudioUi();
});

const cycleTrack = () => {
  sfx.unlock();
  if (adultSound.isMuted()) {
    adultSound.setMuted(false);
  }
  trackCycleIndex = (trackCycleIndex + 1) % (COSMIC_TRACK_PLAYLIST.length + 1);
  if (trackCycleIndex === 0) {
    activeTrackMode = 'original';
    cosmicPlaylist.stop();
    orbitStudioAudio.startMusic(Math.max(1, streak));
  } else {
    activeTrackMode = 'cosmic';
    orbitStudioAudio.stopMusic();
    if (trackCycleIndex === 1) {
      cosmicPlaylist.start();
    } else {
      cosmicPlaylist.nextTrack();
    }
  }
  syncAudioUi();
  showCallout(`TRACK: ${trackLabel.textContent}`, 'text-cyan-300');
};
getEl<HTMLButtonElement>('trackBtn').addEventListener('click', cycleTrack);
getEl<HTMLButtonElement>('footerTrackBtn').addEventListener('click', cycleTrack);

getEl<HTMLButtonElement>('copyDuelBtn').addEventListener('click', () => {
  const url = `${window.location.origin}/arcade/orbit-snap?duel=${encodeURIComponent(duelRoomCode)}`;
  void navigator.clipboard?.writeText(url).then(() => {
    showCallout('Duel Invite Link Copied!', 'text-violet-300');
  });
});

getEl<HTMLButtonElement>('joinDuelBtn').addEventListener('click', () => {
  const entered = window.prompt('Enter 1v1 Duel Code (e.g. DUEL-7X9K2M):', duelRoomCode);
  if (!entered) return;
  const normalized = entered.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
  if (normalized) {
    duelRoomCode = normalized.startsWith('DUEL-') ? normalized : `DUEL-${normalized}`;
    duelCodeText.textContent = duelRoomCode;
    ghostStatusText.textContent = `Seeded Rival Synced (${duelRoomCode})`;
    if (currentMode !== 'duel') {
      setMode('duel');
    } else {
      setupNewRun(false);
    }
    showCallout(`Loaded ${duelRoomCode}`, 'text-violet-300');
  }
});

getEl<HTMLButtonElement>('shareResultBtn').addEventListener('click', () => {
  const text = `🚀 Orbit Snap on GAMEPAD.win — Score ${score} (${sectorsCleared} sectors, ${maxStreak}x chain)! Beat me at ${window.location.origin}/arcade/orbit-snap`;
  void navigator.clipboard?.writeText(text).then(() => {
    showCallout('Score Summary Copied!', 'text-emerald-300');
  });
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  launchPod();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    if (playState === 'gameover') {
      setupNewRun(true);
    } else {
      launchPod();
    }
  } else if (e.code === 'KeyM') {
    const nextMuted = !adultSound.isMuted();
    adultSound.setMuted(nextMuted);
    if (!nextMuted) {
      sfx.unlock();
      if (activeTrackMode === 'original') {
        cosmicPlaylist.stop();
        if (playState === 'orbiting' || playState === 'flying') {
          orbitStudioAudio.startMusic(Math.max(1, streak));
        }
      } else {
        orbitStudioAudio.stopMusic();
        cosmicPlaylist.start();
      }
    } else {
      orbitStudioAudio.stopMusic();
      cosmicPlaylist.stop();
    }
    syncAudioUi();
  } else if (e.code === 'KeyR') {
    setupNewRun(true);
  }
});

window.addEventListener(AUDIO_SETTINGS_EVENT, syncAudioUi);
window.addEventListener('resize', resizeCanvas);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => resizeCanvas()).observe(canvasWrapper);
}

// Parse ?duel= from query string if invited
const params = new URLSearchParams(window.location.search);
const urlDuel = params.get('duel');
if (urlDuel) {
  duelRoomCode = urlDuel.trim().toUpperCase().slice(0, 14) || duelRoomCode;
}

let activeStudioProject = hydrateActiveStudioProject('orbit-snap', (hydrated) => {
  activeStudioProject = hydrated;
  studioWorldOverride = resolveWorldSpecOverride(hydrated);
  studioFxOverride = resolveFxColorOverride(hydrated);
  applyDomThemeOverride(hydrated);
  mountStudioRemixBanner(hydrated, '/arcade/orbit-snap');
});
let studioWorldOverride = resolveWorldSpecOverride(activeStudioProject);
let studioFxOverride = resolveFxColorOverride(activeStudioProject);
if (activeStudioProject) {
  applyDomThemeOverride(activeStudioProject);
  mountStudioRemixBanner(activeStudioProject, '/arcade/orbit-snap');
}

initBackdropLayers();
resizeCanvas();
syncAudioUi();
setMode(urlDuel ? 'duel' : 'endless');

function animate(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  stepSimulation(dt);
  renderScene();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
