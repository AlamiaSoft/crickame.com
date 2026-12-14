import * as THREE from 'three';
import {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
} from '../components/Arcade3DStage';
import {
  createBrushedMetalTextureSet,
  createCleftSlateTextureSet,
  createFeatheredRippleTexture,
  createFrostedAcrylicMaterial,
  createInternalSparkleTexture,
  createLuminousGlassMaterial,
  createRefractiveHeroGlassMaterial,
  createSoftLightPoolTexture,
  PBRTextureSet,
} from './arcade3DKit';
import {
  HeistPhase,
  PuckSkinId,
  PuckState,
  ShardParticle,
  ShockwaveRing,
  VaultDefinition,
  VaultWorldTheme,
  Vec2,
} from './ricochetTypes';
import {
  getSkinMeta,
  VAULT_H,
  VAULT_PAD,
  VAULT_W,
  WORLD_THEMES,
} from './ricochetVaults';

export const RICOCHET_WORLD_SCALE = 0.025; // 960 -> 24.0w, 600 -> 15.0d

export function vaultToWorldX(vx: number): number {
  return (vx - VAULT_W * 0.5) * RICOCHET_WORLD_SCALE;
}

export function vaultToWorldZ(vy: number): number {
  return (vy - VAULT_H * 0.5) * RICOCHET_WORLD_SCALE;
}

export function worldToVault(wx: number, wz: number): Vec2 {
  return {
    x: wx / RICOCHET_WORLD_SCALE + VAULT_W * 0.5,
    y: wz / RICOCHET_WORLD_SCALE + VAULT_H * 0.5,
  };
}

export const RICOCHET_CAMERA_PRESETS: ArcadeCameraPreset[] = [
  {
    id: 'iso',
    label: 'Iso',
    position: [0, 17.0, 15.2],
    target: [0, -0.2, 0.45],
    fov: 38,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [0, 10.6, 19.6],
    target: [0, 0.28, -0.28],
    fov: 36,
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 23.2, 2.1],
    target: [0, 0, 0.08],
    fov: 37,
  },
];

export interface AimPreviewPath {
  points: Vec2[];
  color: string;
}

export interface Ricochet3DSimState {
  phase: HeistPhase;
  vault: VaultDefinition;
  skinId: PuckSkinId;
  pucks: PuckState[];
  dragging: boolean;
  dragStart: Vec2;
  dragNow: Vec2;
  aimDir: Vec2;
  aimReady: boolean;
  shiftHeld: boolean;
  showAimGuide: boolean;
  elapsed: number;
  slowMoFactor: number;
  slowMoFocus: Vec2 | null;
  shakeTime: number;
  shakeMag: number;
  particles: ShardParticle[];
  shockwaves: ShockwaveRing[];
}

export interface Ricochet3DAdapterDeps {
  getSim: () => Ricochet3DSimState;
  getAimPreviewPaths: () => AimPreviewPath[];
}

interface Theme3DStyle {
  bgHex: string;
  fogHex: string;
  floorInner: string;
  floorOuter: string;
  accentHex: string;
  secondaryHex: string;
  keyHex: string;
  rimHex: string;
  hemiSky: string;
  hemiGround: string;
}

const WORLD_3D_STYLES: Record<VaultWorldTheme, Theme3DStyle> = {
  MUSEUM: {
    bgHex: '#060A14',
    fogHex: '#060A14',
    floorInner: '#0F1B30',
    floorOuter: '#070D19',
    accentHex: '#38BDF8',
    secondaryHex: '#F59E0B',
    keyHex: '#F0F9FF',
    rimHex: '#38BDF8',
    hemiSky: '#CBE8FF',
    hemiGround: '#0A101E',
  },
  PINBALL: {
    bgHex: '#0B0718',
    fogHex: '#0B0718',
    floorInner: '#1B1136',
    floorOuter: '#0C071B',
    accentHex: '#F472B6',
    secondaryHex: '#FBBF24',
    keyHex: '#FDF2F8',
    rimHex: '#E879F9',
    hemiSky: '#F5D0FE',
    hemiGround: '#13091F',
  },
  PRISM_LAB: {
    bgHex: '#041016',
    fogHex: '#041016',
    floorInner: '#0B242B',
    floorOuter: '#051218',
    accentHex: '#2DD4BF',
    secondaryHex: '#38BDF8',
    keyHex: '#ECFEFF',
    rimHex: '#22D3EE',
    hemiSky: '#CCFBF1',
    hemiGround: '#06151A',
  },
  PENTHOUSE: {
    bgHex: '#0E0B07',
    fogHex: '#0E0B07',
    floorInner: '#1F1910',
    floorOuter: '#0D0A06',
    accentHex: '#FBBF24',
    secondaryHex: '#38BDF8',
    keyHex: '#FFFBEB',
    rimHex: '#F59E0B',
    hemiSky: '#FEF3C7',
    hemiGround: '#140F08',
  },
  CRYSTAL_CITADEL: {
    bgHex: '#040C18',
    fogHex: '#040C18',
    floorInner: '#0B213B',
    floorOuter: '#050F1E',
    accentHex: '#67E8F9',
    secondaryHex: '#818CF8',
    keyHex: '#ECFEFF',
    rimHex: '#38BDF8',
    hemiSky: '#BAE6FD',
    hemiGround: '#071324',
  },
  OBSIDIAN_SANCTUM: {
    bgHex: '#0D0612',
    fogHex: '#0D0612',
    floorInner: '#210F26',
    floorOuter: '#0C0611',
    accentHex: '#FB7185',
    secondaryHex: '#FBBF24',
    keyHex: '#FFF1F2',
    rimHex: '#F43F5E',
    hemiSky: '#FECDD3',
    hemiGround: '#140717',
  },
};

/**
 * Generates a high-craft architectural obsidian blueprint floor texture
 * with tactical 48px grid, circuit corner traces, and subtle theme spotlight.
 */
function createVaultBlueprintTexture(theme: VaultWorldTheme): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const st = WORLD_3D_STYLES[theme];

  // Radial architectural floor fill
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 45, w * 0.5, h * 0.5, w * 0.58);
  bg.addColorStop(0, st.floorInner);
  bg.addColorStop(1, st.floorOuter);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed dark slate bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 2);
  }

  // Crisp tactical blueprint grid matching 48px virtual cadence
  const gridX = (48 / (VAULT_W - VAULT_PAD * 2)) * w;
  const gridY = (48 / (VAULT_H - VAULT_PAD * 2)) * h;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
  ctx.lineWidth = 1;
  for (let x = gridX; x < w; x += gridX) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = gridY; y < h; y += gridY) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Crosshair micro-ticks at major grid intersections
  ctx.fillStyle = st.accentHex;
  ctx.globalAlpha = 0.25;
  for (let x = gridX * 2; x < w - 20; x += gridX * 2) {
    for (let y = gridY * 2; y < h - 20; y += gridY * 2) {
      ctx.fillRect(x - 3, y - 0.6, 6, 1.2);
      ctx.fillRect(x - 0.6, y - 3, 1.2, 6);
    }
  }
  ctx.globalAlpha = 1;

  // Etched blueprint circuit traces along all 4 corners (matches Ricochet Heist cover art!)
  ctx.save();
  ctx.strokeStyle = st.accentHex;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.8;
  const corners: [number, number, number, number][] = [
    [22, 22, 1, 1],
    [w - 22, 22, -1, 1],
    [22, h - 22, 1, -1],
    [w - 22, h - 22, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 88);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * 116, cy);
    ctx.moveTo(cx + sx * 24, cy + sy * 20);
    ctx.lineTo(cx + sx * 76, cy + sy * 20);
    ctx.lineTo(cx + sx * 96, cy + sy * 40);
    ctx.lineTo(cx + sx * 138, cy + sy * 40);
    ctx.stroke();

    // Terminal circuit nodes
    ctx.fillStyle = st.secondaryHex;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(cx + sx * 138, cy + sy * 40, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.28;
  }

  // Crisp double inner blueprint bezel border
  ctx.strokeStyle = st.accentHex;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function isOuterBoundaryWall(w: { x1: number; y1: number; x2: number; y2: number; kind: string }): 'top' | 'right' | 'bottom' | 'left' | null {
  if (w.kind !== 'STEEL') return null;
  const eps = 2;
  const minX = VAULT_PAD;
  const maxX = VAULT_W - VAULT_PAD;
  const minY = VAULT_PAD;
  const maxY = VAULT_H - VAULT_PAD;

  if (Math.abs(w.y1 - minY) < eps && Math.abs(w.y2 - minY) < eps && Math.abs(w.x1 - w.x2) > 400) return 'top';
  if (Math.abs(w.y1 - maxY) < eps && Math.abs(w.y2 - maxY) < eps && Math.abs(w.x1 - w.x2) > 400) return 'bottom';
  if (Math.abs(w.x1 - minX) < eps && Math.abs(w.x2 - minX) < eps && Math.abs(w.y1 - w.y2) > 300) return 'left';
  if (Math.abs(w.x1 - maxX) < eps && Math.abs(w.x2 - maxX) < eps && Math.abs(w.y1 - w.y2) > 300) return 'right';
  return null;
}

interface WallVisual {
  id: string;
  kind: string;
  group: THREE.Group;
  flashMats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[];
  beamMeshes?: THREE.Mesh[];
  standbyMesh?: THREE.Mesh;
}

interface TargetVisual {
  id: string;
  kind: 'SENTINEL' | 'CORE';
  group: THREE.Group;
  bodyGroup: THREE.Group;
  eyeLeftPupil: THREE.Mesh;
  eyeRightPupil: THREE.Mesh;
  scannerRing: THREE.Mesh;
  lightPool: THREE.Mesh;
}

