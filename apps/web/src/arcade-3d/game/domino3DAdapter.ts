import * as THREE from 'three';
import {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
} from '../components/Arcade3DStage';
import {
  createCleftSlateTextureSet,
  createFeatheredRippleTexture,
  createInternalSparkleTexture,
  createLuminousGlassMaterial,
  createRefractiveHeroGlassMaterial,
  createSoftLightPoolTexture,
  PBRTextureSet,
} from './arcade3DKit';
import { BOARD_H, BOARD_W, BridgeSlot } from './dominoLevels';
import { getDominoTheme, PIXEL_ART_LIBRARY } from './dominoThemes';
import {
  ActiveMarble,
  AirborneJumper,
  DominoLevelDef,
  DominoMode,
  DominoPhase,
  DominoPiece,
  DominoThemeId,
  SandboxTool,
  SoundRipple,
  SparkNoteParticle,
} from './dominoTypes';

export const DOMINO_WORLD_SCALE = 0.025; // 960 -> 24.0w, 600 -> 15.0d

export function boardToWorldX(bx: number): number {
  return (bx - BOARD_W * 0.5) * DOMINO_WORLD_SCALE;
}

export function boardToWorldZ(by: number): number {
  return (by - BOARD_H * 0.5) * DOMINO_WORLD_SCALE;
}

export function worldToBoard(wx: number, wz: number): { x: number; y: number } {
  return {
    x: wx / DOMINO_WORLD_SCALE + BOARD_W * 0.5,
    y: wz / DOMINO_WORLD_SCALE + BOARD_H * 0.5,
  };
}

export const DOMINO_CAMERA_PRESETS: ArcadeCameraPreset[] = [
  {
    id: 'iso',
    label: 'Iso',
    position: [0, 17.2, 15.6],
    target: [0, -0.25, 0.5],
    fov: 38,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [0, 10.2, 20.4],
    target: [0, 0.3, -0.35],
    fov: 36,
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 23.4, 2.7],
    target: [0, 0, 0.18],
    fov: 37,
  },
];

export interface DominoBeamTrace {
  pts: { x: number; y: number }[];
  bounced: boolean;
  hitTarget: { x: number; y: number } | null;
}

export interface Domino3DSimState {
  phase: DominoPhase;
  mode: DominoMode;
  level: DominoLevelDef;
  slots: BridgeSlot[];
  marbles: ActiveMarble[];
  jumpers: AirborneJumper[];
  ripples: SoundRipple[];
  particles: SparkNoteParticle[];
  elapsed: number;
  slowMoTimer: number;
  feverTimer: number;
  beatPulse: number;
  revealAmount: number;
  pointerBoard: { x: number; y: number } | null;
  draggingDeflectorId: string | null;
  hoveredDeflectorId: string | null;
  lastFallenPt: { x: number; y: number } | null;
}

export interface Domino3DAdapterDeps {
  getSim: () => Domino3DSimState;
  getThemeId: () => DominoThemeId;
  getSandboxTool: () => SandboxTool;
  traceBeam: (level: DominoLevelDef, launcherIdx: number) => DominoBeamTrace;
  findNearestEmptySlot: (bx: number, by: number, maxDist?: number) => BridgeSlot | null;
}

interface ThemeVisualStyle {
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  emissiveStrength: number;
  keyHex: string;
  rimHex: string;
  hemiSky: string;
  hemiGround: string;
  deskHex: string;
  pipHex: string;
  frameMetalness: number;
  frameRoughness: number;
}

const THEME_STYLES: Record<DominoThemeId, ThemeVisualStyle> = {
  WALNUT: {
    roughness: 0.3,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.2,
    emissiveStrength: 0.2,
    keyHex: '#FFF5E6',
    rimHex: '#60A5FA',
    hemiSky: '#DCEBFF',
    hemiGround: '#1A0F0A',
    deskHex: '#07090F',
    pipHex: '#FFFBEB',
    frameMetalness: 0.08,
    frameRoughness: 0.44,
  },
  ICE: {
    roughness: 0.18,
    metalness: 0.06,
    clearcoat: 0.58,
    clearcoatRoughness: 0.14,
    emissiveStrength: 0.26,
    keyHex: '#EAF6FF',
    rimHex: '#38BDF8',
    hemiSky: '#D8F1FF',
    hemiGround: '#081526',
    deskHex: '#050A14',
    pipHex: '#FFFFFF',
    frameMetalness: 0.22,
    frameRoughness: 0.3,
  },
  NEON: {
    roughness: 0.2,
    metalness: 0.1,
    clearcoat: 0.48,
    clearcoatRoughness: 0.16,
    emissiveStrength: 0.48,
    keyHex: '#FCE7F3',
    rimHex: '#22D3EE',
    hemiSky: '#C4B5FD',
    hemiGround: '#090614',
    deskHex: '#04040A',
    pipHex: '#FFFFFF',
    frameMetalness: 0.35,
    frameRoughness: 0.3,
  },
  SAKURA: {
    roughness: 0.24,
    metalness: 0.03,
    clearcoat: 0.46,
    clearcoatRoughness: 0.18,
    emissiveStrength: 0.22,
    keyHex: '#FFF2F4',
    rimHex: '#F472B6',
    hemiSky: '#FFE4E6',
    hemiGround: '#1F0D18',
    deskHex: '#0C060B',
    pipHex: '#FFF7F8',
    frameMetalness: 0.08,
    frameRoughness: 0.38,
  },
  CANDY: {
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.52,
    clearcoatRoughness: 0.16,
    emissiveStrength: 0.24,
    keyHex: '#FFF8F0',
    rimHex: '#C084FC',
    hemiSky: '#F3E8FF',
    hemiGround: '#140E26',
    deskHex: '#090714',
    pipHex: '#FFFFFF',
    frameMetalness: 0.1,
    frameRoughness: 0.32,
  },
};

const RAINBOW_COLORS = [
  new THREE.Color('#F43F5E'),
  new THREE.Color('#F59E0B'),
  new THREE.Color('#FACC15'),
  new THREE.Color('#34D399'),
  new THREE.Color('#38BDF8'),
  new THREE.Color('#A78BFA'),
];

// ============================================================================
// PROCEDURAL GEOMETRY BUILDERS (Real Bevels, Lathe Profiles, Rounded Shapes)
// ============================================================================

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/** True chamfered & rounded-corner 3D domino slab (width along Z, height along Y, thickness along X) */
function createBeveledDominoGeo(): THREE.BufferGeometry {
  // Shape in XY (width=0.52 -> Z, height=0.96 -> Y), extruded along Z (thickness=0.18 -> X)
  const shape = createRoundedRectShape(0.50, 0.96, 0.075);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.17,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.032,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  // Rotate +90deg around Y so extruded thickness runs along X, width along Z, height along Y
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Recessed decorative face-plate panel mounted cleanly on both broad sides of a domino */
function createDominoInlayGeo(): THREE.BufferGeometry {
  const shape = createRoundedRectShape(0.41, 0.84, 0.055);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.246,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.center();
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted rounded bumper rail for rotatable brass deflectors */
function createBeveledPaddleGeo(): THREE.BufferGeometry {
  // Stadium/pill cross-section extruded vertically (length=1.0 along X, depth=0.18 along Z, height=0.30 along Y)
  const shape = createRoundedRectShape(0.94, 0.15, 0.075);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Lathe-turned acoustic orchestra / temple chime bell profile */
function createAcousticBellGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.72),
    new THREE.Vector2(0.11, 0.70),
    new THREE.Vector2(0.18, 0.64),
    new THREE.Vector2(0.28, 0.58),
    new THREE.Vector2(0.34, 0.46),
    new THREE.Vector2(0.37, 0.30),
    new THREE.Vector2(0.45, 0.15),
    new THREE.Vector2(0.57, 0.05),
    new THREE.Vector2(0.59, 0.015),
    new THREE.Vector2(0.55, 0.0),
    new THREE.Vector2(0.47, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/** Lathe-turned stepped brass marble cannon barrel with flared muzzle & cooling rings */
function createCannonBarrelGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.25, -0.34),
    new THREE.Vector2(0.28, -0.28),
    new THREE.Vector2(0.26, -0.14),
    new THREE.Vector2(0.29, -0.10),
    new THREE.Vector2(0.24, -0.06),
    new THREE.Vector2(0.22, 0.22),
    new THREE.Vector2(0.26, 0.28),
    new THREE.Vector2(0.26, 0.38),
    new THREE.Vector2(0.22, 0.42),
    new THREE.Vector2(0.15, 0.42),
    new THREE.Vector2(0.14, 0.24),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  // Orient muzzle along +X
  geo.rotateZ(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Chamfered hollow golden slot outline for Bridge Hint Zones */
function createSlotFrameGeo(): THREE.BufferGeometry {
  const outer = createRoundedRectShape(0.64, 0.34, 0.08);
  const inner = createRoundedRectShape(0.50, 0.20, 0.05);
  outer.holes.push(inner);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.032,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.center();
  // Rotate flat onto XZ plane with width along Z and thickness along X (matching domino footprint)
  geo.rotateX(-Math.PI * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Tapered directional chevron prong for 1->3 Prism Splitters */
function createSplitterProngGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.065);
  s.lineTo(0.46, -0.045);
  s.lineTo(0.64, 0);
  s.lineTo(0.46, 0.045);
  s.lineTo(0, 0.065);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0.18, -0.035, 0);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (Rich Wood/Acoustic Board + Glowing Note Sprites)
// ============================================================================

function createBoardSurfaceTexture(themeId: DominoThemeId): THREE.CanvasTexture {
  const theme = getDominoTheme(themeId);
  const w = 1280;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep radial studio lighting vignette on the playboard
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.46, 40, w * 0.5, h * 0.5, w * 0.64);
    grad.addColorStop(0, theme.surfaceInner);
    grad.addColorStop(0.75, theme.surfaceOuter);
    grad.addColorStop(1, theme.backdrop);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic wood/brushed acoustic grain lines
    ctx.save();
    ctx.globalAlpha = themeId === 'WALNUT' ? 0.075 : 0.04;
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#FFFFFF' : '#000000';
      const wave = Math.sin(y * 0.04) * 0.5 + 0.5;
      ctx.globalAlpha = (themeId === 'WALNUT' ? 0.055 : 0.03) * (0.4 + wave * 0.6);
      ctx.fillRect(0, y, w, 1.5);
    }
    ctx.restore();

    // Subtle concentric acoustic soundboard resonance rings
    ctx.save();
    ctx.strokeStyle = theme.surfaceRim;
    ctx.lineWidth = 1.5;
    for (let r = 130; r <= 430; r += 100) {
      ctx.globalAlpha = 0.24 - (r / 430) * 0.14;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Refined precision placement dot matrix
    ctx.fillStyle = theme.dotColor;
    const step = 40;
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Double brass/luminous inlay border around acoustic playfield
    ctx.strokeStyle = theme.surfaceRim;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(34, 34, w - 68, h - 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createWoodGrainTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * h;
      ctx.strokeStyle = i % 3 === 0 ? accentHex : '#000000';
      ctx.globalAlpha = i % 3 === 0 ? 0.14 : 0.11;
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.025 + i * 0.7) * 3.2);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createGlyphTexture(glyph: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const glow = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, 54);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(glyph, size / 2, size / 2 + 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStartBadgeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(12, 14, w - 24, h - 28, 22);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('⚡ SPARK', w / 2, h / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// RIG INTERFACES
// ============================================================================

interface DominoRig {
  root: THREE.Group;
  tilt: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  inlayMat: THREE.MeshStandardMaterial;
  crownMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
  lightPool: THREE.Mesh;
  lightPoolMat: THREE.MeshBasicMaterial;
}

interface DeflectorRig {
  root: THREE.Group;
  rotGroup: THREE.Group;
  barMesh: THREE.Mesh;
  stripMesh: THREE.Mesh;
  capL: THREE.Mesh;
  capR: THREE.Mesh;
  barMat: THREE.MeshStandardMaterial;
  stripMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
}

interface LauncherRig {
  root: THREE.Group;
  barrelGroup: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  startRing: THREE.Mesh;
}

interface BellRig {
  root: THREE.Group;
  domeGroup: THREE.Group;
  domeMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

interface SplitterRig {
  root: THREE.Group;
  crystal: THREE.Mesh;
  gimbal: THREE.Mesh;
  crystalMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  prongsGroup: THREE.Group;
  prongMeshes: THREE.Mesh[];
}

interface JumpPadRig {
  root: THREE.Group;
  coils: THREE.Mesh[];
  coilMat: THREE.MeshStandardMaterial;
  targetRing: THREE.Mesh;
  targetInner: THREE.Mesh;
  arcBeads: THREE.Mesh[];
  arcBeadMat: THREE.MeshBasicMaterial;
}

interface BeamRig {
  segMeshes: THREE.Mesh[];
  segMat: THREE.MeshBasicMaterial;
  pulseBead: THREE.Mesh;
  lockRing: THREE.Mesh;
  lockMat: THREE.MeshBasicMaterial;
}

interface MarbleRig {
  sphere: THREE.Mesh;
  trailDots: THREE.Mesh[];
}

interface JumperRig {
  orb: THREE.Mesh;
  halo: THREE.Mesh;
  shadow: THREE.Mesh;
}

interface RippleRig {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface ParticleRig {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
}

interface SlotRig {
  root: THREE.Group;
  frameMat: THREE.MeshBasicMaterial;
  ghostMat: THREE.MeshBasicMaterial;
}

// ============================================================================
// MAIN ADAPTER FACTORY
// ============================================================================

export function createDomino3DAdapter(deps: Domino3DAdapterDeps): Arcade3DAdapter {
  const BOARD_WORLD_W = BOARD_W * DOMINO_WORLD_SCALE; // 24.0
  const BOARD_WORLD_D = BOARD_H * DOMINO_WORLD_SCALE; // 15.0
  const PLAY_INSET = 1.05;

  let sharedGeos: THREE.BufferGeometry[] = [];
  let sharedMats: THREE.Material[] = [];
  let sharedTextures: THREE.Texture[] = [];
  let boardSlateSet: PBRTextureSet | null = null;
  let frameTex: THREE.CanvasTexture | null = null;
  let sparkleTex: THREE.CanvasTexture | null = null;
  let lightPoolTex: THREE.CanvasTexture | null = null;
  let featheredRippleTex: THREE.CanvasTexture | null = null;
  let lastThemeId: DominoThemeId | null = null;
  let lastPixelArtId: string | null = null;
  let isSoftwareGl = false;

  // Textures for note sprites & starter badge
  let noteTexMap: Record<string, THREE.CanvasTexture> = {};
  let dotSparkTex: THREE.CanvasTexture | null = null;

  // Tabletop & studio materials
  let surfaceMat: THREE.MeshStandardMaterial | null = null;
  let deskMat: THREE.MeshStandardMaterial | null = null;
  let frameMat: THREE.MeshStandardMaterial | null = null;
  let frameTrimMat: THREE.MeshStandardMaterial | null = null;
  let brassMat: THREE.MeshStandardMaterial | null = null;
  let brushedBronzeMat: THREE.MeshStandardMaterial | null = null;
  let darkMetalMat: THREE.MeshStandardMaterial | null = null;
  let pipMat: THREE.MeshStandardMaterial | null = null;
  let dividerMat: THREE.MeshStandardMaterial | null = null;
  let marbleMat: THREE.MeshStandardMaterial | null = null;
  let marbleTrailMat: THREE.MeshBasicMaterial | null = null;
  let jumperMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let shadowBlobMat: THREE.MeshBasicMaterial | null = null;

  // Shared geometries
  let dominoBodyGeo: THREE.BufferGeometry;
  let dominoInlayGeo: THREE.BufferGeometry;
  let dominoCrownGeo: THREE.BoxGeometry;
  let dominoRidgeGeo: THREE.BoxGeometry;
  let dominoPipGeo: THREE.CylinderGeometry;
  let dominoShadowGeo: THREE.PlaneGeometry;
  let dominoPoolGeo: THREE.PlaneGeometry;
  let slotFrameGeo: THREE.BufferGeometry;
  let slotGhostGeo: THREE.BoxGeometry;
  let rippleGeo: THREE.PlaneGeometry;
  let marbleGeo: THREE.SphereGeometry;
  let trailDotGeo: THREE.SphereGeometry;
  let jumperOrbGeo: THREE.SphereGeometry;
  let jumperHaloGeo: THREE.TorusGeometry;
  let jumperShadowGeo: THREE.CircleGeometry;
  let defBaseOuterGeo: THREE.CylinderGeometry;
  let defDialRingGeo: THREE.TorusGeometry;
  let defPostGeo: THREE.CylinderGeometry;
  let defBarGeo: THREE.BufferGeometry;
  let defStripGeo: THREE.BoxGeometry;
  let defCapGeo: THREE.CylinderGeometry;
  let defHaloGeo: THREE.RingGeometry;
  let launcherBaseGeo: THREE.CylinderGeometry;
  let launcherBarrelGeo: THREE.BufferGeometry;
  let launcherCheekGeo: THREE.BoxGeometry;
  let launcherCoreGeo: THREE.SphereGeometry;
  let bellBaseGeo: THREE.CylinderGeometry;
  let bellCollarGeo: THREE.TorusGeometry;
  let bellDomeGeo: THREE.BufferGeometry;
  let bellKnobGeo: THREE.SphereGeometry;
  let bellShockGeo: THREE.RingGeometry;
  let splitterBaseGeo: THREE.CylinderGeometry;
  let splitterRimGeo: THREE.TorusGeometry;
  let splitterCrystalGeo: THREE.OctahedronGeometry;
  let splitterGimbalGeo: THREE.TorusGeometry;
  let splitterProngGeo: THREE.BufferGeometry;
  let padBaseGeo: THREE.CylinderGeometry;
  let padCoilGeo: THREE.TorusGeometry;
  let padTargetGeo: THREE.RingGeometry;
  let padTargetInnerGeo: THREE.CircleGeometry;
  let arcBeadGeo: THREE.SphereGeometry;
  let beamSegGeo: THREE.CylinderGeometry;

  // Scene layer groups
  let root: THREE.Group | null = null;
  let dominoGroup: THREE.Group;
  let propsGroup: THREE.Group;
  let fxGroup: THREE.Group;
  let mosaicGroup: THREE.Group;

  // Dynamic object pools
  const dominoPool: DominoRig[] = [];
  const slotPool: SlotRig[] = [];
  const deflectorPool: DeflectorRig[] = [];
  const launcherPool: LauncherRig[] = [];
  const bellPool: BellRig[] = [];
  const splitterPool: SplitterRig[] = [];
  const jumpPadPool: JumpPadRig[] = [];
  const beamPool: BeamRig[] = [];
  const marblePool: MarbleRig[] = [];
  const jumperPool: JumperRig[] = [];
  const ripplePool: RippleRig[] = [];
  const particlePool: ParticleRig[] = [];
  const mosaicCells: {
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    row: number;
    col: number;
  }[] = [];

  // Special overlays
  let starterHalo: THREE.Mesh | null = null;
  let starterInnerHalo: THREE.Mesh | null = null;
  let starterBadge: THREE.Sprite | null = null;
  let ghostDomino: THREE.Group | null = null;
  let ghostMat: THREE.MeshStandardMaterial | null = null;
  let partialRing: THREE.Mesh | null = null;

  // Smooth zoom state
  let zoomAmount = 0;

  // Reusable temp vectors for volumetric beam orientation
  const tmpStart = new THREE.Vector3();
  const tmpEnd = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    sharedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    sharedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    sharedTextures.push(t);
    return t;
  };

  const applyTheme = (ctx: Arcade3DContext, themeId: DominoThemeId) => {
    const theme = getDominoTheme(themeId);
    const style = THEME_STYLES[themeId];
    lastThemeId = themeId;

    ctx.setAtmosphere({
      backgroundHex: theme.backdrop,
      fogHex: theme.backdrop,
      fogDensity: 0.0024,
      keyLightHex: style.keyHex,
      keyLightIntensity: themeId === 'NEON' ? 1.54 : 1.7,
      rimLightHex: style.rimHex,
      rimLightIntensity: themeId === 'NEON' ? 1.15 : 0.9,
      hemiSkyHex: style.hemiSky,
      hemiGroundHex: style.hemiGround,
      hemiIntensity: 0.36,
      envIntensity: themeId === 'ICE' ? 0.65 : 0.54,
      exposure: themeId === 'NEON' ? 1.04 : 1.02,
    });
    ctx.setBloomParams(themeId === 'NEON' ? 0.24 : 0.18, 1.18);

    if (surfaceMat) {
      // Tactile fractured dark cleft-slate stone PBR texture set (color + bump + roughness)
      const themeSeed =
        themeId === 'WALNUT' ? 11 : themeId === 'ICE' ? 23 : themeId === 'NEON' ? 37 : themeId === 'SAKURA' ? 53 : 67;
      const nextSlate = createCleftSlateTextureSet(
        theme.surfaceInner,
        theme.surfaceOuter,
        theme.surfaceRim,
        theme.dotColor,
        themeSeed
      );
      if (boardSlateSet) boardSlateSet.dispose();
      boardSlateSet = nextSlate;
      surfaceMat.map = boardSlateSet.map;
      surfaceMat.bumpMap = boardSlateSet.bumpMap;
      surfaceMat.bumpScale = themeId === 'ICE' ? 0.032 : 0.055;
      surfaceMat.roughnessMap = boardSlateSet.roughnessMap;
      surfaceMat.roughness = themeId === 'ICE' ? 0.42 : 0.78;
      surfaceMat.metalness = themeId === 'NEON' ? 0.12 : 0.06;
      surfaceMat.envMapIntensity = themeId === 'ICE' ? 0.44 : 0.24;
      surfaceMat.needsUpdate = true;
    }

    if (deskMat) {
      deskMat.color.set(themeId === 'WALNUT' ? '#1A110B' : style.deskHex);
    }

    if (frameMat) {
      const nextFrameTex = createWoodGrainTexture(theme.frameFill, theme.frameStroke);
      if (frameTex) frameTex.dispose();
      frameTex = nextFrameTex;
      frameMat.map = frameTex;
      frameMat.color.set('#FFFFFF');
      frameMat.roughness = style.frameRoughness;
      frameMat.metalness = style.frameMetalness;
      frameMat.envMapIntensity = 0.32;
      frameMat.needsUpdate = true;
    }

    if (frameTrimMat) {
      frameTrimMat.color.set(theme.frameStroke);
      frameTrimMat.emissive.set(theme.frameStroke);
      frameTrimMat.emissiveIntensity = themeId === 'NEON' ? 0.85 : 0.32;
    }

    if (pipMat) {
      pipMat.color.set(style.pipHex);
      pipMat.emissive.set(style.pipHex);
    }
  };

  const ensureDominoPool = (count: number) => {
    while (dominoPool.length < count) {
      const dRoot = new THREE.Group();
      const tilt = new THREE.Group();
      // Anchor rotation right along the bottom-front chamfer edge (+0.115)
      tilt.position.set(0.115, 0, 0);
      dRoot.add(tilt);

      // Tier 1 Reusable Glass: Luminous Inner-Lit Translucent Resin/Gem Domino!
      const bodyMat = createLuminousGlassMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.24,
        opacity: 0.88,
        roughness: 0.12,
        clearcoat: 0.88,
        fresnelColor: '#FEF3C7',
        fresnelPower: 2.6,
        fresnelStrength: 0.45,
        sparkleMap: sparkleTex,
        isSoftwareGl,
      });

      const inlayMat = new THREE.MeshStandardMaterial({
        color: '#B45309',
        emissive: '#F59E0B',
        emissiveIntensity: 0.12,
        roughness: 0.28,
        metalness: 0.06,
        transparent: true,
        opacity: 0.7,
        envMapIntensity: 0.34,
      });

      const crownMat = new THREE.MeshStandardMaterial({
        color: '#FEF3C7',
        emissive: '#FDE68A',
        emissiveIntensity: 0.22,
        roughness: 0.18,
        metalness: 0.1,
        envMapIntensity: 0.45,
      });

      const bodyMesh = new THREE.Mesh(dominoBodyGeo, bodyMat);
      bodyMesh.position.set(-0.115, 0.515, 0);
      bodyMesh.castShadow = !isSoftwareGl;
      bodyMesh.receiveShadow = !isSoftwareGl;
      tilt.add(bodyMesh);

      // Translucent inner core panel for rich amber/sapphire gem depth & pip legibility
      const inlayMesh = new THREE.Mesh(dominoInlayGeo, inlayMat);
      inlayMesh.position.set(-0.115, 0.515, 0);
      tilt.add(inlayMesh);

      // Gleaming luminous top crown edge strip
      const crownMesh = new THREE.Mesh(dominoCrownGeo, crownMat);
      crownMesh.position.set(-0.115, 1.032, 0);
      tilt.add(crownMesh);

      // Luminous center divider bar proud of both faces
      const ridge = new THREE.Mesh(dominoRidgeGeo, dividerMat!);
      ridge.position.set(-0.115, 0.515, 0);
      tilt.add(ridge);

      // Crisp 3-pip glowing white internal domino pips
      const pipA = new THREE.Mesh(dominoPipGeo, pipMat!);
      pipA.rotation.z = Math.PI * 0.5;
      pipA.position.set(-0.115, 0.74, 0);
      tilt.add(pipA);

      const pipB = new THREE.Mesh(dominoPipGeo, pipMat!);
      pipB.rotation.z = Math.PI * 0.5;
      pipB.position.set(-0.115, 0.34, -0.095);
      tilt.add(pipB);

      const pipC = new THREE.Mesh(dominoPipGeo, pipMat!);
      pipC.rotation.z = Math.PI * 0.5;
      pipC.position.set(-0.115, 0.24, 0.095);
      tilt.add(pipC);

      const contactShadow = new THREE.Mesh(dominoShadowGeo, shadowBlobMat!);
      contactShadow.rotation.x = -Math.PI * 0.5;
      contactShadow.position.set(0.05, 0.012, 0);
      dRoot.add(contactShadow);

      // Tight, subtle bounced light pool beneath each glass domino (tuned to never stack into glare!)
      const lightPoolMat = new THREE.MeshBasicMaterial({
        map: lightPoolTex,
        color: '#F59E0B',
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const lightPool = new THREE.Mesh(dominoPoolGeo, lightPoolMat);
      lightPool.rotation.x = -Math.PI * 0.5;
      lightPool.position.set(0, 0.022, 0);
      dRoot.add(lightPool);

      dRoot.visible = false;
      dominoGroup.add(dRoot);
      dominoPool.push({
        root: dRoot,
        tilt,
        bodyMat,
        inlayMat,
        crownMat,
        contactShadow,
        lightPool,
        lightPoolMat,
      });
    }
  };

  const ensureSlotPool = (count: number) => {
    while (slotPool.length < count) {
      const sRoot = new THREE.Group();

      const frameMatSlot = new THREE.MeshBasicMaterial({
        color: '#FDE047',
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      });
      const frameMesh = new THREE.Mesh(slotFrameGeo, frameMatSlot);
      frameMesh.position.y = 0.025;
      sRoot.add(frameMesh);

      const ghostMatSlot = new THREE.MeshBasicMaterial({
        color: '#FEF08A',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const ghostMesh = new THREE.Mesh(slotGhostGeo, ghostMatSlot);
      ghostMesh.position.y = 0.26;
      sRoot.add(ghostMesh);

      sRoot.visible = false;
      fxGroup.add(sRoot);
      slotPool.push({ root: sRoot, frameMat: frameMatSlot, ghostMat: ghostMatSlot });
    }
  };

  const ensureDeflectorPool = (count: number) => {
    while (deflectorPool.length < count) {
      const dRoot = new THREE.Group();

      // Machined turntable compass pedestal
      const base = new THREE.Mesh(defBaseOuterGeo, darkMetalMat!);
      base.position.y = 0.065;
      base.receiveShadow = !isSoftwareGl;
      dRoot.add(base);

      const dialRing = new THREE.Mesh(defDialRingGeo, brassMat!);
      dialRing.rotation.x = Math.PI * 0.5;
      dialRing.position.y = 0.125;
      dRoot.add(dialRing);

      const rotGroup = new THREE.Group();
      dRoot.add(rotGroup);

      const barMat = new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        roughness: 0.2,
        metalness: 0.88,
        emissive: '#B45309',
        emissiveIntensity: 0.14,
      });

      const barMesh = new THREE.Mesh(defBarGeo, barMat);
      barMesh.position.y = 0.36;
      barMesh.castShadow = !isSoftwareGl;
      barMesh.receiveShadow = !isSoftwareGl;
      rotGroup.add(barMesh);

      // Luminous bounce edge strip inlaid along the center of the bumper
      const stripMat = new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#F59E0B',
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.2,
      });
      const stripMesh = new THREE.Mesh(defStripGeo, stripMat);
      stripMesh.position.y = 0.36;
      rotGroup.add(stripMesh);

      // Twin machined brass end-cap bolts
      const capL = new THREE.Mesh(defCapGeo, brushedBronzeMat!);
      capL.position.set(-0.42, 0.36, 0);
      capL.castShadow = !isSoftwareGl;
      rotGroup.add(capL);

      const capR = new THREE.Mesh(defCapGeo, brushedBronzeMat!);
      capR.position.set(0.42, 0.36, 0);
      capR.castShadow = !isSoftwareGl;
      rotGroup.add(capR);

      // Twin support pillars
      const postL = new THREE.Mesh(defPostGeo, darkMetalMat!);
      postL.position.set(-0.24, 0.2, 0);
      rotGroup.add(postL);
      const postR = new THREE.Mesh(defPostGeo, darkMetalMat!);
      postR.position.set(0.24, 0.2, 0);
      rotGroup.add(postR);

      const haloMat = new THREE.MeshBasicMaterial({
        color: '#FDE047',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(defHaloGeo, haloMat);
      haloMesh.rotation.x = -Math.PI * 0.5;
      haloMesh.position.y = 0.022;
      dRoot.add(haloMesh);

      dRoot.visible = false;
      propsGroup.add(dRoot);
      deflectorPool.push({
        root: dRoot,
        rotGroup,
        barMesh,
        stripMesh,
        capL,
        capR,
        barMat,
        stripMat,
        haloMesh,
        haloMat,
      });
    }
  };

  const ensureLauncherPool = (count: number) => {
    while (launcherPool.length < count) {
      const lRoot = new THREE.Group();

      const base = new THREE.Mesh(launcherBaseGeo, darkMetalMat!);
      base.position.y = 0.14;
      base.castShadow = !isSoftwareGl;
      base.receiveShadow = !isSoftwareGl;
      lRoot.add(base);

      const baseTrim = new THREE.Mesh(defDialRingGeo, brassMat!);
      baseTrim.rotation.x = Math.PI * 0.5;
      baseTrim.scale.setScalar(1.22);
      baseTrim.position.y = 0.24;
      lRoot.add(baseTrim);

      const barrelGroup = new THREE.Group();
      lRoot.add(barrelGroup);

      // Dual carriage side-cheeks holding the lathe-turned brass cannon
      const cheekL = new THREE.Mesh(launcherCheekGeo, darkMetalMat!);
      cheekL.position.set(-0.04, 0.34, -0.24);
      barrelGroup.add(cheekL);

      const cheekR = new THREE.Mesh(launcherCheekGeo, darkMetalMat!);
      cheekR.position.set(-0.04, 0.34, 0.24);
      barrelGroup.add(cheekR);

      const barrel = new THREE.Mesh(launcherBarrelGeo, brassMat!);
      barrel.position.set(0.32, 0.4, 0);
      barrel.castShadow = !isSoftwareGl;
      barrelGroup.add(barrel);

      const coreMat = new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#F59E0B',
        emissiveIntensity: 0.95,
        roughness: 0.15,
        metalness: 0.25,
      });
      const core = new THREE.Mesh(launcherCoreGeo, coreMat);
      core.position.set(-0.18, 0.4, 0);
      barrelGroup.add(core);

      const startRing = new THREE.Mesh(
        defHaloGeo,
        new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      startRing.rotation.x = -Math.PI * 0.5;
      startRing.position.y = 0.035;
      startRing.scale.setScalar(0.85);
      startRing.visible = false;
      lRoot.add(startRing);

      lRoot.visible = false;
      propsGroup.add(lRoot);
      launcherPool.push({ root: lRoot, barrelGroup, coreMat, startRing });
    }
  };

  const ensureBellPool = (count: number) => {
    while (bellPool.length < count) {
      const bRoot = new THREE.Group();

      const base = new THREE.Mesh(bellBaseGeo, darkMetalMat!);
      base.position.y = 0.06;
      base.receiveShadow = !isSoftwareGl;
      bRoot.add(base);

      const baseCollar = new THREE.Mesh(bellCollarGeo, brassMat!);
      baseCollar.rotation.x = Math.PI * 0.5;
      baseCollar.position.y = 0.12;
      bRoot.add(baseCollar);

      const domeGroup = new THREE.Group();
      domeGroup.position.y = 0.12;
      bRoot.add(domeGroup);

      const domeMat = new THREE.MeshStandardMaterial({
        color: '#2DD4BF',
        roughness: 0.18,
        metalness: 0.84,
        emissive: '#0F766E',
        emissiveIntensity: 0.2,
      });

      const dome = new THREE.Mesh(bellDomeGeo, domeMat);
      dome.castShadow = !isSoftwareGl;
      domeGroup.add(dome);

      const crown = new THREE.Mesh(bellKnobGeo, brassMat!);
      crown.position.y = 0.77;
      domeGroup.add(crown);

      const ringMat = new THREE.MeshBasicMaterial({
        color: '#5EEAD4',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(bellShockGeo, ringMat);
      ringMesh.rotation.x = -Math.PI * 0.5;
      ringMesh.position.y = 0.05;
      bRoot.add(ringMesh);

      bRoot.visible = false;
      propsGroup.add(bRoot);
      bellPool.push({ root: bRoot, domeGroup, domeMat, ringMesh, ringMat });
    }
  };

  const ensureSplitterPool = (count: number) => {
    while (splitterPool.length < count) {
      const sRoot = new THREE.Group();

      const base = new THREE.Mesh(splitterBaseGeo, darkMetalMat!);
      base.position.y = 0.085;
      base.receiveShadow = !isSoftwareGl;
      sRoot.add(base);

      const rim = new THREE.Mesh(splitterRimGeo, brassMat!);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.y = 0.17;
      sRoot.add(rim);

      // Tier 3 True Refractive Hero Glass for the 1→3 Crystal Prism Splitter!
      const crystalMat = createRefractiveHeroGlassMaterial({
        color: '#38BDF8',
        attenuationColor: '#0284C7',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.72,
        ior: 1.62,
        thickness: 1.25,
        isSoftwareGl,
      });

      const crystal = new THREE.Mesh(splitterCrystalGeo, crystalMat);
      crystal.position.y = 0.58;
      crystal.scale.set(0.88, 1.28, 0.88);
      crystal.castShadow = !isSoftwareGl;
      sRoot.add(crystal);

      // Orbiting delicate brass gimbal ring around the crystal prism
      const gimbal = new THREE.Mesh(splitterGimbalGeo, brassMat!);
      gimbal.position.y = 0.58;
      sRoot.add(gimbal);

      const prongsGroup = new THREE.Group();
      prongsGroup.position.y = 0.2;
      sRoot.add(prongsGroup);

      const prongMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const pm = new THREE.Mesh(splitterProngGeo, crystalMat);
        prongsGroup.add(pm);
        prongMeshes.push(pm);
      }

      sRoot.visible = false;
      propsGroup.add(sRoot);
      splitterPool.push({ root: sRoot, crystal, gimbal, crystalMat, prongsGroup, prongMeshes });
    }
  };

  const ensureJumpPadPool = (count: number) => {
    while (jumpPadPool.length < count) {
      const jRoot = new THREE.Group();

      const base = new THREE.Mesh(padBaseGeo, darkMetalMat!);
      base.position.y = 0.06;
      base.receiveShadow = !isSoftwareGl;
      jRoot.add(base);

      const coilMat = new THREE.MeshStandardMaterial({
        color: '#34D399',
        emissive: '#059669',
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.65,
      });

      // 3 stacked spring coil rings that expand & bounce when triggered
      const coils: THREE.Mesh[] = [];
      for (let c = 0; c < 3; c++) {
        const ring = new THREE.Mesh(padCoilGeo, coilMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.scale.setScalar(1 - c * 0.14);
        ring.position.y = 0.14 + c * 0.095;
        jRoot.add(ring);
        coils.push(ring);
      }

      const targetMat = new THREE.MeshBasicMaterial({
        color: '#34D399',
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const targetRing = new THREE.Mesh(padTargetGeo, targetMat);
      targetRing.rotation.x = -Math.PI * 0.5;
      targetRing.position.y = 0.03;

      const targetInner = new THREE.Mesh(
        padTargetInnerGeo,
        new THREE.MeshBasicMaterial({
          color: '#6EE7B7',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      targetInner.rotation.x = -Math.PI * 0.5;
      targetInner.position.y = 0.026;

      // Beaded luminous 3D parabolic arc markers (far crisper than 1px lines)
      const arcBeadMat = new THREE.MeshBasicMaterial({
        color: '#6EE7B7',
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const arcBeads: THREE.Mesh[] = [];
      for (let b = 0; b < 11; b++) {
        const bead = new THREE.Mesh(arcBeadGeo, arcBeadMat);
        bead.visible = false;
        fxGroup.add(bead);
        arcBeads.push(bead);
      }

      jRoot.visible = false;
      targetRing.visible = false;
      targetInner.visible = false;

      propsGroup.add(jRoot);
      fxGroup.add(targetRing);
      fxGroup.add(targetInner);

      jumpPadPool.push({ root: jRoot, coils, coilMat, targetRing, targetInner, arcBeads, arcBeadMat });
    }
  };

  const ensureBeamPool = (count: number) => {
    while (beamPool.length < count) {
      const segMat = new THREE.MeshBasicMaterial({
        color: '#FBBF24',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
      });
      const segMeshes: THREE.Mesh[] = [];
      for (let s = 0; s < 4; s++) {
        const seg = new THREE.Mesh(beamSegGeo, segMat);
        seg.visible = false;
        fxGroup.add(seg);
        segMeshes.push(seg);
      }

      const pulseBead = new THREE.Mesh(arcBeadGeo, segMat);
      pulseBead.scale.setScalar(1.45);
      pulseBead.visible = false;
      fxGroup.add(pulseBead);

      const lockMat = new THREE.MeshBasicMaterial({
        color: '#34D399',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const lockRing = new THREE.Mesh(padTargetGeo, lockMat);
      lockRing.rotation.x = -Math.PI * 0.5;
      lockRing.position.y = 0.06;
      lockRing.visible = false;
      fxGroup.add(lockRing);

      beamPool.push({ segMeshes, segMat, pulseBead, lockRing, lockMat });
    }
  };

  const ensureMarblePool = (count: number) => {
    while (marblePool.length < count) {
      const sphere = new THREE.Mesh(marbleGeo, marbleMat!);
      sphere.castShadow = !isSoftwareGl;
      sphere.visible = false;
      propsGroup.add(sphere);

      const trailDots: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const dot = new THREE.Mesh(trailDotGeo, marbleTrailMat!);
        dot.visible = false;
        fxGroup.add(dot);
        trailDots.push(dot);
      }
      marblePool.push({ sphere, trailDots });
    }
  };

  const ensureJumperPool = (count: number) => {
    while (jumperPool.length < count) {
      const orb = new THREE.Mesh(jumperOrbGeo, jumperMat!);
      orb.castShadow = !isSoftwareGl;
      orb.visible = false;
      propsGroup.add(orb);

      const halo = new THREE.Mesh(
        jumperHaloGeo,
        new THREE.MeshBasicMaterial({
          color: '#A7F3D0',
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          toneMapped: false,
        })
      );
      halo.visible = false;
      fxGroup.add(halo);

      const shadow = new THREE.Mesh(jumperShadowGeo, shadowBlobMat!);
      shadow.rotation.x = -Math.PI * 0.5;
      shadow.position.y = 0.022;
      shadow.visible = false;
      fxGroup.add(shadow);

      jumperPool.push({ orb, halo, shadow });
    }
  };

  const ensureRipplePool = (count: number) => {
    while (ripplePool.length < count) {
      // Soft Gaussian-feathered radiant concentric soundwave ripple (crisp, non-hazy)
      const mat = new THREE.MeshBasicMaterial({
        map: featheredRippleTex,
        color: '#FBBF24',
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.y = 0.045;
      mesh.visible = false;
      fxGroup.add(mesh);
      ripplePool.push({ mesh, mat });
    }
  };

  const ensureParticlePool = (count: number) => {
    while (particlePool.length < count) {
      const mat = new THREE.SpriteMaterial({
        map: dotSparkTex,
        color: '#FDE047',
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      fxGroup.add(sprite);
      particlePool.push({ sprite, mat });
    }
  };

  return {
    onInit: (ctx: Arcade3DContext) => {
      isSoftwareGl = ctx.isSoftwareGl;
      root = ctx.rootGroup;

      // Procedural sprite & reusable glass/optical FX textures
      noteTexMap = {
        '♪': trackTex(createGlyphTexture('♪')),
        '♫': trackTex(createGlyphTexture('♫')),
        '✦': trackTex(createGlyphTexture('✦')),
        '★': trackTex(createGlyphTexture('★')),
      };
      dotSparkTex = trackTex(createGlyphTexture('✦'));
      sparkleTex = trackTex(createInternalSparkleTexture());
      lightPoolTex = trackTex(createSoftLightPoolTexture());
      featheredRippleTex = trackTex(createFeatheredRippleTexture());

      // Shared crafted geometries
      dominoBodyGeo = trackGeo(createBeveledDominoGeo());
      dominoInlayGeo = trackGeo(createDominoInlayGeo());
      dominoCrownGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.028, 0.44));
      dominoRidgeGeo = trackGeo(new THREE.BoxGeometry(0.268, 0.032, 0.36));
      dominoPipGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.268, 12));
      dominoShadowGeo = trackGeo(new THREE.PlaneGeometry(0.68, 0.72));
      dominoPoolGeo = trackGeo(new THREE.PlaneGeometry(1.05, 1.05));
      slotFrameGeo = trackGeo(createSlotFrameGeo());
      slotGhostGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 0.46));
      rippleGeo = trackGeo(new THREE.PlaneGeometry(2.15, 2.15));
      marbleGeo = trackGeo(new THREE.SphereGeometry(0.3, 20, 16));
      trailDotGeo = trackGeo(new THREE.SphereGeometry(0.13, 8, 8));
      jumperOrbGeo = trackGeo(new THREE.SphereGeometry(0.32, 18, 14));
      jumperHaloGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.035, 8, 24));
      jumperShadowGeo = trackGeo(new THREE.CircleGeometry(0.38, 18));

      defBaseOuterGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.56, 0.13, 24));
      defDialRingGeo = trackGeo(new THREE.TorusGeometry(0.49, 0.035, 8, 28));
      defPostGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.26, 10));
      defBarGeo = trackGeo(createBeveledPaddleGeo());
      defStripGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.085, 0.216));
      defCapGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.34, 14));
      defHaloGeo = trackGeo(new THREE.RingGeometry(0.92, 1.12, 32));

      launcherBaseGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.64, 0.28, 24));
      launcherBarrelGeo = trackGeo(createCannonBarrelGeo());
      launcherCheekGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.3, 0.08));
      launcherCoreGeo = trackGeo(new THREE.SphereGeometry(0.21, 16, 12));

      bellBaseGeo = trackGeo(new THREE.CylinderGeometry(0.64, 0.72, 0.12, 28));
      bellCollarGeo = trackGeo(new THREE.TorusGeometry(0.61, 0.04, 10, 28));
      bellDomeGeo = trackGeo(createAcousticBellGeo());
      bellKnobGeo = trackGeo(new THREE.SphereGeometry(0.11, 14, 10));
      bellShockGeo = trackGeo(new THREE.RingGeometry(0.76, 0.94, 32));

      splitterBaseGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.62, 0.17, 8));
      splitterRimGeo = trackGeo(new THREE.TorusGeometry(0.53, 0.035, 8, 8));
      splitterCrystalGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 0));
      splitterGimbalGeo = trackGeo(new THREE.TorusGeometry(0.45, 0.025, 8, 24));
      splitterProngGeo = trackGeo(createSplitterProngGeo());

      padBaseGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.68, 0.12, 28));
      padCoilGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.052, 10, 28));
      padTargetGeo = trackGeo(new THREE.RingGeometry(0.44, 0.58, 28));
      padTargetInnerGeo = trackGeo(new THREE.CircleGeometry(0.36, 24));
      arcBeadGeo = trackGeo(new THREE.SphereGeometry(0.095, 10, 8));
      beamSegGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1.0, 8));

      // Shared PBR materials
      brassMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#F59E0B',
          roughness: 0.18,
          metalness: 0.92,
          envMapIntensity: 1.15,
        })
      );
      brushedBronzeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#D97706',
          roughness: 0.28,
          metalness: 0.86,
        })
      );
      darkMetalMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#1E293B',
          roughness: 0.36,
          metalness: 0.74,
        })
      );
      pipMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFFBEB',
          emissive: '#FFFBEB',
          emissiveIntensity: 0.42,
          roughness: 0.16,
          metalness: 0.08,
        })
      );
      dividerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FEF3C7',
          emissive: '#FDE68A',
          emissiveIntensity: 0.32,
          roughness: 0.2,
          metalness: 0.62,
        })
      );
      marbleMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FEF08A',
          roughness: 0.06,
          metalness: 0.96,
          emissive: '#D97706',
          emissiveIntensity: 0.34,
          envMapIntensity: 1.25,
        })
      );
      marbleTrailMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FBBF24',
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      jumperMat = trackMat(
        createLuminousGlassMaterial({
          color: '#34D399',
          emissive: '#10B981',
          emissiveIntensity: 1.05,
          opacity: 0.88,
          fresnelColor: '#A7F3D0',
          fresnelStrength: 1.35,
          isSoftwareGl,
        })
      );
      shadowBlobMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#000000',
          transparent: true,
          opacity: isSoftwareGl ? 0.32 : 0.18,
          depthWrite: false,
        })
      );

      // Subtle architectural studio desk surface grounding the game box
      deskMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#090B10',
          roughness: 0.86,
          metalness: 0.06,
        })
      );
      const studioDesk = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(110, 90)), deskMat);
      studioDesk.rotation.x = -Math.PI * 0.5;
      studioDesk.position.y = -0.92;
      studioDesk.receiveShadow = !isSoftwareGl;
      root.add(studioDesk);

      // Crafted Acoustic Soundboard Tabletop
      surfaceMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.68,
          metalness: 0.04,
          envMapIntensity: 0.18,
        })
      );
      const boardSurface = new THREE.Mesh(
        trackGeo(
          new THREE.BoxGeometry(
            BOARD_WORLD_W - PLAY_INSET * 0.9,
            0.38,
            BOARD_WORLD_D - PLAY_INSET * 0.9
          )
        ),
        surfaceMat
      );
      boardSurface.position.set(0, -0.19, 0);
      boardSurface.receiveShadow = !isSoftwareGl;
      root.add(boardSurface);

      // Stepped dark plinth apron beneath the acoustic cabinet
      const underBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(BOARD_WORLD_W + 0.72, 0.58, BOARD_WORLD_D + 0.72)),
        darkMetalMat
      );
      underBase.position.set(0, -0.62, 0);
      underBase.receiveShadow = !isSoftwareGl;
      root.add(underBase);

      // Sculpted Two-Tier Hardwood / Anodized Bevel Cabinet Frame
      frameMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.34,
          metalness: 0.16,
        })
      );
      frameTrimMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#F59E0B',
          roughness: 0.24,
          metalness: 0.78,
        })
      );

      const railThick = 0.96;
      const railH = 0.58;
      const railGeoH = trackGeo(
        new THREE.BoxGeometry(BOARD_WORLD_W + railThick * 1.15, railH, railThick)
      );
      const railGeoV = trackGeo(
        new THREE.BoxGeometry(railThick, railH, BOARD_WORLD_D - railThick * 0.85)
      );

      const topRail = new THREE.Mesh(railGeoH, frameMat);
      topRail.position.set(0, 0.05, -BOARD_WORLD_D * 0.5);
      topRail.castShadow = !isSoftwareGl;
      topRail.receiveShadow = !isSoftwareGl;
      root.add(topRail);

      const botRail = new THREE.Mesh(railGeoH, frameMat);
      botRail.position.set(0, 0.05, BOARD_WORLD_D * 0.5);
      botRail.castShadow = !isSoftwareGl;
      botRail.receiveShadow = !isSoftwareGl;
      root.add(botRail);

      const leftRail = new THREE.Mesh(railGeoV, frameMat);
      leftRail.position.set(-BOARD_WORLD_W * 0.5, 0.05, 0);
      leftRail.castShadow = !isSoftwareGl;
      leftRail.receiveShadow = !isSoftwareGl;
      root.add(leftRail);

      const rightRail = new THREE.Mesh(railGeoV, frameMat);
      rightRail.position.set(BOARD_WORLD_W * 0.5, 0.05, 0);
      rightRail.castShadow = !isSoftwareGl;
      rightRail.receiveShadow = !isSoftwareGl;
      root.add(rightRail);

      // Inner recessed brass lip framing the play surface
      const lipGeoH = trackGeo(new THREE.BoxGeometry(BOARD_WORLD_W - 0.8, 0.08, 0.12));
      const lipGeoV = trackGeo(new THREE.BoxGeometry(0.12, 0.08, BOARD_WORLD_D - 0.8));
      const lipTop = new THREE.Mesh(lipGeoH, frameTrimMat);
      lipTop.position.set(0, 0.06, -BOARD_WORLD_D * 0.5 + 0.5);
      root.add(lipTop);
      const lipBot = new THREE.Mesh(lipGeoH, frameTrimMat);
      lipBot.position.set(0, 0.06, BOARD_WORLD_D * 0.5 - 0.5);
      root.add(lipBot);
      const lipL = new THREE.Mesh(lipGeoV, frameTrimMat);
      lipL.position.set(-BOARD_WORLD_W * 0.5 + 0.5, 0.06, 0);
      root.add(lipL);
      const lipR = new THREE.Mesh(lipGeoV, frameTrimMat);
      lipR.position.set(BOARD_WORLD_W * 0.5 - 0.5, 0.06, 0);
      root.add(lipR);

      // Ornate top brass inlay strip + 4 corner brass plates with machined rivets
      const trimGeoH = trackGeo(new THREE.BoxGeometry(BOARD_WORLD_W + 0.12, 0.045, 0.085));
      const trimGeoV = trackGeo(new THREE.BoxGeometry(0.085, 0.045, BOARD_WORLD_D + 0.12));
      const tTop = new THREE.Mesh(trimGeoH, frameTrimMat);
      tTop.position.set(0, 0.35, -BOARD_WORLD_D * 0.5);
      root.add(tTop);
      const tBot = new THREE.Mesh(trimGeoH, frameTrimMat);
      tBot.position.set(0, 0.35, BOARD_WORLD_D * 0.5);
      root.add(tBot);
      const tLeft = new THREE.Mesh(trimGeoV, frameTrimMat);
      tLeft.position.set(-BOARD_WORLD_W * 0.5, 0.35, 0);
      root.add(tLeft);
      const tRight = new THREE.Mesh(trimGeoV, frameTrimMat);
      tRight.position.set(BOARD_WORLD_W * 0.5, 0.35, 0);
      root.add(tRight);

      const cornerGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.65, 1.12));
      const rivetGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10));
      const corners: [number, number][] = [
        [-BOARD_WORLD_W * 0.5, -BOARD_WORLD_D * 0.5],
        [BOARD_WORLD_W * 0.5, -BOARD_WORLD_D * 0.5],
        [-BOARD_WORLD_W * 0.5, BOARD_WORLD_D * 0.5],
        [BOARD_WORLD_W * 0.5, BOARD_WORLD_D * 0.5],
      ];
      for (const [cx, cz] of corners) {
        const cap = new THREE.Mesh(cornerGeo, brassMat);
        cap.position.set(cx, 0.07, cz);
        cap.castShadow = !isSoftwareGl;
        root.add(cap);
        for (const [ox, oz] of [
          [-0.32, -0.32],
          [0.32, -0.32],
          [-0.32, 0.32],
          [0.32, 0.32],
        ]) {
          const rivet = new THREE.Mesh(rivetGeo, brushedBronzeMat);
          rivet.position.set(cx + ox, 0.41, cz + oz);
          root.add(rivet);
        }
      }

      // Submerged 8x9 Illuminated Pixel-Art Mosaic Floor Grid
      mosaicGroup = new THREE.Group();
      root.add(mosaicGroup);
      const cellGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.032, 0.92));
      const cols = 9;
      const rows = 8;
      const cellStep = 1.06;
      const startX = -((cols - 1) * cellStep) * 0.5;
      const startZ = -((rows - 1) * cellStep) * 0.5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const mat = new THREE.MeshStandardMaterial({
            color: '#F59E0B',
            emissive: '#F59E0B',
            emissiveIntensity: 0.08,
            transparent: true,
            opacity: 0.08,
            roughness: 0.22,
            metalness: 0.12,
          });
          const mesh = new THREE.Mesh(cellGeo, mat);
          mesh.position.set(startX + c * cellStep, 0.012, startZ + r * cellStep);
          mesh.visible = false;
          mosaicGroup.add(mesh);
          mosaicCells.push({ mesh, mat, row: r, col: c });
        }
      }

      // Layer groups
      dominoGroup = new THREE.Group();
      propsGroup = new THREE.Group();
      fxGroup = new THREE.Group();
      root.add(dominoGroup);
      root.add(propsGroup);
      root.add(fxGroup);

      // Starter domino double beacon ring + floating "⚡ SPARK" badge
      const starterMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FDE047',
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      starterHalo = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.56, 0.72, 32)), starterMat);
      starterHalo.rotation.x = -Math.PI * 0.5;
      starterHalo.position.y = 0.048;
      starterHalo.visible = false;
      fxGroup.add(starterHalo);

      const starterInnerMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#F59E0B',
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      starterInnerHalo = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.55, 28)),
        starterInnerMat
      );
      starterInnerHalo.rotation.x = -Math.PI * 0.5;
      starterInnerHalo.position.y = 0.032;
      starterInnerHalo.visible = false;
      fxGroup.add(starterInnerHalo);

      const badgeTex = trackTex(createStartBadgeTexture());
      const badgeMat = trackMat(
        new THREE.SpriteMaterial({
          map: badgeTex,
          transparent: true,
          depthWrite: false,
        })
      );
      starterBadge = new THREE.Sprite(badgeMat);
      starterBadge.scale.set(1.85, 0.7, 1);
      starterBadge.visible = false;
      fxGroup.add(starterBadge);

      // Cursor ghost domino preview (using real beveled domino shape!)
      ghostDomino = new THREE.Group();
      ghostMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FACC15',
          emissive: '#F59E0B',
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.62,
          roughness: 0.18,
          depthWrite: false,
        })
      );
      const ghostBody = new THREE.Mesh(dominoBodyGeo, ghostMat);
      ghostBody.position.y = 0.515;
      ghostDomino.add(ghostBody);
      ghostDomino.visible = false;
      fxGroup.add(ghostDomino);

      // Partial stop indicator ring
      const partialMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FB7185',
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      partialRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.62, 0.82, 32)), partialMat);
      partialRing.rotation.x = -Math.PI * 0.5;
      partialRing.position.y = 0.06;
      partialRing.visible = false;
      fxGroup.add(partialRing);

      applyTheme(ctx, deps.getThemeId());
    },

    onFrame: (ctx: Arcade3DContext, dt: number) => {
      const s = deps.getSim();
      const themeId = deps.getThemeId();
      if (themeId !== lastThemeId) {
        applyTheme(ctx, themeId);
      }

      const theme = getDominoTheme(themeId);
      const style = THEME_STYLES[themeId];
      const level = s.level;

      // 1. Update Blooming Pixel-Art Mosaic Floor
      const art = PIXEL_ART_LIBRARY[level.pixelArt];
      const artNeedsColors = level.pixelArt !== lastPixelArtId;
      if (artNeedsColors) {
        lastPixelArtId = level.pixelArt;
      }
      const rev = Math.max(0, Math.min(1, s.revealAmount));
      for (const cell of mosaicCells) {
        const ch = art?.grid[cell.row]?.[cell.col] ?? '.';
        if (ch === '.' || s.mode === 'SANDBOX') {
          cell.mesh.visible = false;
          continue;
        }
        cell.mesh.visible = true;
        if (artNeedsColors) {
          const hex = art.colors[ch as '1' | '2' | '3'];
          cell.mat.color.set(hex);
          cell.mat.emissive.set(hex);
        }
        const wave = Math.sin(s.elapsed * 2.6 + (cell.row + cell.col) * 0.45) * 0.05;
        cell.mat.opacity = 0.08 + rev * 0.72;
        cell.mat.emissiveIntensity = 0.05 + rev * (0.44 + wave + s.beatPulse * 0.18);
        cell.mesh.position.y = 0.012 + rev * 0.024;
      }

      // 2. Sync Beveled Composite 3D Dominoes
      const dominoes = level.dominoes;
      ensureDominoPool(dominoes.length);
      let starterFound: DominoPiece | null = null;
      const feverIdx = Math.floor(s.elapsed * 5.2);
      const feverFrac = (s.elapsed * 5.2) % 1;

      for (let i = 0; i < dominoPool.length; i++) {
        const rig = dominoPool[i];
        if (i >= dominoes.length) {
          rig.root.visible = false;
          continue;
        }
        const d = dominoes[i];
        rig.root.visible = true;

        const wx = boardToWorldX(d.x);
        const wz = boardToWorldZ(d.y);
        const dir = d.falling || d.fall > 0.01 ? d.fallAngle : d.angle;

        rig.root.position.set(wx, 0, wz);
        rig.root.rotation.y = -dir;
        rig.tilt.rotation.z = -d.fall * 1.44;

        rig.contactShadow.scale.set(1 + d.fall * 0.95, 1, 1);
        rig.contactShadow.position.x = 0.05 + d.fall * 0.36;

        const pal = theme.tiles[d.color];
        const fresnelUniforms = rig.bodyMat.userData?.fresnelUniforms as
          | { uFresnelColor: { value: THREE.Color }; uFresnelStrength: { value: number } }
          | undefined;

        if (d.isFever) {
          const cA = RAINBOW_COLORS[feverIdx % RAINBOW_COLORS.length];
          const cB = RAINBOW_COLORS[(feverIdx + 1) % RAINBOW_COLORS.length];
          rig.bodyMat.color.copy(cA).lerp(cB, feverFrac);
          rig.bodyMat.emissive.copy(rig.bodyMat.color);
          rig.bodyMat.emissiveIntensity = 0.56 + Math.sin(s.elapsed * 8) * 0.14;
          if (fresnelUniforms) {
            fresnelUniforms.uFresnelColor.value.set('#FFFFFF');
            fresnelUniforms.uFresnelStrength.value = 0.72;
          }
          rig.inlayMat.color.set('#3B0764');
          rig.inlayMat.emissive.copy(rig.bodyMat.color);
          rig.inlayMat.emissiveIntensity = 0.24;
          rig.crownMat.color.set('#FFFFFF');
          rig.crownMat.emissive.set('#F472B6');
          rig.crownMat.emissiveIntensity = 0.52;
          rig.lightPoolMat.color.copy(rig.bodyMat.color);
          rig.lightPoolMat.opacity = 0.16 + Math.sin(s.elapsed * 8) * 0.04;
          rig.lightPool.scale.setScalar(1.05);
        } else {
          rig.bodyMat.color.set(d.falling ? pal.top : pal.face);
          rig.bodyMat.emissive.set(pal.face);
          const baseGlow = style.emissiveStrength * 0.95;
          rig.bodyMat.emissiveIntensity = d.falling
            ? baseGlow + 0.34
            : d.isStarter && s.phase === 'PREP'
              ? baseGlow + 0.24 + Math.sin(s.elapsed * 6) * 0.12
              : baseGlow;
          if (fresnelUniforms) {
            fresnelUniforms.uFresnelColor.value.set(pal.top);
            fresnelUniforms.uFresnelStrength.value = d.falling ? 0.72 : 0.42;
          }
          rig.inlayMat.color.set(d.falling ? pal.face : pal.side);
          rig.inlayMat.emissive.set(pal.face);
          rig.inlayMat.emissiveIntensity = d.falling ? 0.26 : 0.1;
          rig.crownMat.color.set(pal.top);
          rig.crownMat.emissive.set(pal.top);
          rig.crownMat.emissiveIntensity = d.falling
            ? 0.48
            : d.playerPlaced
              ? 0.3
              : 0.18;

          // Subtle, localized light pool directly beneath each domino (no multi-tile washout!)
          rig.lightPoolMat.color.set(pal.face);
          rig.lightPoolMat.opacity = d.falling
            ? 0.16
            : d.isStarter && s.phase === 'PREP'
              ? 0.16 + Math.sin(s.elapsed * 6) * 0.05
              : 0.06;
          rig.lightPool.position.set(d.fall * 0.32, 0.022, 0);
          rig.lightPool.scale.set(1 + d.fall * 0.35, 1 + d.fall * 0.18, 1);
        }

        if (d.isStarter && !d.falling && s.phase === 'PREP') {
          starterFound = d;
        }
      }

      // Starter Beacon Halo & Floating "⚡ SPARK" Badge
      if (starterHalo && starterInnerHalo && starterBadge) {
        if (starterFound) {
          const sx = boardToWorldX(starterFound.x);
          const sz = boardToWorldZ(starterFound.y);
          starterHalo.visible = true;
          starterHalo.position.set(sx, 0.048, sz);
          const pulse = 1 + Math.sin(s.elapsed * 5.2) * 0.14;
          starterHalo.scale.set(pulse, pulse, 1);

          starterInnerHalo.visible = true;
          starterInnerHalo.position.set(sx, 0.032, sz);

          starterBadge.visible = true;
          starterBadge.position.set(sx, 1.72 + Math.sin(s.elapsed * 4.5) * 0.1, sz);
        } else {
          starterHalo.visible = false;
          starterInnerHalo.visible = false;
          starterBadge.visible = false;
        }
      }

      // 3. Bridge Hint Slots during PREP
      const showSlots = s.phase === 'PREP' && s.mode !== 'SANDBOX';
      ensureSlotPool(showSlots ? s.slots.length : 0);
      for (let i = 0; i < slotPool.length; i++) {
        const rig = slotPool[i];
        if (!showSlots || i >= s.slots.length) {
          rig.root.visible = false;
          continue;
        }
        const sl = s.slots[i];
        const covered = dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 18);
        if (covered) {
          rig.root.visible = false;
          continue;
        }
        rig.root.visible = true;
        rig.root.position.set(boardToWorldX(sl.x), 0, boardToWorldZ(sl.y));
        rig.root.rotation.y = -sl.angle;
        const breathe = 0.5 + Math.sin(s.elapsed * 4.5 + i * 0.55) * 0.25;
        rig.frameMat.opacity = 0.48 + breathe * 0.42;
        rig.ghostMat.opacity = 0.08 + breathe * 0.12;
      }

      // 4. Cursor Ghost Domino Preview
      if (ghostDomino && ghostMat) {
        const sbTool = deps.getSandboxTool();
        const showGhost =
          s.phase === 'PREP' &&
          s.pointerBoard &&
          !s.draggingDeflectorId &&
          !s.hoveredDeflectorId &&
          (s.mode !== 'SANDBOX' || sbTool === 'DRAW' || sbTool === 'FEVER');

        const placedCount = dominoes.filter((d) => d.playerPlaced).length;
        if (showGhost && s.pointerBoard && placedCount < level.bridgeBudget) {
          const snap =
            s.mode !== 'SANDBOX'
              ? deps.findNearestEmptySlot(s.pointerBoard.x, s.pointerBoard.y, 44)
              : null;
          const gx = snap ? snap.x : s.pointerBoard.x;
          const gy = snap ? snap.y : s.pointerBoard.y;
          const ga = snap ? snap.angle : 0;
          if (gx > 58 && gx < BOARD_W - 58 && gy > 58 && gy < BOARD_H - 58) {
            ghostDomino.visible = true;
            ghostDomino.position.set(boardToWorldX(gx), 0.04, boardToWorldZ(gy));
            ghostDomino.rotation.y = -ga;
            const isFeverTool = s.mode === 'SANDBOX' && sbTool === 'FEVER';
            ghostMat.color.set(isFeverTool ? '#F472B6' : '#FACC15');
            ghostMat.emissive.set(isFeverTool ? '#EC4899' : '#F59E0B');
            ghostMat.opacity = snap ? 0.8 : 0.45;
          } else {
            ghostDomino.visible = false;
          }
        } else {
          ghostDomino.visible = false;
        }
      }

      // 5. Partial Stop Ring
      if (partialRing) {
        if (s.phase === 'PARTIAL' && s.lastFallenPt) {
          partialRing.visible = true;
          partialRing.position.set(
            boardToWorldX(s.lastFallenPt.x),
            0.06,
            boardToWorldZ(s.lastFallenPt.y)
          );
          const pScale = 1 + Math.sin(s.elapsed * 6) * 0.16;
          partialRing.scale.set(pScale, pScale, 1);
        } else {
          partialRing.visible = false;
        }
      }

      // 6. Sculpted Brass Deflectors
      ensureDeflectorPool(level.deflectors.length);
      for (let i = 0; i < deflectorPool.length; i++) {
        const rig = deflectorPool[i];
        if (i >= level.deflectors.length) {
          rig.root.visible = false;
          continue;
        }
        const df = level.deflectors[i];
        rig.root.visible = true;
        rig.root.position.set(boardToWorldX(df.x), 0, boardToWorldZ(df.y));
        rig.rotGroup.rotation.y = -df.angle;

        const barLen = Math.max(0.7, df.length * DOMINO_WORLD_SCALE);
        rig.barMesh.scale.set(barLen, 1, 1);
        rig.stripMesh.scale.set(barLen, 1, 1);
        rig.capL.position.x = -barLen * 0.46;
        rig.capR.position.x = barLen * 0.46;

        const active = s.draggingDeflectorId === df.id || s.hoveredDeflectorId === df.id;
        rig.barMat.emissiveIntensity = 0.14 + df.pulse * 0.72 + (active ? 0.35 : 0);
        rig.stripMat.color.set(active ? '#6EE7B7' : '#FEF08A');
        rig.stripMat.emissive.set(active ? '#10B981' : '#F59E0B');
        rig.stripMat.emissiveIntensity = active ? 1.15 : 0.55 + df.pulse * 0.9;

        rig.haloMesh.visible = s.phase === 'PREP' && (df.rotatable || s.mode === 'SANDBOX');
        rig.haloMat.color.set(active ? '#34D399' : '#FDE047');
        rig.haloMat.opacity = active ? 0.88 : 0.36 + Math.sin(s.elapsed * 4 + i) * 0.14;
      }

      // 7. Marble Launchers & Volumetric 3D Laser Sight-Lines
      ensureLauncherPool(level.launchers.length);
      ensureBeamPool(level.launchers.length);
      for (let i = 0; i < launcherPool.length; i++) {
        const rig = launcherPool[i];
        const beam = beamPool[i];
        if (i >= level.launchers.length) {
          rig.root.visible = false;
          if (beam) {
            for (const seg of beam.segMeshes) seg.visible = false;
            beam.pulseBead.visible = false;
            beam.lockRing.visible = false;
          }
          continue;
        }
        const l = level.launchers[i];
        rig.root.visible = true;
        rig.root.position.set(boardToWorldX(l.x), 0, boardToWorldZ(l.y));
        rig.barrelGroup.rotation.y = -l.angle;
        rig.coreMat.emissiveIntensity =
          0.85 + l.pulse * 1.2 + (l.autoStart ? Math.sin(s.elapsed * 6) * 0.25 : 0);

        rig.startRing.visible = Boolean(l.autoStart && !l.triggered && s.phase === 'PREP');
        if (rig.startRing.visible) {
          const rs = 0.85 + Math.sin(s.elapsed * 5) * 0.1;
          rig.startRing.scale.set(rs, rs, 1);
        }

        if (beam) {
          if (s.phase === 'PREP' && level.deflectors.length > 0) {
            const trace = deps.traceBeam(level, i);
            // Simplify polyline to key vertices (start, bounce corner(s), end)
            const keyPts: { x: number; y: number }[] = [];
            if (trace.pts.length >= 2) {
              keyPts.push(trace.pts[0]);
              for (let k = 1; k < trace.pts.length - 1; k++) {
                const prev = trace.pts[k - 1];
                const cur = trace.pts[k];
                const next = trace.pts[k + 1];
                const v1x = cur.x - prev.x;
                const v1y = cur.y - prev.y;
                const v2x = next.x - cur.x;
                const v2y = next.y - cur.y;
                const len1 = Math.hypot(v1x, v1y);
                const len2 = Math.hypot(v2x, v2y);
                if (len1 > 1e-3 && len2 > 1e-3) {
                  const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
                  if (dot < 0.96) {
                    keyPts.push(cur);
                  }
                }
              }
              keyPts.push(trace.pts[trace.pts.length - 1]);
            }

            const locked = Boolean(trace.hitTarget);
            beam.segMat.color.set(locked ? '#34D399' : '#FBBF24');
            beam.segMat.opacity = locked ? 0.88 : 0.65;

            let totalLen = 0;
            const segLens: number[] = [];
            for (let sIdx = 0; sIdx < beam.segMeshes.length; sIdx++) {
              const segMesh = beam.segMeshes[sIdx];
              if (sIdx + 1 >= keyPts.length) {
                segMesh.visible = false;
                continue;
              }
              const p0 = keyPts[sIdx];
              const p1 = keyPts[sIdx + 1];
              tmpStart.set(boardToWorldX(p0.x), 0.34, boardToWorldZ(p0.y));
              tmpEnd.set(boardToWorldX(p1.x), 0.34, boardToWorldZ(p1.y));
              tmpDir.subVectors(tmpEnd, tmpStart);
              const len = tmpDir.length();
              if (len < 0.05) {
                segMesh.visible = false;
                continue;
              }
              totalLen += len;
              segLens.push(len);

              tmpMid.addVectors(tmpStart, tmpEnd).multiplyScalar(0.5);
              segMesh.position.copy(tmpMid);
              segMesh.scale.set(locked ? 1.25 : 0.95, len, locked ? 1.25 : 0.95);
              segMesh.quaternion.setFromUnitVectors(upAxis, tmpDir.normalize());
              segMesh.visible = true;
            }

            // Animated traveling laser bead along the sightline
            if (totalLen > 0.2 && keyPts.length >= 2) {
              let distTarget = ((s.elapsed * 8.5) % 1) * totalLen;
              beam.pulseBead.visible = true;
              for (let sIdx = 0; sIdx < segLens.length; sIdx++) {
                if (distTarget <= segLens[sIdx] || sIdx === segLens.length - 1) {
                  const frac = Math.max(0, Math.min(1, distTarget / Math.max(0.01, segLens[sIdx])));
                  const p0 = keyPts[sIdx];
                  const p1 = keyPts[sIdx + 1];
                  beam.pulseBead.position.set(
                    boardToWorldX(p0.x + (p1.x - p0.x) * frac),
                    0.34,
                    boardToWorldZ(p0.y + (p1.y - p0.y) * frac)
                  );
                  break;
                }
                distTarget -= segLens[sIdx];
              }
            } else {
              beam.pulseBead.visible = false;
            }

            if (trace.hitTarget) {
              beam.lockRing.visible = true;
              beam.lockRing.position.set(
                boardToWorldX(trace.hitTarget.x),
                0.06,
                boardToWorldZ(trace.hitTarget.y)
              );
              const ls = 1 + Math.sin(s.elapsed * 7) * 0.15;
              beam.lockRing.scale.set(ls, ls, 1);
            } else {
              beam.lockRing.visible = false;
            }
          } else {
            for (const seg of beam.segMeshes) seg.visible = false;
            beam.pulseBead.visible = false;
            beam.lockRing.visible = false;
          }
        }
      }

      // 8. Lathe-Turned Acoustic Chime Bells
      ensureBellPool(level.bells.length);
      for (let i = 0; i < bellPool.length; i++) {
        const rig = bellPool[i];
        if (i >= level.bells.length) {
          rig.root.visible = false;
          continue;
        }
        const b = level.bells[i];
        rig.root.visible = true;
        rig.root.position.set(boardToWorldX(b.x), 0, boardToWorldZ(b.y));
        const rScale = Math.max(0.72, (b.r * DOMINO_WORLD_SCALE) / 0.58);
        rig.root.scale.set(rScale, rScale, rScale);

        rig.domeGroup.position.y = 0.12 + b.pulse * 0.14;
        rig.domeGroup.rotation.z = Math.sin(s.elapsed * 34) * b.pulse * 0.14;
        rig.domeMat.color.set(b.rung ? '#FDE047' : '#2DD4BF');
        rig.domeMat.emissive.set(b.rung ? '#F59E0B' : '#0F766E');
        rig.domeMat.emissiveIntensity = b.rung ? 0.55 + b.pulse * 0.9 : 0.2 + b.pulse * 0.45;

        if (b.pulse > 0.02) {
          rig.ringMesh.visible = true;
          const sc = 1 + (1 - b.pulse) * 2.3;
          rig.ringMesh.scale.set(sc, sc, 1);
          rig.ringMat.opacity = b.pulse * 0.85;
        } else {
          rig.ringMesh.visible = false;
        }
      }

      // 9. Multi-Part Crystal Prism 1->3 Splitters
      ensureSplitterPool(level.splitters.length);
      for (let i = 0; i < splitterPool.length; i++) {
        const rig = splitterPool[i];
        if (i >= level.splitters.length) {
          rig.root.visible = false;
          continue;
        }
        const sp = level.splitters[i];
        rig.root.visible = true;
        rig.root.position.set(boardToWorldX(sp.x), 0, boardToWorldZ(sp.y));
        rig.crystal.rotation.y = s.elapsed * (sp.triggered ? 4.4 : 1.5) + i;
        rig.crystal.position.y = 0.58 + Math.sin(s.elapsed * 3.2 + i) * 0.06 + sp.pulse * 0.22;
        rig.gimbal.rotation.x = s.elapsed * 1.6 + i;
        rig.gimbal.rotation.y = -s.elapsed * 1.1;
        rig.crystalMat.emissiveIntensity = 0.55 + sp.pulse * 1.2 + (sp.triggered ? 0.35 : 0);

        for (let p = 0; p < rig.prongMeshes.length; p++) {
          const pm = rig.prongMeshes[p];
          const ang = sp.angles[p];
          if (ang === undefined) {
            pm.visible = false;
            continue;
          }
          pm.visible = true;
          pm.rotation.y = -ang;
        }
      }

      // 10. 3-Tier Helical Spring Jump Pads & Beaded 3D Parabolic Arcs
      ensureJumpPadPool(level.jumpPads.length);
      for (let i = 0; i < jumpPadPool.length; i++) {
        const rig = jumpPadPool[i];
        if (i >= level.jumpPads.length) {
          rig.root.visible = false;
          rig.targetRing.visible = false;
          rig.targetInner.visible = false;
          for (const b of rig.arcBeads) b.visible = false;
          continue;
        }
        const jp = level.jumpPads[i];
        const sx = boardToWorldX(jp.x);
        const sz = boardToWorldZ(jp.y);
        const tx = boardToWorldX(jp.targetX);
        const tz = boardToWorldZ(jp.targetY);

        rig.root.visible = true;
        rig.root.position.set(sx, 0, sz);
        for (let c = 0; c < rig.coils.length; c++) {
          const lift = (c + 1) * (0.095 + jp.pulse * 0.11 + Math.sin(s.elapsed * 5 + i) * 0.015);
          rig.coils[c].position.y = 0.08 + lift;
        }
        rig.coilMat.emissiveIntensity = 0.52 + jp.pulse * 1.2;

        rig.targetRing.visible = true;
        rig.targetRing.position.set(tx, 0.032, tz);
        const tPulse = 1 + Math.sin(s.elapsed * 4.5 + i) * 0.08;
        rig.targetRing.scale.set(tPulse, tPulse, 1);

        rig.targetInner.visible = true;
        rig.targetInner.position.set(tx, 0.026, tz);

        const showArc = s.phase === 'PREP' || jp.pulse > 0.05;
        const beadCount = rig.arcBeads.length;
        for (let k = 0; k < beadCount; k++) {
          const bead = rig.arcBeads[k];
          if (!showArc) {
            bead.visible = false;
            continue;
          }
          // Gently march beads along the parabolic arc so trajectory direction is unmistakable!
          const t = ((k / beadCount) + (s.elapsed * 0.32) % (1 / beadCount)) % 1;
          bead.visible = true;
          bead.position.set(
            sx + (tx - sx) * t,
            0.25 + Math.sin(t * Math.PI) * 3.65,
            sz + (tz - sz) * t
          );
          const bs = 0.75 + Math.sin(t * Math.PI) * 0.55;
          bead.scale.setScalar(bs);
        }
      }

      // 11. Active Rolling Golden Marbles
      const activeMarbles = s.marbles.filter((m) => m.active);
      ensureMarblePool(activeMarbles.length);
      for (let i = 0; i < marblePool.length; i++) {
        const rig = marblePool[i];
        if (i >= activeMarbles.length) {
          rig.sphere.visible = false;
          for (const d of rig.trailDots) d.visible = false;
          continue;
        }
        const m = activeMarbles[i];
        rig.sphere.visible = true;
        rig.sphere.position.set(boardToWorldX(m.x), 0.3, boardToWorldZ(m.y));
        rig.sphere.rotation.x += m.vy * dt * 0.022;
        rig.sphere.rotation.z -= m.vx * dt * 0.022;

        const tLen = m.trail.length;
        for (let k = 0; k < rig.trailDots.length; k++) {
          const dot = rig.trailDots[k];
          const srcIdx = tLen - 1 - k * 2;
          if (srcIdx < 0 || !m.trail[srcIdx]) {
            dot.visible = false;
            continue;
          }
          const tp = m.trail[srcIdx];
          dot.visible = true;
          dot.position.set(boardToWorldX(tp.x), 0.24, boardToWorldZ(tp.y));
          dot.scale.setScalar(Math.max(0.22, 1 - k / rig.trailDots.length));
        }
      }

      // 12. True 3D Airborne Parabolic Spring Jumpers with Spinning Halo
      const activeJumpers = s.jumpers.filter((j) => !j.landed);
      ensureJumperPool(activeJumpers.length);
      for (let i = 0; i < jumperPool.length; i++) {
        const rig = jumperPool[i];
        if (i >= activeJumpers.length) {
          rig.orb.visible = false;
          rig.halo.visible = false;
          rig.shadow.visible = false;
          continue;
        }
        const j = activeJumpers[i];
        const t = j.progress;
        const gx = boardToWorldX(j.startX + (j.targetX - j.startX) * t);
        const gz = boardToWorldZ(j.startY + (j.targetY - j.startY) * t);
        const arcY = 0.36 + Math.sin(t * Math.PI) * 3.85;

        rig.orb.visible = true;
        rig.orb.position.set(gx, arcY, gz);
        rig.orb.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.28);

        rig.halo.visible = true;
        rig.halo.position.set(gx, arcY, gz);
        rig.halo.rotation.x = s.elapsed * 6;
        rig.halo.rotation.y = s.elapsed * 4.5;

        rig.shadow.visible = true;
        rig.shadow.position.set(gx, 0.022, gz);
        rig.shadow.scale.setScalar(Math.max(0.35, 1.15 - Math.sin(t * Math.PI) * 0.65));
      }

      // 13. Expanding Acoustic Sound Ripples
      const maxRipples = Math.min(28, s.ripples.length);
      ensureRipplePool(maxRipples);
      for (let i = 0; i < ripplePool.length; i++) {
        const rig = ripplePool[i];
        if (i >= maxRipples) {
          rig.mesh.visible = false;
          continue;
        }
        const rp = s.ripples[i];
        rig.mesh.visible = true;
        rig.mesh.position.set(boardToWorldX(rp.x), 0.042, boardToWorldZ(rp.y));
        const sc = Math.max(0.2, rp.r * DOMINO_WORLD_SCALE);
        rig.mesh.scale.set(sc, sc, 1);
        rig.mat.color.set(rp.color);
        rig.mat.opacity = Math.max(0, Math.min(0.88, rp.life * 0.76));
      }

      // 14. Glowing Musical Note & Spark Sprites Floating Off Dominoes
      const maxParts = Math.min(64, s.particles.length);
      ensureParticlePool(maxParts);
      for (let i = 0; i < particlePool.length; i++) {
        const rig = particlePool[i];
        if (i >= maxParts) {
          rig.sprite.visible = false;
          continue;
        }
        const p = s.particles[i];
        rig.sprite.visible = true;
        const riseY = 0.55 + Math.max(0, 1.35 - p.life) * 2.4;
        rig.sprite.position.set(boardToWorldX(p.x), riseY, boardToWorldZ(p.y));
        const desiredTex = p.glyph && noteTexMap[p.glyph] ? noteTexMap[p.glyph] : dotSparkTex;
        if (rig.mat.map !== desiredTex) {
          rig.mat.map = desiredTex;
          rig.mat.needsUpdate = true;
        }
        rig.mat.color.set(p.color);
        rig.mat.opacity = Math.max(0, Math.min(1, p.life));
        const sc = (p.glyph ? 0.68 : 0.28) * Math.max(0.35, Math.min(1.15, p.life + 0.15));
        rig.sprite.scale.set(sc, sc, 1);
      }

      // 15. Slow-Mo Cinematic Zoom & Dynamic Bloom Swell during Fever / Slow-Mo Finishes
      const wantsZoom =
        s.phase === 'RUNNING' &&
        s.lastFallenPt !== null &&
        (s.slowMoTimer > 0 || s.feverTimer > 0);
      const targetZoom = wantsZoom ? (s.slowMoTimer > 0 ? 1.0 : 0.55) : 0;
      zoomAmount += (targetZoom - zoomAmount) * Math.min(1, dt * (wantsZoom ? 4.5 : 2.6));

      const baseBloom = themeId === 'NEON' ? 0.24 : 0.18;
      ctx.setBloomParams(baseBloom + zoomAmount * 0.1 + s.beatPulse * 0.05, 1.18);

      if (zoomAmount > 0.02 && s.lastFallenPt) {
        ctx.setFocusTarget({
          x: boardToWorldX(s.lastFallenPt.x),
          y: 0.45,
          z: boardToWorldZ(s.lastFallenPt.y),
          zoom: zoomAmount,
        });
      } else {
        ctx.setFocusTarget(null);
      }
    },

    onDispose: () => {
      if (boardSlateSet) {
        boardSlateSet.dispose();
        boardSlateSet = null;
      }
      if (frameTex) {
        frameTex.dispose();
        frameTex = null;
      }
      for (const t of sharedTextures) t.dispose();
      for (const g of sharedGeos) g.dispose();
      for (const m of sharedMats) m.dispose();
      sharedTextures = [];
      sharedGeos = [];
      sharedMats = [];
      noteTexMap = {};
      dotSparkTex = null;
      sparkleTex = null;
      lightPoolTex = null;
      featheredRippleTex = null;
      dominoPool.length = 0;
      slotPool.length = 0;
      deflectorPool.length = 0;
      launcherPool.length = 0;
      bellPool.length = 0;
      splitterPool.length = 0;
      jumpPadPool.length = 0;
      beamPool.length = 0;
      marblePool.length = 0;
      jumperPool.length = 0;
      ripplePool.length = 0;
      particlePool.length = 0;
      mosaicCells.length = 0;
      lastThemeId = null;
      lastPixelArtId = null;
      root = null;
    },
  };
}