interface SwitchVisual {
  id: string;
  group: THREE.Group;
  domeMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
}

interface PortalVisual {
  id: string;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
}

interface BumperVisual {
  id: string;
  group: THREE.Group;
  cap: THREE.Mesh;
}

interface SplitterVisual {
  id: string;
  group: THREE.Group;
  crystal: THREE.Mesh;
  gimbal: THREE.Mesh;
  crystalMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
}

interface MagnetVisual {
  id: string;
  group: THREE.Group;
  core: THREE.Mesh;
  orbitRings: THREE.Mesh[];
}

interface GemVisual {
  id: string;
  group: THREE.Group;
  crystal: THREE.Mesh;
}

interface PuckVisual {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  eyeLeftPupil: THREE.Mesh;
  eyeRightPupil: THREE.Mesh;
  earsGroup: THREE.Group;
  headbandMesh: THREE.Mesh;
  shurikenMesh: THREE.Mesh;
  lightPool: THREE.Mesh;
  lightPoolMat: THREE.MeshBasicMaterial;
  skinApplied: PuckSkinId | null;
}

const MAX_TRAIL_SEGS = 96;
const MAX_AIM_SEGS = 120;
const MAX_AIM_DOTS = 14;
const MAX_SHOCKWAVES = 24;
const MAX_PARTICLES = 150;

export function createRicochet3DAdapter(deps: Ricochet3DAdapterDeps): Arcade3DAdapter {
  let root: THREE.Group | null = null;
  let stageGroup: THREE.Group | null = null;
  let dynamicVaultGroup: THREE.Group | null = null;
  let fxGroup: THREE.Group | null = null;
  let isSoftwareGl = false;

  // Shared procedural textures & reusable geometries
  let slatePbr: PBRTextureSet | null = null;
  let metalPbr: PBRTextureSet | null = null;
  let sparkleTex: THREE.CanvasTexture | null = null;
  let poolTex: THREE.CanvasTexture | null = null;
  let rippleTex: THREE.CanvasTexture | null = null;
  let blueprintTex: THREE.CanvasTexture | null = null;

  const sharedGeos: THREE.BufferGeometry[] = [];
  const sharedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    sharedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    sharedMats.push(m);
    return m;
  };

  // Floor & architectural table frame references
  let floorMat: THREE.MeshStandardMaterial | null = null;
  let railTrimMats: Record<'top' | 'right' | 'bottom' | 'left', THREE.MeshStandardMaterial> | null = null;
  let pylonAccentMats: THREE.MeshStandardMaterial[] = [];
  let launcherGroup: THREE.Group | null = null;
  let launcherRing: THREE.Mesh | null = null;
  let launcherInnerRing: THREE.Mesh | null = null;

  // Current vault tracking
  let builtVaultKey = '';
  let activeTheme: VaultWorldTheme | null = null;

  // Dynamic vault entity maps
  let wallVisuals: WallVisual[] = [];
  let targetVisuals: TargetVisual[] = [];
  let switchVisuals: SwitchVisual[] = [];
  let portalVisuals: PortalVisual[] = [];
  let bumperVisuals: BumperVisual[] = [];
  let splitterVisuals: SplitterVisual[] = [];
  let magnetVisuals: MagnetVisual[] = [];
  let gemVisuals: GemVisual[] = [];

  // Reusable dynamic puck pool (up to 7: 6 active + 1 idle on launcher)
  let puckPool: PuckVisual[] = [];

  // Reusable trail segment pool
  let trailPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];

  // Reusable live aim guide laser pool + slingshot tether
  let aimSegPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  let aimDotPool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  let slingLineMesh: THREE.Mesh | null = null;
  let slingLineMat: THREE.MeshBasicMaterial | null = null;
  let slingHandleMesh: THREE.Mesh | null = null;
  let slingHandleMat: THREE.MeshStandardMaterial | null = null;

  // Reusable shockwave & 3D particle pools
  let shockwavePool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  let particlePool: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];

  // Reusable geometries for vault props
  let segCylGeo: THREE.CylinderGeometry | null = null;
  let shardGeo: THREE.OctahedronGeometry | null = null;
  let eyeWhiteGeo: THREE.SphereGeometry | null = null;
  let eyePupilGeo: THREE.SphereGeometry | null = null;
  let puckDiscGeo: THREE.CylinderGeometry | null = null;
  let puckRimGeo: THREE.TorusGeometry | null = null;

  const tempColor = new THREE.Color();
  const tempVecA = new THREE.Vector3();
  const tempVecB = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const tempQuat = new THREE.Quaternion();

  const disposeGroupContents = (grp: THREE.Group) => {
    const uniqueGeos = new Set<THREE.BufferGeometry>();
    const uniqueMats = new Set<THREE.Material>();
    grp.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !sharedGeos.includes(mesh.geometry)) {
        uniqueGeos.add(mesh.geometry);
      }
      if (mesh.material) {
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of list) {
          if (!sharedMats.includes(m)) uniqueMats.add(m);
        }
      }
    });
    grp.clear();
    for (const g of uniqueGeos) g.dispose();
    for (const m of uniqueMats) m.dispose();
  };

  const applyThemeAtmosphere = (ctx: Arcade3DContext, theme: VaultWorldTheme) => {
    if (activeTheme === theme) return;
    activeTheme = theme;
    const st = WORLD_3D_STYLES[theme];

    ctx.setAtmosphere({
      backgroundHex: st.bgHex,
      fogHex: st.fogHex,
      fogDensity: 0.0042,
      keyLightHex: st.keyHex,
      keyLightIntensity: 1.62,
      rimLightHex: st.rimHex,
      rimLightIntensity: 0.92,
      hemiSkyHex: st.hemiSky,
      hemiGroundHex: st.hemiGround,
      hemiIntensity: 0.44,
      envIntensity: 0.62,
      exposure: 1.04,
    });
    ctx.setBackdropAccent(st.accentHex);

    if (floorMat) {
      if (blueprintTex) blueprintTex.dispose();
      blueprintTex = createVaultBlueprintTexture(theme);
      floorMat.map = blueprintTex;
      floorMat.needsUpdate = true;
    }

    if (railTrimMats) {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        railTrimMats[side].color.set(st.accentHex);
        railTrimMats[side].emissive.set(st.accentHex);
      }
    }
    for (const m of pylonAccentMats) {
      m.color.set(st.accentHex);
      m.emissive.set(st.accentHex);
    }
  };

  /**
   * Builds the museum-grade architectural vault tabletop, two-tier machined obsidian + titanium
   * border rails, recessed security LED edge grooves, and 4 armored corner security pylons.
   */
  const buildArchitecturalTableFrame = (parent: THREE.Group) => {
    const innerW = (VAULT_W - VAULT_PAD * 2) * RICOCHET_WORLD_SCALE; // 21.9
    const innerD = (VAULT_H - VAULT_PAD * 2) * RICOCHET_WORLD_SCALE; // 12.9
    const railThick = 0.72;
    const railH = 0.68;

    // 1. Deep Obsidian Tabletop Plinth & Brushed Steel Skirt beneath the vault
    const plinthMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0A0F1B',
        map: metalPbr?.map ?? null,
        bumpMap: metalPbr?.bumpMap ?? null,
        bumpScale: 0.015,
        roughnessMap: metalPbr?.roughnessMap ?? null,
        roughness: 0.58,
        metalness: 0.68,
      })
    );
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(innerW + railThick * 2 + 1.2, 0.9, innerD + railThick * 2 + 1.2)),
      plinthMat
    );
    plinth.position.set(0, -0.5, 0);
    plinth.receiveShadow = true;
    parent.add(plinth);

    // Subtle matte studio surround floor extending softly into horizon fog
    const surroundMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#060A12',
        roughness: 0.92,
        metalness: 0.08,
      })
    );
    const surround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(88, 66)), surroundMat);
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.96;
    surround.receiveShadow = true;
    parent.add(surround);

    // 2. Tactile Obsidian Blueprint Floor (slate micro-relief + crisp blueprint circuit map)
    blueprintTex = createVaultBlueprintTexture('MUSEUM');
    floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: blueprintTex,
        bumpMap: slatePbr?.bumpMap ?? null,
        bumpScale: 0.012,
        roughnessMap: slatePbr?.roughnessMap ?? null,
        roughness: 0.64,
        metalness: 0.16,
      })
    );
    const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(innerW, innerD)), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0.002;
    floorMesh.receiveShadow = true;
    parent.add(floorMesh);

    // 3. Two-Tier Machined Obsidian & Anodized Titanium Border Rails
    const railBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#111A2B',
        map: metalPbr?.map ?? null,
        roughnessMap: metalPbr?.roughnessMap ?? null,
        roughness: 0.42,
        metalness: 0.72,
      })
    );
    const railCapMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2B3A52',
        roughness: 0.28,
        metalness: 0.86,
      })
    );
    const brassStudMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D4A853',
        roughness: 0.26,
        metalness: 0.88,
      })
    );

    const makeTrimMat = () =>
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          emissive: '#38BDF8',
          emissiveIntensity: 0.72,
          roughness: 0.2,
          metalness: 0.1,
        })
      );

    railTrimMats = {
      top: makeTrimMat(),
      right: makeTrimMat(),
      bottom: makeTrimMat(),
      left: makeTrimMat(),
    };

    const addHorizontalRail = (zCenter: number, side: 'top' | 'bottom', innerSign: number) => {
      const len = innerW + railThick * 2;
      // Lower obsidian body
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, railH, railThick)), railBodyMat);
      body.position.set(0, railH * 0.5 - 0.04, zCenter);
      body.castShadow = true;
      body.receiveShadow = true;
      parent.add(body);

      // Stepped anodized titanium top bevel cap
      const cap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(len - 0.3, 0.12, railThick * 0.62)),
        railCapMat
      );
      cap.position.set(0, railH + 0.02, zCenter - innerSign * 0.06);
      cap.castShadow = true;
      parent.add(cap);

      // Recessed luminous security LED channel along inner rail face
      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(innerW - 0.5, 0.075, 0.06)),
        railTrimMats![side]
      );
      trim.position.set(0, 0.26, zCenter + innerSign * (railThick * 0.5 + 0.01));
      parent.add(trim);

      // Subtle top titanium seam ribs along the rail
      const ribGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.15, railThick * 0.78));
      for (let x = -innerW * 0.4; x <= innerW * 0.4 + 0.01; x += innerW * 0.2) {
        const rib = new THREE.Mesh(ribGeo, railCapMat);
        rib.position.set(x, railH + 0.02, zCenter);
        parent.add(rib);
      }
    };

    const addVerticalRail = (xCenter: number, side: 'left' | 'right', innerSign: number) => {
      const len = innerD;
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(railThick, railH, len)), railBodyMat);
      body.position.set(xCenter, railH * 0.5 - 0.04, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      parent.add(body);

      const cap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(railThick * 0.62, 0.12, len)),
        railCapMat
      );
      cap.position.set(xCenter - innerSign * 0.06, railH + 0.02, 0);
      cap.castShadow = true;
      parent.add(cap);

      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.075, innerD - 0.5)),
        railTrimMats![side]
      );
      trim.position.set(xCenter + innerSign * (railThick * 0.5 + 0.01), 0.26, 0);
      parent.add(trim);

      const ribGeo = trackGeo(new THREE.BoxGeometry(railThick * 0.78, 0.15, 0.12));
      for (let z = -innerD * 0.34; z <= innerD * 0.34 + 0.01; z += innerD * 0.34) {
        const rib = new THREE.Mesh(ribGeo, railCapMat);
        rib.position.set(xCenter, railH + 0.02, z);
        parent.add(rib);
      }
    };

    addHorizontalRail(-(innerD * 0.5 + railThick * 0.5), 'top', 1);
    addHorizontalRail(innerD * 0.5 + railThick * 0.5, 'bottom', -1);
    addVerticalRail(-(innerW * 0.5 + railThick * 0.5), 'left', 1);
    addVerticalRail(innerW * 0.5 + railThick * 0.5, 'right', -1);

    // 4. Four Elevated Armored Corner Security Pylons (matching cover art!)
    const pylonGeo = trackGeo(new THREE.BoxGeometry(1.06, 1.02, 1.06));
    const pylonCapGeo = trackGeo(new THREE.BoxGeometry(0.82, 0.14, 0.82));
    const ledBarGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.08, 0.07));
    const rivetGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10));

    const amberLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.92,
        roughness: 0.2,
      })
    );
    pylonAccentMats = [];
    const cornerAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#38BDF8',
        emissiveIntensity: 0.86,
        roughness: 0.2,
      })
    );
    pylonAccentMats.push(cornerAccentMat);

    const cornerCoords: [number, number][] = [
      [-(innerW * 0.5 + railThick * 0.5), -(innerD * 0.5 + railThick * 0.5)],
      [innerW * 0.5 + railThick * 0.5, -(innerD * 0.5 + railThick * 0.5)],
      [-(innerW * 0.5 + railThick * 0.5), innerD * 0.5 + railThick * 0.5],
      [innerW * 0.5 + railThick * 0.5, innerD * 0.5 + railThick * 0.5],
    ];
    for (const [cx, cz] of cornerCoords) {
      const pylon = new THREE.Group();
      pylon.position.set(cx, 0, cz);

      const housing = new THREE.Mesh(pylonGeo, railBodyMat);
      housing.position.y = 0.45;
      housing.castShadow = true;
      housing.receiveShadow = true;
      pylon.add(housing);

      const cap = new THREE.Mesh(pylonCapGeo, railCapMat);
      cap.position.y = 1.02;
      pylon.add(cap);

      // Dual recessed security LED bars (amber + theme accent) on top bezel & inward face
      const topAmber = new THREE.Mesh(ledBarGeo, amberLedMat);
      topAmber.position.set(0, 1.08, -0.18);
      pylon.add(topAmber);

      const topAccent = new THREE.Mesh(ledBarGeo, cornerAccentMat);
      topAccent.position.set(0, 1.08, 0.18);
      pylon.add(topAccent);

      // Four brass corner rivets on each pylon cap
      for (const [rx, rz] of [
        [-0.36, -0.36],
        [0.36, -0.36],
        [-0.36, 0.36],
        [0.36, 0.36],
      ]) {
        const riv = new THREE.Mesh(rivetGeo, brassStudMat);
        riv.position.set(rx, 0.99, rz);
        pylon.add(riv);
      }

      parent.add(pylon);
    }

    // 5. Recessed Holographic Launcher Pad
    launcherGroup = new THREE.Group();
    const padBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.56, 0.62, 0.06, 28)),
      railCapMat
    );
    padBase.position.y = 0.03;
    launcherGroup.add(padBase);

    const padRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#00F0FF',
        transparent: true,
        opacity: 0.72,
      })
    );
    launcherRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.46, 0.54, 28)), padRingMat);
    launcherRing.rotation.x = -Math.PI / 2;
    launcherRing.position.y = 0.072;
    launcherGroup.add(launcherRing);

    launcherInnerRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.26, 0.31, 24)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.45,
        })
      )
    );
    launcherInnerRing.rotation.x = -Math.PI / 2;
    launcherInnerRing.position.y = 0.075;
    launcherGroup.add(launcherInnerRing);

    parent.add(launcherGroup);
  };

  /**
   * Builds a reusable expressive glassy Puck mesh (supports all 6 unlockable skins!).
   */
  const createPuckVisual = (): PuckVisual => {
    const group = new THREE.Group();
    const bodyMat = createLuminousGlassMaterial({
      color: '#E0F2FE',
      emissive: '#00F0FF',
      emissiveIntensity: 0.58,
      opacity: 0.9,
      roughness: 0.1,
      clearcoat: 1.0,
      fresnelColor: '#67E8F9',
      fresnelPower: 2.2,
      fresnelStrength: 0.95,
      sparkleMap: sparkleTex,
      isSoftwareGl,
    });
    const bodyMesh = new THREE.Mesh(puckDiscGeo!, bodyMat);
    bodyMesh.position.y = 0.24;
    bodyMesh.castShadow = true;
    group.add(bodyMesh);

    const rimMat = new THREE.MeshStandardMaterial({
      color: '#00F0FF',
      emissive: '#00F0FF',
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.4,
    });
    const rimMesh = new THREE.Mesh(puckRimGeo!, rimMat);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.37;
    group.add(rimMesh);

    // Adorable expressive eyes sitting cleanly on top of the glassy puck
    const eyeWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
    const eyePupilMat = trackMat(new THREE.MeshBasicMaterial({ color: '#0F172A' }));

    const eyeLeftWhite = new THREE.Mesh(eyeWhiteGeo!, eyeWhiteMat);
    eyeLeftWhite.position.set(-0.105, 0.42, 0.03);
    group.add(eyeLeftWhite);
    const eyeLeftPupil = new THREE.Mesh(eyePupilGeo!, eyePupilMat);
    eyeLeftPupil.position.set(-0.105, 0.455, 0.05);
    group.add(eyeLeftPupil);

    const eyeRightWhite = new THREE.Mesh(eyeWhiteGeo!, eyeWhiteMat);
    eyeRightWhite.position.set(0.105, 0.42, 0.03);
    group.add(eyeRightWhite);
    const eyeRightPupil = new THREE.Mesh(eyePupilGeo!, eyePupilMat);
    eyeRightPupil.position.set(0.105, 0.455, 0.05);
    group.add(eyeRightPupil);

    // Skin-specific 3D accessories (Comet Cat ears, Paper Ninja headband & shuriken aura)
    const earsGroup = new THREE.Group();
    const earGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.24, 4));
    const earMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FB7185',
        emissive: '#F43F5E',
        emissiveIntensity: 0.4,
        roughness: 0.25,
      })
    );
    const earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.2, 0.46, -0.14);
    earL.rotation.z = 0.28;
    const earR = new THREE.Mesh(earGeo, earMat);
    earR.position.set(0.2, 0.46, -0.14);
    earR.rotation.z = -0.28;
    earsGroup.add(earL, earR);
    earsGroup.visible = false;
    group.add(earsGroup);

    const headbandMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.325, 0.325, 0.09, 24)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#047857',
          emissive: '#10B981',
          emissiveIntensity: 0.35,
          roughness: 0.35,
        })
      )
    );
    headbandMesh.position.y = 0.29;
    headbandMesh.visible = false;
    group.add(headbandMesh);

    const shurikenMesh = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.46, 0)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: '#10B981',
          transparent: true,
          opacity: 0.28,
          wireframe: true,
        })
      )
    );
    shurikenMesh.scale.set(1, 0.12, 1);
    shurikenMesh.position.y = 0.14;
    shurikenMesh.visible = false;
    group.add(shurikenMesh);

    // Tight, non-hazy floor light pool (toneMapped: true, subtle opacity!)
    const lightPoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: '#00F0FF',
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
    });
    const lightPool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.55, 1.55)), lightPoolMat);
    lightPool.rotation.x = -Math.PI / 2;
    lightPool.position.y = 0.018;
    group.add(lightPool);

    group.visible = false;
    return {
      group,
      bodyMesh,
      bodyMat,
      rimMat,
      eyeLeftPupil,
      eyeRightPupil,
      earsGroup,
      headbandMesh,
      shurikenMesh,
      lightPool,
      lightPoolMat,
      skinApplied: null,
    };
  };

  const applySkinToPuckVisual = (pv: PuckVisual, skinId: PuckSkinId, elapsed: number, isTwin: boolean) => {
    const skin = getSkinMeta(skinId);
    if (skinId === 'RAINBOW') {
      const hue = ((elapsed * 0.45) % 1 + 1) % 1;
      tempColor.setHSL(hue, 0.92, 0.62);
      pv.bodyMat.color.copy(tempColor).lerp(new THREE.Color('#FFFFFF'), 0.25);
      pv.bodyMat.emissive.copy(tempColor);
      pv.rimMat.color.copy(tempColor);
      pv.rimMat.emissive.copy(tempColor);
      pv.lightPoolMat.color.copy(tempColor);
      if (pv.bodyMat.userData.fresnelUniforms) {
        pv.bodyMat.userData.fresnelUniforms.uFresnelColor.value.copy(tempColor);
      }
      pv.earsGroup.visible = false;
      pv.headbandMesh.visible = false;
      pv.shurikenMesh.visible = false;
      pv.skinApplied = skinId;
      return;
    }

    const accent = isTwin && skinId === 'PIP' ? '#E879F9' : skin.accentColor;
    const bodyCol = isTwin && skinId === 'PIP' ? '#FAE8FF' : skin.bodyColor;

    pv.bodyMat.color.set(bodyCol);
    pv.bodyMat.emissive.set(accent);
    pv.bodyMat.emissiveIntensity = skinId === 'GOLDEN_CUE' ? 0.48 : 0.56;
    pv.rimMat.color.set(accent);
    pv.rimMat.emissive.set(accent);
    pv.lightPoolMat.color.set(accent);
    if (pv.bodyMat.userData.fresnelUniforms) {
      pv.bodyMat.userData.fresnelUniforms.uFresnelColor.value.set(accent);
    }

    pv.earsGroup.visible = skinId === 'COMET_CAT';
    pv.headbandMesh.visible = skinId === 'STAR_NINJA';
    pv.shurikenMesh.visible = skinId === 'STAR_NINJA';
    if (skinId === 'STAR_NINJA') {
      pv.shurikenMesh.rotation.y = elapsed * 4.5;
    }
    pv.skinApplied = skinId;
  };

  /**
   * Builds all vault-specific 3D interior walls, frosted laser-glass panels, mirror deflectors,
   * laser gates, switches, portals, bumpers, refractive prism splitters, gravity magnets,
   * faceted glowing targets, and refractive emerald gems!
   */
  const rebuildVaultProps = (vault: VaultDefinition) => {
    if (!dynamicVaultGroup) return;
    disposeGroupContents(dynamicVaultGroup);

    wallVisuals = [];
    targetVisuals = [];
    switchVisuals = [];
    portalVisuals = [];
    bumperVisuals = [];
    splitterVisuals = [];
    magnetVisuals = [];
    gemVisuals = [];

    // 1. Interior Walls (STEEL, MIRROR, GLASS, LASER_GATE)
    for (const wall of vault.walls) {
      // Perimeter walls are seamlessly represented by our sculpted architectural table frame!
      if (isOuterBoundaryWall(wall)) continue;

      const x1 = vaultToWorldX(wall.x1);
      const z1 = vaultToWorldZ(wall.y1);
      const x2 = vaultToWorldX(wall.x2);
      const z2 = vaultToWorldZ(wall.y2);
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.max(0.15, Math.hypot(dx, dz));
      const angle = Math.atan2(-dz, dx);

      const grp = new THREE.Group();
      grp.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
      grp.rotation.y = angle;

      const flashMats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[] = [];
      let beamMeshes: THREE.Mesh[] | undefined;
      let standbyMesh: THREE.Mesh | undefined;

      if (wall.kind === 'STEEL') {
        // Chamfered obsidian-titanium interior bulkhead with glowing top seam & end-caps
        const wallMat = new THREE.MeshStandardMaterial({
          color: '#1A2438',
          emissive: '#000000',
          emissiveIntensity: 0,
          roughness: 0.36,
          metalness: 0.78,
        });
        const topTrimMat = new THREE.MeshStandardMaterial({
          color: '#64748B',
          emissive: '#38BDF8',
          emissiveIntensity: 0.16,
          roughness: 0.24,
          metalness: 0.85,
        });
        flashMats.push(topTrimMat);

        const body = new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, 0.28), wallMat);
        body.position.y = 0.35;
        body.castShadow = true;
        body.receiveShadow = true;
        grp.add(body);

        const topCap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.09, 0.2), topTrimMat);
        topCap.position.y = 0.73;
        grp.add(topCap);

        // End stanchion bolts
        const postGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.78, 12);
        for (const sx of [-len * 0.5, len * 0.5]) {
          const post = new THREE.Mesh(postGeo, wallMat);
          post.position.set(sx, 0.39, 0);
          post.castShadow = true;
          grp.add(post);
        }
      } else if (wall.kind === 'MIRROR') {
        // High-gloss polished mirror-chrome bank deflector with glowing emerald/cyan edge trim
        const mirrorMat = new THREE.MeshPhysicalMaterial({
          color: '#D1FAE5',
          emissive: '#10B981',
          emissiveIntensity: 0.26,
          roughness: 0.05,
          metalness: 0.94,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.35,
        });
        const trimMat = new THREE.MeshStandardMaterial({
          color: '#34D399',
          emissive: '#10B981',
          emissiveIntensity: 0.85,
          roughness: 0.18,
          metalness: 0.4,
        });
        const capMat = new THREE.MeshStandardMaterial({
          color: '#0F172A',
          roughness: 0.32,
          metalness: 0.84,
        });
        flashMats.push(mirrorMat, trimMat);

        const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.66, 0.22), mirrorMat);
        slab.position.y = 0.34;
        slab.castShadow = true;
        grp.add(slab);

        const topStrip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.075, 0.25), trimMat);
        topStrip.position.y = 0.69;
        grp.add(topStrip);

        const baseStrip = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.07, 0.28), capMat);
        baseStrip.position.y = 0.035;
        grp.add(baseStrip);

        const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.76, 12);
        for (const sx of [-len * 0.5, len * 0.5]) {
          const post = new THREE.Mesh(postGeo, capMat);
          post.position.set(sx, 0.38, 0);
          grp.add(post);
        }
      } else if (wall.kind === 'GLASS') {
        // Tier 2 Glass: Frosted translucent cyan shatterable laser-glass panel!
        const glassMat = createFrostedAcrylicMaterial({
          color: '#A5F3FC',
          emissive: '#22D3EE',
          emissiveIntensity: 0.28,
          opacity: 0.62,
          roughness: 0.18,
          isSoftwareGl,
        });
        const edgeMat = new THREE.MeshStandardMaterial({
          color: '#E0F2FE',
          emissive: '#38BDF8',
          emissiveIntensity: 0.78,
          roughness: 0.16,
        });
        const postMat = new THREE.MeshStandardMaterial({
          color: '#1E293B',
          roughness: 0.35,
          metalness: 0.85,
        });

        const pane = new THREE.Mesh(new THREE.BoxGeometry(len - 0.12, 0.64, 0.11), glassMat);
        pane.position.y = 0.34;
        grp.add(pane);

        const topEdge = new THREE.Mesh(new THREE.BoxGeometry(len - 0.08, 0.045, 0.13), edgeMat);
        topEdge.position.y = 0.66;
        grp.add(topEdge);

        const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 10);
        for (const sx of [-len * 0.5, len * 0.5]) {
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.set(sx, 0.36, 0);
          grp.add(post);
        }
      } else if (wall.kind === 'LASER_GATE') {
        // Armored emitter pylons + triple stacked glowing crimson laser beams
        const postMat = new THREE.MeshStandardMaterial({
          color: '#1E293B',
          roughness: 0.35,
          metalness: 0.85,
        });
        const emitterGlowMat = new THREE.MeshStandardMaterial({
          color: '#FDA4AF',
          emissive: '#F43F5E',
          emissiveIntensity: 1.05,
          roughness: 0.15,
        });
        const beamMat = new THREE.MeshStandardMaterial({
          color: '#FFE4E6',
          emissive: '#F43F5E',
          emissiveIntensity: 1.22,
          roughness: 0.1,
        });
        flashMats.push(beamMat, emitterGlowMat);

        const postGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.78, 12);
        const capGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12);
        for (const sx of [-len * 0.5, len * 0.5]) {
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.set(sx, 0.39, 0);
          grp.add(post);
          const cap = new THREE.Mesh(capGeo, emitterGlowMat);
          cap.position.set(sx, 0.8, 0);
          grp.add(cap);
        }

        beamMeshes = [];
        const beamGeo = new THREE.CylinderGeometry(0.032, 0.032, len, 10);
        beamGeo.rotateZ(Math.PI / 2);
        for (const by of [0.2, 0.42, 0.64]) {
          const b = new THREE.Mesh(beamGeo, beamMat);
          b.position.y = by;
          grp.add(b);
          beamMeshes.push(b);
        }

        // Subtle emerald floor trace shown when gate is disabled
        const standbyMat = new THREE.MeshBasicMaterial({
          color: '#10B981',
          transparent: true,
          opacity: 0.28,
        });
        standbyMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.07), standbyMat);
        standbyMesh.position.y = 0.015;
        standbyMesh.visible = false;
        grp.add(standbyMesh);
      }

      dynamicVaultGroup.add(grp);
      wallVisuals.push({
        id: wall.id,
        kind: wall.kind,
        group: grp,
        flashMats,
        beamMeshes,
        standbyMesh,
      });
    }

    // 2. Laser Switches
    for (const swItem of vault.switches) {
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(swItem.x), 0, vaultToWorldZ(swItem.y));
      const rWorld = swItem.r * RICOCHET_WORLD_SCALE;

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(rWorld * 1.08, rWorld * 1.2, 0.12, 20),
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.36, metalness: 0.82 })
      );
      base.position.y = 0.06;
      grp.add(base);

      const domeMat = createLuminousGlassMaterial({
        color: '#FEF3C7',
        emissive: '#F59E0B',
        emissiveIntensity: 0.72,
        opacity: 0.9,
        fresnelColor: '#FBBF24',
        isSoftwareGl,
      });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(rWorld * 0.78, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        domeMat
      );
      dome.position.y = 0.1;
      grp.add(dome);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rWorld * 0.98, 0.04, 10, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.14;
      grp.add(ring);

      dynamicVaultGroup.add(grp);
      switchVisuals.push({ id: swItem.id, group: grp, domeMat, ringMat });
    }

    // 3. Warp Portals
    for (const pt of vault.portals) {
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(pt.x), 0, vaultToWorldZ(pt.y));
      const rWorld = pt.r * RICOCHET_WORLD_SCALE;

      const ringMat = new THREE.MeshStandardMaterial({
        color: pt.color,
        emissive: pt.color,
        emissiveIntensity: 0.95,
        roughness: 0.15,
        metalness: 0.25,
      });
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(rWorld, 0.065, 12, 28), ringMat);
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.y = 0.18;
      grp.add(outerRing);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(rWorld * 0.62, 0.04, 10, 20),
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          emissive: pt.color,
          emissiveIntensity: 0.72,
          roughness: 0.12,
        })
      );
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.28;
      grp.add(innerRing);

      // Soft swirl disc inside portal
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(rWorld * 0.85, 24),
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: pt.color,
          transparent: true,
          opacity: 0.26,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.03;
      grp.add(disc);

      dynamicVaultGroup.add(grp);
      portalVisuals.push({ id: pt.id, group: grp, outerRing, innerRing });
    }

    // 4. Pinball Bumpers
    for (const bp of vault.bumpers) {
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(bp.x), 0, vaultToWorldZ(bp.y));
      const rWorld = bp.r * RICOCHET_WORLD_SCALE;

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(rWorld * 0.92, rWorld * 1.04, 0.24, 24),
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.32, metalness: 0.85 })
      );
      base.position.y = 0.12;
      base.castShadow = true;
      grp.add(base);

      const cushionMat = createLuminousGlassMaterial({
        color: bp.color,
        emissive: bp.color,
        emissiveIntensity: 0.65,
        opacity: 0.9,
        fresnelColor: '#FFFFFF',
        fresnelStrength: 0.85,
        isSoftwareGl,
      });
      const cushion = new THREE.Mesh(new THREE.TorusGeometry(rWorld * 0.88, 0.13, 14, 28), cushionMat);
      cushion.rotation.x = Math.PI / 2;
      cushion.position.y = 0.32;
      grp.add(cushion);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(rWorld * 0.62, rWorld * 0.72, 0.22, 16),
        new THREE.MeshStandardMaterial({
          color: '#FFFBEB',
          emissive: bp.color,
          emissiveIntensity: 0.52,
          roughness: 0.18,
          metalness: 0.2,
        })
      );
      cap.position.y = 0.44;
      grp.add(cap);

      dynamicVaultGroup.add(grp);
      bumperVisuals.push({ id: bp.id, group: grp, cap });
    }

    // 5. Prism Splitters (Tier 3 Refractive Hero Crystal inside Gimbal!)
    for (const sp of vault.splitters) {
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(sp.x), 0, vaultToWorldZ(sp.y));
      const rWorld = sp.r * RICOCHET_WORLD_SCALE;

      const crystalMat = createRefractiveHeroGlassMaterial({
        color: '#E0F2FE',
        attenuationColor: '#38BDF8',
        emissive: '#A855F7',
        emissiveIntensity: 0.42,
        ior: 1.62,
        thickness: 0.9,
        isSoftwareGl,
      });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(rWorld * 0.85, 0), crystalMat);
      crystal.scale.set(0.85, 1.22, 0.85);
      crystal.position.y = 0.52;
      crystal.castShadow = true;
      grp.add(crystal);

      const gimbal = new THREE.Mesh(
        new THREE.TorusGeometry(rWorld * 0.96, 0.04, 10, 28),
        new THREE.MeshStandardMaterial({
          color: '#67E8F9',
          emissive: '#38BDF8',
          emissiveIntensity: 0.72,
          roughness: 0.2,
          metalness: 0.75,
        })
      );
      gimbal.position.y = 0.52;
      grp.add(gimbal);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(rWorld * 0.55, rWorld * 0.7, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.82 })
      );
      ped.position.y = 0.04;
      grp.add(ped);

      dynamicVaultGroup.add(grp);
      splitterVisuals.push({ id: sp.id, group: grp, crystal, gimbal, crystalMat });
    }

    // 6. Gravity / Magnet Orbs
    for (const mg of vault.magnets) {
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(mg.x), 0, vaultToWorldZ(mg.y));
      const rWorld = mg.r * RICOCHET_WORLD_SCALE;
      const pullWorld = mg.pullRadius * RICOCHET_WORLD_SCALE;

      const coreMat = createLuminousGlassMaterial({
        color: '#4F46E5',
        emissive: '#818CF8',
        emissiveIntensity: 0.65,
        opacity: 0.92,
        fresnelColor: '#C7D2FE',
        isSoftwareGl,
      });
      const core = new THREE.Mesh(new THREE.SphereGeometry(rWorld, 20, 16), coreMat);
      core.position.y = 0.42;
      core.castShadow = true;
      grp.add(core);

      // Soft gravitational field tint on floor
      const fieldMesh = new THREE.Mesh(
        new THREE.CircleGeometry(pullWorld, 36),
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: '#6366F1',
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        })
      );
      fieldMesh.rotation.x = -Math.PI / 2;
      fieldMesh.position.y = 0.014;
      grp.add(fieldMesh);

      const orbitRings: THREE.Mesh[] = [];
      for (let i = 0; i < 2; i++) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(pullWorld * 0.96, pullWorld, 40),
          new THREE.MeshBasicMaterial({
            color: '#A5B4FC',
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide,
            depthWrite: false,
            toneMapped: true,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        grp.add(ring);
        orbitRings.push(ring);
      }

      dynamicVaultGroup.add(grp);
      magnetVisuals.push({ id: mg.id, group: grp, core, orbitRings });
    }

    // 7. Faceted Glassy Sentinel Drones & Crowned Golden Vault Cores
    const eyeWMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
    const eyePMat = trackMat(new THREE.MeshBasicMaterial({ color: '#0F172A' }));

    for (const t of vault.targets) {
      const isCore = t.kind === 'CORE';
      const rWorld = t.r * RICOCHET_WORLD_SCALE;
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(t.x), 0, vaultToWorldZ(t.y));

      const bodyGroup = new THREE.Group();
      bodyGroup.position.y = 0.44;
      grp.add(bodyGroup);

      // Luminous faceted gem chassis (Crimson Ruby Sentinel or Royal Gold Core)
      const bodyMat = createLuminousGlassMaterial({
        color: isCore ? '#FBBF24' : '#FB7185',
        emissive: isCore ? '#D97706' : '#E11D48',
        emissiveIntensity: isCore ? 0.56 : 0.62,
        opacity: 0.88,
        fresnelColor: isCore ? '#FEF08A' : '#FDA4AF',
        fresnelPower: 2.1,
        fresnelStrength: 0.95,
        sparkleMap: sparkleTex,
        isSoftwareGl,
      });
      const bodyGeo = new THREE.CylinderGeometry(
        rWorld * 0.82,
        rWorld * 1.0,
        isCore ? 0.56 : 0.46,
        isCore ? 8 : 6
      );
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.castShadow = true;
      bodyGroup.add(bodyMesh);

      // Top chamfered bevel cap
      const capGeo = new THREE.CylinderGeometry(rWorld * 0.54, rWorld * 0.82, 0.14, isCore ? 8 : 6);
      const capMesh = new THREE.Mesh(capGeo, bodyMat);
      capMesh.position.y = isCore ? 0.35 : 0.3;
      bodyGroup.add(capMesh);

      // Golden metallic crown on Vault Cores!
      if (isCore) {
        const crownMat = new THREE.MeshStandardMaterial({
          color: '#FDE047',
          emissive: '#D97706',
          emissiveIntensity: 0.45,
          roughness: 0.18,
          metalness: 0.92,
        });
        const crownBand = new THREE.Mesh(
          new THREE.CylinderGeometry(rWorld * 0.46, rWorld * 0.4, 0.18, 6),
          crownMat
        );
        crownBand.position.y = 0.5;
        bodyGroup.add(crownBand);

        const spikeGeo = new THREE.ConeGeometry(0.08, 0.18, 4);
        for (let s = 0; s < 5; s++) {
          const a = (s / 5) * Math.PI * 2;
          const spk = new THREE.Mesh(spikeGeo, crownMat);
          spk.position.set(Math.cos(a) * rWorld * 0.36, 0.63, Math.sin(a) * rWorld * 0.36);
          bodyGroup.add(spk);
        }
      }

      // Expressive goofy tracking eyes on front/top ridge
      const eOffX = rWorld * 0.34;
      const eY = isCore ? 0.28 : 0.24;
      const eZ = rWorld * 0.54;

      const eLW = new THREE.Mesh(eyeWhiteGeo!, eyeWMat);
      eLW.scale.setScalar(1.3);
      eLW.position.set(-eOffX, eY, eZ);
      bodyGroup.add(eLW);
      const eyeLeftPupil = new THREE.Mesh(eyePupilGeo!, eyePMat);
      eyeLeftPupil.scale.setScalar(1.3);
      eyeLeftPupil.position.set(-eOffX, eY + 0.02, eZ + 0.055);
      bodyGroup.add(eyeLeftPupil);

      const eRW = new THREE.Mesh(eyeWhiteGeo!, eyeWMat);
      eRW.scale.setScalar(1.3);
      eRW.position.set(eOffX, eY, eZ);
      bodyGroup.add(eRW);
      const eyeRightPupil = new THREE.Mesh(eyePupilGeo!, eyePMat);
      eyeRightPupil.scale.setScalar(1.3);
      eyeRightPupil.position.set(eOffX, eY + 0.02, eZ + 0.055);
      bodyGroup.add(eyeRightPupil);

      // Subtle floor scanner halo ring
      const scannerRing = new THREE.Mesh(
        new THREE.RingGeometry(rWorld * 1.18, rWorld * 1.32, 28),
        new THREE.MeshBasicMaterial({
          color: isCore ? '#FBBF24' : '#FB7185',
          transparent: true,
          opacity: 0.44,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: true,
        })
      );
      scannerRing.rotation.x = -Math.PI / 2;
      scannerRing.position.y = 0.028;
      grp.add(scannerRing);

      // Tight, subtle floor reflection pool (zero haze)
      const lightPool = new THREE.Mesh(
        new THREE.PlaneGeometry(rWorld * 3.1, rWorld * 3.1),
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: isCore ? '#F59E0B' : '#F43F5E',
          transparent: true,
          opacity: 0.15,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        })
      );
      lightPool.rotation.x = -Math.PI / 2;
      lightPool.position.y = 0.015;
      grp.add(lightPool);

      dynamicVaultGroup.add(grp);
      targetVisuals.push({
        id: t.id,
        kind: t.kind,
        group: grp,
        bodyGroup,
        eyeLeftPupil,
        eyeRightPupil,
        scannerRing,
        lightPool,
      });
    }

    // 8. Bonus Vault Gems (Tier 3 Refractive Emerald Crystals)
    for (const g of vault.gems) {
      const grp = new THREE.Group();
      grp.position.set(vaultToWorldX(g.x), 0, vaultToWorldZ(g.y));
      const rWorld = g.r * RICOCHET_WORLD_SCALE;

      const gemMat = createRefractiveHeroGlassMaterial({
        color: '#6EE7B7',
        attenuationColor: '#10B981',
        emissive: '#10B981',
        emissiveIntensity: 0.45,
        ior: 1.58,
        thickness: 0.7,
        isSoftwareGl,
      });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(rWorld * 0.92, 0), gemMat);
      crystal.scale.set(0.85, 1.32, 0.85);
      crystal.position.y = 0.42;
      crystal.castShadow = true;
      grp.add(crystal);

      const glint = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: '#34D399',
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        })
      );
      glint.rotation.x = -Math.PI / 2;
      glint.position.y = 0.016;
      grp.add(glint);

      dynamicVaultGroup.add(grp);
      gemVisuals.push({ id: g.id, group: grp, crystal });
    }
  };

  const positionCylinderBetween = (
    mesh: THREE.Mesh,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    radius: number
  ) => {
    tempVecA.set(x1, y1, z1);
    tempVecB.set(x2, y2, z2);
    const dist = tempVecA.distanceTo(tempVecB);
    if (dist < 0.004) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(tempVecA).add(tempVecB).multiplyScalar(0.5);
    tempVecB.sub(tempVecA).normalize();
    tempQuat.setFromUnitVectors(upVec, tempVecB);
    mesh.quaternion.copy(tempQuat);
    mesh.scale.set(radius, dist, radius);
  };

  return {
    onInit: (ctx) => {
      root = ctx.rootGroup;
      isSoftwareGl = ctx.isSoftwareGl;

      slatePbr = createCleftSlateTextureSet('#0D182A', '#060C16', '#1E3A5F', 'rgba(148,163,184,0.1)', 17);
      metalPbr = createBrushedMetalTextureSet('#192234', false);
      sparkleTex = createInternalSparkleTexture();
      poolTex = createSoftLightPoolTexture();
      rippleTex = createFeatheredRippleTexture();

      segCylGeo = trackGeo(new THREE.CylinderGeometry(1, 1, 1, 8, 1, false));
      shardGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 0));
      eyeWhiteGeo = trackGeo(new THREE.SphereGeometry(0.072, 12, 10));
      eyePupilGeo = trackGeo(new THREE.SphereGeometry(0.04, 10, 8));
      puckDiscGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.31, 0.32, 24));
      puckRimGeo = trackGeo(new THREE.TorusGeometry(0.275, 0.036, 10, 28));

      stageGroup = new THREE.Group();
      dynamicVaultGroup = new THREE.Group();
      fxGroup = new THREE.Group();
      root.add(stageGroup, dynamicVaultGroup, fxGroup);

      buildArchitecturalTableFrame(stageGroup);

      // Initialize reusable Puck pool (up to 7 simultaneous pucks)
      puckPool = [];
      for (let i = 0; i < 7; i++) {
        const pv = createPuckVisual();
        fxGroup.add(pv.group);
        puckPool.push(pv);
      }

      // Initialize reusable luminous trail segment pool
      trailPool = [];
      for (let i = 0; i < MAX_TRAIL_SEGS; i++) {
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            color: '#00F0FF',
            transparent: true,
            opacity: 0.72,
            toneMapped: true,
          })
        );
        const mesh = new THREE.Mesh(segCylGeo, mat);
        mesh.visible = false;
        fxGroup.add(mesh);
        trailPool.push({ mesh, mat });
      }

      // Initialize live aiming trajectory laser pool + bounce dots + slingshot tether
      aimSegPool = [];
      for (let i = 0; i < MAX_AIM_SEGS; i++) {
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            color: '#00F0FF',
            transparent: true,
            opacity: 0.78,
            toneMapped: true,
          })
        );
        const mesh = new THREE.Mesh(segCylGeo, mat);
        mesh.visible = false;
        fxGroup.add(mesh);
        aimSegPool.push({ mesh, mat });
      }

      const dotGeo = trackGeo(new THREE.SphereGeometry(0.11, 12, 10));
      aimDotPool = [];
      for (let i = 0; i < MAX_AIM_DOTS; i++) {
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            color: '#67E8F9',
            transparent: true,
            opacity: 0.9,
          })
        );
        const mesh = new THREE.Mesh(dotGeo, mat);
        mesh.visible = false;
        fxGroup.add(mesh);
        aimDotPool.push({ mesh, mat });
      }

      slingLineMat = trackMat(
        new THREE.MeshBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.9 })
      );
      slingLineMesh = new THREE.Mesh(segCylGeo, slingLineMat);
      slingLineMesh.visible = false;
      fxGroup.add(slingLineMesh);

      slingHandleMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#E0F2FE',
          emissive: '#00F0FF',
          emissiveIntensity: 0.95,
          roughness: 0.15,
        })
      );
      slingHandleMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 16, 12)), slingHandleMat);
      slingHandleMesh.visible = false;
      fxGroup.add(slingHandleMesh);

      // Shockwaves pool (feathered ripples)
      const rippleGeo = trackGeo(new THREE.PlaneGeometry(2, 2));
      shockwavePool = [];
      for (let i = 0; i < MAX_SHOCKWAVES; i++) {
        const mat = trackMat(
          new THREE.MeshBasicMaterial({
            map: rippleTex,
            color: '#38BDF8',
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: true,
          })
        );
        const mesh = new THREE.Mesh(rippleGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.visible = false;
        fxGroup.add(mesh);
        shockwavePool.push({ mesh, mat });
      }

      // 3D tumbling crystal shard & confetti pool
      particlePool = [];
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#FFFFFF',
            emissive: '#38BDF8',
            emissiveIntensity: 0.55,
            roughness: 0.18,
            metalness: 0.25,
            transparent: true,
            opacity: 1,
          })
        );
        const mesh = new THREE.Mesh(shardGeo, mat);
        mesh.visible = false;
        fxGroup.add(mesh);
        particlePool.push({ mesh, mat });
      }

      // Build initial vault immediately
      const sim = deps.getSim();
      applyThemeAtmosphere(ctx, sim.vault.worldTheme);
      builtVaultKey = `${sim.vault.seedLabel}-${sim.vault.index}-${sim.vault.walls.length}-${sim.vault.targets.length}`;
      rebuildVaultProps(sim.vault);
    },

    onFrame: (ctx) => {
      const sim = deps.getSim();
      const vault = sim.vault;
      const elapsed = sim.elapsed;

      // 1. Update theme & rebuild vault meshes if stage changed
      applyThemeAtmosphere(ctx, vault.worldTheme);
      const nextKey = `${vault.seedLabel}-${vault.index}-${vault.walls.length}-${vault.targets.length}`;
      if (nextKey !== builtVaultKey) {
        builtVaultKey = nextKey;
        rebuildVaultProps(vault);
      }

      // 2. Sync perimeter rail LED impact flashes
      if (railTrimMats) {
        const st = WORLD_3D_STYLES[vault.worldTheme];
        const railFlashes = { top: 0, right: 0, bottom: 0, left: 0 };
        for (const w of vault.walls) {
          const edge = isOuterBoundaryWall(w);
          if (edge && w.flash) {
            railFlashes[edge] = Math.max(railFlashes[edge], w.flash);
          }
        }
        const idlePulse = 0.65 + Math.sin(elapsed * 2.2) * 0.1;
        for (const side of ['top', 'right', 'bottom', 'left'] as const) {
          const fl = railFlashes[side];
          const mat = railTrimMats[side];
          if (fl > 0.05) {
            mat.color.set('#E0F2FE');
            mat.emissive.set('#67E8F9');
            mat.emissiveIntensity = 0.85 + fl * 0.72;
          } else {
            mat.color.set(st.accentHex);
            mat.emissive.set(st.accentHex);
            mat.emissiveIntensity = idlePulse;
          }
        }
      }

      // 3. Position & animate launcher pad
      if (launcherGroup) {
        launcherGroup.position.set(vaultToWorldX(vault.launcher.x), 0, vaultToWorldZ(vault.launcher.y));
      }
      if (launcherRing) {
        const s = 1 + Math.sin(elapsed * 3.5) * 0.05;
        launcherRing.scale.set(s, s, 1);
      }
      if (launcherInnerRing) {
        launcherInnerRing.rotation.z = elapsed * 1.4;
      }

      // 4. Sync interior walls (glass shatter, laser disable, mirror & steel bounce flash)
      for (let i = 0; i < wallVisuals.length; i++) {
        const wv = wallVisuals[i];
        const w = vault.walls.find((item) => item.id === wv.id);
        if (!w) {
          wv.group.visible = false;
          continue;
        }
        if (w.kind === 'GLASS') {
          wv.group.visible = !w.broken;
        } else if (w.kind === 'LASER_GATE') {
          const active = w.active !== false;
          if (wv.beamMeshes) {
            const pulse = 1.0 + Math.sin(elapsed * 14) * 0.22;
            for (const bm of wv.beamMeshes) {
              bm.visible = active;
            }
            if (wv.flashMats[0]) wv.flashMats[0].emissiveIntensity = active ? pulse * 1.12 : 0.05;
            if (wv.flashMats[1]) {
              wv.flashMats[1].emissive.set(active ? '#F43F5E' : '#10B981');
              wv.flashMats[1].emissiveIntensity = active ? 1.0 : 0.45;
            }
          }
          if (wv.standbyMesh) wv.standbyMesh.visible = !active;
        } else if (w.kind === 'MIRROR') {
          const fl = w.flash || 0;
          if (wv.flashMats[0]) wv.flashMats[0].emissiveIntensity = 0.24 + fl * 0.9;
          if (wv.flashMats[1]) wv.flashMats[1].emissiveIntensity = 0.82 + fl * 0.85;
        } else if (w.kind === 'STEEL') {
          const fl = w.flash || 0;
          if (wv.flashMats[0]) wv.flashMats[0].emissiveIntensity = 0.16 + fl * 1.05;
        }
      }

      // 5. Sync Switches
      for (const sv of switchVisuals) {
        const swItem = vault.switches.find((item) => item.id === sv.id);
        if (!swItem) continue;
        const col = swItem.triggered ? '#10B981' : '#F59E0B';
        sv.domeMat.emissive.set(col);
        sv.domeMat.emissiveIntensity = swItem.triggered ? 0.55 : 0.72 + Math.sin(elapsed * 5) * 0.15;
        sv.ringMat.color.set(col);
        sv.ringMat.emissive.set(col);
        const sc = 1 + swItem.pulse * 0.22;
        sv.group.scale.set(sc, 1, sc);
      }

      // 6. Sync Portals
      for (const pv of portalVisuals) {
        pv.outerRing.rotation.z = elapsed * 2.2;
        pv.innerRing.rotation.z = -elapsed * 3.4;
        pv.innerRing.position.y = 0.24 + Math.sin(elapsed * 4.5) * 0.05;
      }

      // 7. Sync Pinball Bumpers
      for (const bv of bumperVisuals) {
        const bp = vault.bumpers.find((item) => item.id === bv.id);
        if (!bp) continue;
        const sc = 1 + bp.pulse * 0.24 + Math.sin(elapsed * 4 + bp.x) * 0.02;
        bv.group.scale.set(sc, 1 + bp.pulse * 0.18, sc);
        bv.cap.rotation.y = elapsed * 1.6;
      }

      // 8. Sync Refractive Prism Splitters
      for (const spv of splitterVisuals) {
        const sp = vault.splitters.find((item) => item.id === spv.id);
        if (!sp) continue;
        spv.crystal.rotation.y = elapsed * (sp.used ? 0.45 : 2.1);
        spv.crystal.position.y = (sp.used ? 0.34 : 0.54) + Math.sin(elapsed * 3.2 + sp.x) * 0.06;
        spv.gimbal.rotation.y = -elapsed * 1.4;
        spv.gimbal.rotation.x = Math.PI * 0.32 + Math.sin(elapsed * 2) * 0.25;
        const sc = (sp.used ? 0.74 : 1) + sp.pulse * 0.25;
        spv.group.scale.setScalar(sc);
        spv.crystalMat.emissiveIntensity = sp.used ? 0.12 : 0.42 + sp.pulse * 0.5;
      }

      // 9. Sync Gravity Magnets
      for (const mgv of magnetVisuals) {
        const mg = vault.magnets.find((item) => item.id === mgv.id);
        if (!mg) continue;
        mgv.core.rotation.y = elapsed * 1.6;
        const coreSc = 1 + mg.pulse * 0.18;
        mgv.core.scale.setScalar(coreSc);
        mgv.orbitRings.forEach((ring, idx) => {
          const ph = (elapsed * 0.65 + idx * 0.5) % 1;
          const s = Math.max(0.18, 1 - ph * 0.78);
          ring.scale.set(s, s, 1);
          const m = ring.material as THREE.MeshBasicMaterial;
          m.opacity = (1 - Math.abs(ph - 0.5) * 2) * 0.36;
        });
      }

      // 10. Sync Faceted Glassy Sentinel Drones & Vault Cores
      const activePucks = sim.pucks.filter((pk) => pk.active);
      for (const tv of targetVisuals) {
        const t = vault.targets.find((item) => item.id === tv.id);
        if (!t || !t.alive) {
          tv.group.visible = false;
          continue;
        }
        tv.group.visible = true;
        tv.group.position.set(vaultToWorldX(t.x), 0, vaultToWorldZ(t.y));

        // Track nearest active puck (or launcher) with cute expressive eyes & startled hop!
        let lookX = vault.launcher.x;
        let lookY = vault.launcher.y;
        let startled = false;
        let minDist = Infinity;
        for (const pk of activePucks) {
          const d = Math.hypot(pk.x - t.x, pk.y - t.y);
          if (d < minDist) {
            minDist = d;
            lookX = pk.x;
            lookY = pk.y;
            const toX = t.x - pk.x;
            const toY = t.y - pk.y;
            const spd = Math.hypot(pk.vx, pk.vy) || 1;
            const align = (toX * pk.vx + toY * pk.vy) / (Math.max(1, d) * spd);
            if (d < 195 && align > 0.6) startled = true;
          }
        }

        const targetYaw = Math.atan2(lookX - t.x, lookY - t.y);
        tv.bodyGroup.rotation.y = targetYaw;
        const hover = Math.sin(elapsed * 3.4 + t.baseX) * 0.055 + (startled ? 0.14 : 0);
        tv.bodyGroup.position.y = 0.44 + hover;
        const sc = startled ? 1.12 : 1.0;
        tv.bodyGroup.scale.setScalar(sc);

        const scanS = 1 + Math.sin(elapsed * 4.5 + t.baseX) * 0.08;
        tv.scannerRing.scale.set(scanS, scanS, 1);
      }

      // 11. Sync Bonus Gems
      for (const gv of gemVisuals) {
        const g = vault.gems.find((item) => item.id === gv.id);
        if (!g || g.collected) {
          gv.group.visible = false;
          continue;
        }
        gv.group.visible = true;
        gv.crystal.rotation.y = elapsed * 2.4 + g.x * 0.01;
        gv.crystal.position.y = 0.44 + Math.sin(elapsed * 3.8 + g.x) * 0.08;
      }

      // 12. Sync Active Pucks + Idle/Aiming/Cheering Mascot Puck on Launcher
      let puckSlot = 0;
      for (const pk of activePucks) {
        if (puckSlot >= puckPool.length) break;
        const pv = puckPool[puckSlot++];
        pv.group.visible = true;
        pv.group.position.set(vaultToWorldX(pk.x), 0, vaultToWorldZ(pk.y));
        applySkinToPuckVisual(pv, sim.skinId, elapsed, pk.fromSplitter);
        const yaw = Math.atan2(pk.vx, pk.vy);
        pv.group.rotation.y = yaw;
        const spdScale = sim.slowMoFactor < 0.65 ? 1.12 : 1.0;
        pv.group.scale.setScalar(spdScale);
      }

      if (
        (sim.phase === 'AIMING' || sim.phase === 'TITLE' || sim.phase === 'VAULT_CLEAR') &&
        puckSlot < puckPool.length
      ) {
        const pv = puckPool[puckSlot++];
        pv.group.visible = true;
        const cheerBounce = sim.phase === 'VAULT_CLEAR' ? Math.abs(Math.sin(elapsed * 9)) * 0.32 : 0;
        pv.group.position.set(vaultToWorldX(vault.launcher.x), cheerBounce, vaultToWorldZ(vault.launcher.y));
        applySkinToPuckVisual(pv, sim.skinId, elapsed, false);
        const dir = sim.dragging && sim.aimReady ? sim.aimDir : { x: 1, y: -0.2 };
        pv.group.rotation.y = Math.atan2(dir.x, dir.y);
        pv.group.scale.setScalar(1.04);
      }

      for (let i = puckSlot; i < puckPool.length; i++) {
        puckPool[i].group.visible = false;
      }

      // 13. Sync Luminous 3D Puck Trails
      let trailIdx = 0;
      for (const pk of activePucks) {
        if (pk.trail.length < 2) continue;
        for (let i = 1; i < pk.trail.length && trailIdx < trailPool.length; i++) {
          const t0 = pk.trail[i - 1];
          const t1 = pk.trail[i];
          if (Math.hypot(t1.x - t0.x, t1.y - t0.y) > 120) continue;
          const ratio = i / pk.trail.length;
          const slot = trailPool[trailIdx++];
          slot.mat.color.set(t1.color);
          slot.mat.opacity = ratio * 0.72;
          positionCylinderBetween(
            slot.mesh,
            vaultToWorldX(t0.x),
            0.24,
            vaultToWorldZ(t0.y),
            vaultToWorldX(t1.x),
            0.24,
            vaultToWorldZ(t1.y),
            0.03 + ratio * 0.085
          );
        }
      }
      for (let i = trailIdx; i < trailPool.length; i++) {
        trailPool[i].mesh.visible = false;
      }

      // 14. Sync Live 3D Aiming Laser Sight & Slingshot Pull Handle
      let segIdx = 0;
      let dotIdx = 0;
      if (sim.phase === 'AIMING' && sim.dragging && sim.aimReady) {
        if (sim.showAimGuide) {
          const paths = deps.getAimPreviewPaths();
          paths.forEach((path, pIdx) => {
            const pts = path.points;
            if (pts.length < 2) return;
            for (let i = 1; i < pts.length && segIdx < aimSegPool.length; i++) {
              // Dashed animated cadence so laser sight reads cleanly in 3D
              const a = pts[i - 1];
              const b = pts[i];
              const slot = aimSegPool[segIdx++];
              slot.mat.color.set(path.color);
              slot.mat.opacity = pIdx === 0 ? 0.78 : 0.58;
              positionCylinderBetween(
                slot.mesh,
                vaultToWorldX(a.x),
                0.28,
                vaultToWorldZ(a.y),
                vaultToWorldX(b.x),
                0.28,
                vaultToWorldZ(b.y),
                pIdx === 0 ? 0.044 : 0.034
              );

              // Detect sharp direction change (wall bounce / bumper deflection) and place crisp bounce marker dot
              if (i < pts.length - 1 && dotIdx < aimDotPool.length) {
                const c = pts[i + 1];
                const dx1 = b.x - a.x;
                const dy1 = b.y - a.y;
                const dx2 = c.x - b.x;
                const dy2 = c.y - b.y;
                const l1 = Math.hypot(dx1, dy1);
                const l2 = Math.hypot(dx2, dy2);
                if (l1 > 1 && l2 > 1) {
                  const dot = (dx1 * dx2 + dy1 * dy2) / (l1 * l2);
                  if (dot < 0.84) {
                    const dSlot = aimDotPool[dotIdx++];
                    dSlot.mesh.visible = true;
                    dSlot.mesh.position.set(vaultToWorldX(b.x), 0.3, vaultToWorldZ(b.y));
                    dSlot.mat.color.set(path.color);
                  }
                }
              }
            }
          });
        }

        // Slingshot pullback tether & bead
        const pullDist = Math.min(
          110,
          Math.hypot(sim.dragStart.x - sim.dragNow.x, sim.dragStart.y - sim.dragNow.y)
        );
        const px = vault.launcher.x - sim.aimDir.x * pullDist;
        const py = vault.launcher.y - sim.aimDir.y * pullDist;
        const slingCol = sim.shiftHeld ? '#FBBF24' : '#00F0FF';
        if (slingLineMesh && slingLineMat) {
          slingLineMat.color.set(slingCol);
          positionCylinderBetween(
            slingLineMesh,
            vaultToWorldX(vault.launcher.x),
            0.3,
            vaultToWorldZ(vault.launcher.y),
            vaultToWorldX(px),
            0.3,
            vaultToWorldZ(py),
            0.055
          );
        }
        if (slingHandleMesh && slingHandleMat) {
          slingHandleMesh.visible = true;
          slingHandleMesh.position.set(vaultToWorldX(px), 0.32, vaultToWorldZ(py));
          slingHandleMat.emissive.set(slingCol);
          slingHandleMat.color.set(sim.shiftHeld ? '#FEF3C7' : '#E0F2FE');
        }
      } else {
        if (slingLineMesh) slingLineMesh.visible = false;
        if (slingHandleMesh) slingHandleMesh.visible = false;
      }

      for (let i = segIdx; i < aimSegPool.length; i++) aimSegPool[i].mesh.visible = false;
      for (let i = dotIdx; i < aimDotPool.length; i++) aimDotPool[i].mesh.visible = false;

      // 15. Sync Feathered Shockwaves
      let swIdx = 0;
      for (const ring of sim.shockwaves) {
        if (swIdx >= shockwavePool.length) break;
        const slot = shockwavePool[swIdx++];
        slot.mesh.visible = true;
        slot.mesh.position.set(vaultToWorldX(ring.x), 0.05, vaultToWorldZ(ring.y));
        const rWorld = Math.max(0.15, ring.r * RICOCHET_WORLD_SCALE);
        slot.mesh.scale.set(rWorld, rWorld, 1);
        slot.mat.color.set(ring.color);
        slot.mat.opacity = Math.max(0, ring.life * 0.58);
      }
      for (let i = swIdx; i < shockwavePool.length; i++) shockwavePool[i].mesh.visible = false;

      // 16. Sync 3D Shards, Stars & Confetti Particles
      let pIdx = 0;
      for (const sh of sim.particles) {
        if (pIdx >= particlePool.length) break;
        const slot = particlePool[pIdx++];
        slot.mesh.visible = true;
        const lift = Math.sin(Math.min(1, 1 - sh.life) * Math.PI) * (sh.shape === 'CONFETTI' ? 1.4 : 0.72);
        slot.mesh.position.set(vaultToWorldX(sh.x), 0.24 + lift, vaultToWorldZ(sh.y));
        slot.mesh.rotation.set(sh.rot * 0.8, sh.rot, sh.rot * 0.5);
        const sBase = Math.max(0.25, sh.size * 0.12) * Math.max(0.2, sh.life);
        if (sh.shape === 'CONFETTI') {
          slot.mesh.scale.set(sBase * 1.4, sBase * 0.22, sBase * 0.9);
        } else if (sh.shape === 'LINE') {
          slot.mesh.scale.set(sBase * 1.8, sBase * 0.35, sBase * 0.35);
        } else {
          slot.mesh.scale.setScalar(sBase);
        }
        slot.mat.color.set(sh.color);
        slot.mat.emissive.set(sh.color);
        slot.mat.opacity = Math.max(0, Math.min(1, sh.life * 1.2));
      }
      for (let i = pIdx; i < particlePool.length; i++) particlePool[i].mesh.visible = false;

      // 17. Cinematic Slow-Mo Bullet-Cam Zoom & Micro Impact Shake
      const shakeWorld = sim.shakeTime > 0 ? Math.min(0.32, sim.shakeMag * 0.022) : 0;
      if (sim.slowMoFocus && sim.slowMoFactor < 0.85) {
        const zoomAmt = Math.min(0.76, (1 - sim.slowMoFactor) * 0.82);
        ctx.setFocusTarget({
          x: vaultToWorldX(sim.slowMoFocus.x),
          y: 0.45,
          z: vaultToWorldZ(sim.slowMoFocus.y),
          zoom: zoomAmt,
          shake: shakeWorld,
        });
      } else if (shakeWorld > 0.002) {
        ctx.setFocusTarget({
          x: 0,
          y: 0,
          z: 0,
          zoom: 0,
          shake: shakeWorld,
        });
      } else {
        ctx.setFocusTarget(null);
      }
    },

    onDispose: () => {
      if (dynamicVaultGroup) disposeGroupContents(dynamicVaultGroup);
      if (slatePbr) {
        slatePbr.dispose();
        slatePbr = null;
      }
      if (metalPbr) {
        metalPbr.dispose();
        metalPbr = null;
      }
      if (sparkleTex) {
        sparkleTex.dispose();
        sparkleTex = null;
      }
      if (poolTex) {
        poolTex.dispose();
        poolTex = null;
      }
      if (rippleTex) {
        rippleTex.dispose();
        rippleTex = null;
      }
      if (blueprintTex) {
        blueprintTex.dispose();
        blueprintTex = null;
      }
      for (const g of sharedGeos) g.dispose();
      for (const m of sharedMats) m.dispose();
      sharedGeos.length = 0;
      sharedMats.length = 0;

      // Also dispose puck-specific materials
      for (const pv of puckPool) {
        pv.bodyMat.dispose();
        pv.rimMat.dispose();
        pv.lightPoolMat.dispose();
      }
      puckPool = [];
    },
  };
}
