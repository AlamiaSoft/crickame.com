import * as THREE from 'three';
import type {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
  CameraPresetId,
} from '../components/Arcade3DStage';
import {
  createFeatheredRippleTexture,
  createSoftLightPoolTexture,
} from './arcade3DKit';
import { PolyTable } from './polyArena';
import { CrystalPrism, Prism3DSimState } from './prismGame';
import { PRISM_VAULT_H, PRISM_VAULT_W, PrismKind, PrismWorldTheme } from './prismStageGenerator';

export const PRISM_WORLD_SCALE = 0.0255;

export function prismVaultToWorldX(vx: number): number {
  return (vx - PRISM_VAULT_W * 0.5) * PRISM_WORLD_SCALE;
}

export function prismVaultToWorldZ(vy: number): number {
  return (vy - PRISM_VAULT_H * 0.5) * PRISM_WORLD_SCALE;
}

export function worldToPrismVault(wx: number, wz: number): { x: number; y: number } {
  return {
    x: wx / PRISM_WORLD_SCALE + PRISM_VAULT_W * 0.5,
    y: wz / PRISM_WORLD_SCALE + PRISM_VAULT_H * 0.5,
  };
}

export type PrismCameraPresetId = CameraPresetId;

export const PRISM_CAMERA_PRESETS: ArcadeCameraPreset[] = [
  {
    id: 'iso',
    label: 'Iso',
    position: [0, 18.4, 13.4],
    target: [0, -0.2, 0.72],
    fov: 40,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [0, 11.8, 17.0],
    target: [0, 0.25, -0.25],
    fov: 44,
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 23.2, 1.35],
    target: [0, 0, 0.2],
    fov: 38,
  },
];

export interface Prism3DAdapterDeps {
  getState: () => Prism3DSimState | null;
}

interface PrismVisualNode {
  group: THREE.Group;
  crystalGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh | null;
  haloMesh2: THREE.Mesh | null;
  badgeSprite: THREE.Sprite;
  badgeKey: string;
  kind: PrismKind;
  sides: number;
  baseRadius: number;
}

interface OrbVisualNode {
  group: THREE.Group;
  shellMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  poolMat: THREE.MeshBasicMaterial;
  trailMeshes: THREE.Mesh[];
  trailMats: THREE.MeshBasicMaterial[];
}

const PRISM_PALETTES: Record<
  PrismKind,
  {
    color: string;
    emissive: string;
    edgeHex: number;
    core: number;
    poolHex: number;
    badgeBg: string;
    badgeBorder: string;
  }
> = {
  CRYSTAL: {
    color: '#38bdf8',
    emissive: '#0369a1',
    edgeHex: 0xbaf2ff,
    core: 0xe0f2fe,
    poolHex: 0x38bdf8,
    badgeBg: 'rgba(6, 20, 40, 0.92)',
    badgeBorder: '#38bdf8',
  },
  NOVA: {
    color: '#fbbf24',
    emissive: '#d97706',
    edgeHex: 0xfef3c7,
    core: 0xfffbeb,
    poolHex: 0xf59e0b,
    badgeBg: 'rgba(42, 20, 6, 0.94)',
    badgeBorder: '#fbbf24',
  },
  SPLITTER: {
    color: '#10b981',
    emissive: '#047857',
    edgeHex: 0xa7f3d0,
    core: 0xecfdf5,
    poolHex: 0x34d399,
    badgeBg: 'rgba(6, 36, 28, 0.94)',
    badgeBorder: '#34d399',
  },
  ARMOR: {
    color: '#a855f7',
    emissive: '#6d28d9',
    edgeHex: 0xe9d5ff,
    core: 0xf5f3ff,
    poolHex: 0xa855f7,
    badgeBg: 'rgba(28, 12, 48, 0.94)',
    badgeBorder: '#c084fc',
  },
  BOSS: {
    color: '#f43f5e',
    emissive: '#be123c',
    edgeHex: 0xffe4e6,
    core: 0xffffff,
    poolHex: 0xf43f5e,
    badgeBg: 'rgba(54, 10, 26, 0.96)',
    badgeBorder: '#fb7185',
  },
};

const _color = new THREE.Color();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function disposeObjectTree(
  root: THREE.Object3D,
  skipGeos?: ReadonlySet<THREE.BufferGeometry | null>,
  skipMats?: ReadonlySet<THREE.Material | null>
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && (!skipGeos || !skipGeos.has(mesh.geometry))) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          if (!skipMats || !skipMats.has(m)) m.dispose();
        });
      } else if (!skipMats || !skipMats.has(mesh.material)) {
        mesh.material.dispose();
      }
    }
  });
}

/**
 * Create a clean, ultra-smooth cut-crystal gem material with crisp flat-shaded jewel facets,
 * clearcoat polish, and zero noisy/grainy surface texture.
 */
function createPolishedGemMaterial(
  kind: PrismKind,
  isSoftwareGl: boolean
): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial {
  const pal = PRISM_PALETTES[kind];
  const emissiveStrength =
    kind === 'BOSS' ? 0.72 : kind === 'NOVA' ? 0.65 : kind === 'SPLITTER' ? 0.52 : 0.44;
  const opacity = kind === 'ARMOR' ? 0.92 : 0.86;

  if (isSoftwareGl) {
    return new THREE.MeshStandardMaterial({
      color: pal.color,
      emissive: pal.emissive,
      emissiveIntensity: emissiveStrength,
      roughness: 0.08,
      metalness: 0.16,
      transparent: true,
      opacity,
      flatShading: true,
    });
  }

  return new THREE.MeshPhysicalMaterial({
    color: pal.color,
    emissive: pal.emissive,
    emissiveIntensity: emissiveStrength,
    roughness: 0.045,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.56,
    reflectivity: 1.0,
    transparent: true,
    opacity,
    flatShading: true,
    envMapIntensity: 1.45,
  });
}

/** Build a jewel-cut faceted crystal LatheGeometry with clean pavilion, girdle, crown & flat table */
function createCutGemGeometry(kind: PrismKind, radius: number, height: number, sides: number): THREE.LatheGeometry {
  const r = radius;
  const h = height;
  let pts: THREE.Vector2[];

  if (kind === 'BOSS') {
    // Tall cathedral-cut sovereign gem with double-stepped crown
    pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(r * 0.62, 0),
      new THREE.Vector2(r * 0.96, h * 0.24),
      new THREE.Vector2(r * 1.02, h * 0.44),
      new THREE.Vector2(r * 0.84, h * 0.72),
      new THREE.Vector2(r * 0.56, h * 0.9),
      new THREE.Vector2(r * 0.32, h),
      new THREE.Vector2(0.001, h),
    ];
  } else if (kind === 'NOVA') {
    // Radiant spire-cut crystal with dramatic flared mid-girdle
    pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(r * 0.54, 0),
      new THREE.Vector2(r * 0.98, h * 0.36),
      new THREE.Vector2(r * 0.92, h * 0.54),
      new THREE.Vector2(r * 0.46, h * 0.88),
      new THREE.Vector2(0.001, h * 1.04),
    ];
  } else if (kind === 'SPLITTER') {
    // Sleek optical tri-prism with sharp chamfered crown
    pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(r * 0.88, 0),
      new THREE.Vector2(r * 0.96, h * 0.22),
      new THREE.Vector2(r * 0.9, h * 0.68),
      new THREE.Vector2(r * 0.52, h * 0.94),
      new THREE.Vector2(r * 0.28, h),
      new THREE.Vector2(0.001, h),
    ];
  } else if (kind === 'ARMOR') {
    // Broad chamfered bastion shield-cut jewel
    pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(r * 0.84, 0),
      new THREE.Vector2(r * 1.0, h * 0.22),
      new THREE.Vector2(r * 1.0, h * 0.64),
      new THREE.Vector2(r * 0.74, h * 0.9),
      new THREE.Vector2(r * 0.56, h),
      new THREE.Vector2(0.001, h),
    ];
  } else {
    // Classic emerald/brilliant-cut gem with flat polished crown table
    pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(r * 0.68, 0),
      new THREE.Vector2(r * 0.98, h * 0.32),
      new THREE.Vector2(r * 0.96, h * 0.56),
      new THREE.Vector2(r * 0.66, h * 0.88),
      new THREE.Vector2(r * 0.44, h),
      new THREE.Vector2(0.001, h),
    ];
  }

  const geo = new THREE.LatheGeometry(pts, Math.max(3, sides));
  geo.computeVertexNormals();
  return geo;
}

/** Build a smooth precision-turned metallic socket base for a prism */
function createTurnedPedestalGeometry(radius: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius * 1.12, 0),
    new THREE.Vector2(radius * 1.12, 0.045),
    new THREE.Vector2(radius * 1.02, 0.1),
    new THREE.Vector2(radius * 0.92, 0.13),
    new THREE.Vector2(radius * 0.76, 0.13),
    new THREE.Vector2(0.001, 0.11),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

/** Create a smooth stadium/pill 2D shape for the beveled launch pad chassis */
function createStadiumShape(width: number, depth: number): THREE.Shape {
  const r = Math.min(depth * 0.5, width * 0.35);
  const hw = Math.max(0.05, width * 0.5 - r);
  const s = new THREE.Shape();
  s.absarc(hw, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-hw, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  s.closePath();
  return s;
}

/** Create a clean chamfered cross-section rail mesh along X of length L */
function createChamferedRailGeometry(length: number, height: number, thickness: number): THREE.ExtrudeGeometry {
  const ht = thickness * 0.5;
  const bevel = Math.min(0.075, thickness * 0.24, height * 0.18);
  const profile = new THREE.Shape();
  profile.moveTo(-ht, 0);
  profile.lineTo(ht, 0);
  profile.lineTo(ht, height - bevel);
  profile.lineTo(ht - bevel, height);
  profile.lineTo(-ht + bevel, height);
  profile.lineTo(-ht, height - bevel);
  profile.closePath();

  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 1,
  });
  // Extrude runs along +Z; rotate so it runs along X centered at 0
  geo.translate(0, 0, -length * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Generate a subtle, sleek honed-obsidian radial floor texture (smooth studio finish, zero rough speckle) */
function createHonedVaultFloorTexture(innerHex: string, outerHex: string, accentHex: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.45, 24, size * 0.5, size * 0.5, size * 0.56);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(1, outerHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine architectural hairline grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = step; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Subtle concentric harmonic vault rings
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.09;
  ctx.lineWidth = 1.5;
  for (const r of [90, 165, 230]) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.46, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createPrism3DAdapter(deps: Prism3DAdapterDeps): Arcade3DAdapter {
  let ctxRef: Arcade3DContext | null = null;
  let rootGroup: THREE.Group | null = null;
  let vaultGroup: THREE.Group | null = null;
  let prismsGroup: THREE.Group | null = null;
  let orbsGroup: THREE.Group | null = null;
  let effectsGroup: THREE.Group | null = null;
  let aimGroup: THREE.Group | null = null;

  let poolTex: THREE.CanvasTexture | null = null;
  let rippleTex: THREE.CanvasTexture | null = null;
  let floorTex: THREE.CanvasTexture | null = null;

  let prismMaterials: Record<PrismKind, THREE.Material> | null = null;
  let prismEdgeMaterials: Record<PrismKind, THREE.LineBasicMaterial> | null = null;
  let baseRingMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let chromeCollarMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let drainMat: THREE.MeshBasicMaterial | null = null;
  let railTrimMat: THREE.MeshStandardMaterial | null = null;
  let pylonCrystalMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;

  // Sculpted Launch Pad (rebuilt cleanly at exact width — zero non-uniform stretching!)
  let paddleGroup: THREE.Group | null = null;
  let paddleChassisMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let paddleChromeMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let paddleCoreMat: THREE.MeshStandardMaterial | null = null;
  let paddleGlassMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let paddlePoolMat: THREE.MeshBasicMaterial | null = null;

  // Upgraded Cue Launcher Orb + Dual Aim Rings
  let cueGroup: THREE.Group | null = null;
  let cueRingOuter: THREE.Mesh | null = null;
  let cueRingInner: THREE.Mesh | null = null;
  let cueCoreMat: THREE.MeshStandardMaterial | null = null;
  let cuePoolMat: THREE.MeshBasicMaterial | null = null;

  // Aim sightline pool (up to 3 bounce segments + 2 bank impact rings)
  const aimBeams: THREE.Mesh[] = [];
  const aimBeamMats: THREE.MeshBasicMaterial[] = [];
  const aimNodes: THREE.Mesh[] = [];
  const aimNodeMats: THREE.MeshBasicMaterial[] = [];

  // Shared geometries
  let shardGeo: THREE.OctahedronGeometry | null = null;
  let ringGeo: THREE.PlaneGeometry | null = null;
  let orbCoreGeo: THREE.SphereGeometry | null = null;
  let orbShellGeo: THREE.SphereGeometry | null = null;
  let trailDotGeo: THREE.SphereGeometry | null = null;
  let poolPlaneGeo: THREE.PlaneGeometry | null = null;
  let innerCoreGeo: THREE.OctahedronGeometry | null = null;
  let bossHaloGeo: THREE.TorusGeometry | null = null;
  let novaRingGeo: THREE.TorusGeometry | null = null;

  // Pools
  const prismNodes = new Map<number, PrismVisualNode>();
  const badgeCache = new Map<string, THREE.CanvasTexture>();
  const orbPool: OrbVisualNode[] = [];
  const shardPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  const ringPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  let builtVaultRevision = -1;
  let activeThemeId: string | null = null;
  let builtPaddleWidth = -1;

  function getBadgeTexture(kind: PrismKind, hp: number): THREE.CanvasTexture {
    const key = `${kind}:${hp}`;
    const existing = badgeCache.get(key);
    if (existing) return existing;

    const pal = PRISM_PALETTES[kind];
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const c = canvas.getContext('2d')!;

    c.clearRect(0, 0, 128, 128);
    // Clean glass pill badge with subtle glow ring
    c.beginPath();
    c.arc(64, 64, 40, 0, Math.PI * 2);
    c.fillStyle = pal.badgeBg;
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = pal.badgeBorder;
    c.stroke();

    c.beginPath();
    c.arc(64, 64, 34, 0, Math.PI * 2);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    c.stroke();

    const text =
      kind === 'BOSS'
        ? `◆${hp}`
        : kind === 'NOVA'
          ? `★${hp}`
          : kind === 'SPLITTER'
            ? `+${hp}`
            : String(hp);

    c.fillStyle = '#ffffff';
    c.font =
      hp >= 10 || kind !== 'CRYSTAL'
        ? '900 36px "JetBrains Mono", monospace'
        : '900 44px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 64, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    badgeCache.set(key, tex);
    return tex;
  }

  function hexNumToCss(n: number): string {
    return `#${n.toString(16).padStart(6, '0')}`;
  }

  function applyWorldAtmosphere(theme: PrismWorldTheme): void {
    if (!ctxRef || activeThemeId === theme.id) return;
    activeThemeId = theme.id;
    ctxRef.setAtmosphere({
      backgroundHex: hexNumToCss(theme.bgHex),
      fogHex: hexNumToCss(theme.fogHex),
      fogDensity: 0.011,
      keyLightHex: hexNumToCss(theme.keyLightHex),
      keyLightIntensity: 2.55,
      rimLightHex: hexNumToCss(theme.rimLightHex),
      rimLightIntensity: 2.75,
      envIntensity: 1.05,
      exposure: 1.08,
    });
    ctxRef.setBackdropAccent(hexNumToCss(theme.backdropAccentHex));
    if (railTrimMat) {
      railTrimMat.color.set(theme.railHex);
      railTrimMat.emissive.set(theme.railEmissiveHex);
    }
    if (pylonCrystalMat) {
      pylonCrystalMat.color.set(theme.accentHex);
      pylonCrystalMat.emissive.set(theme.railEmissiveHex);
    }
    if (drainMat) {
      drainMat.color.set(theme.drainHex);
    }
    if (cueCoreMat) {
      cueCoreMat.color.set(theme.railHex);
      cueCoreMat.emissive.set(theme.railEmissiveHex);
    }
    if (cuePoolMat) {
      cuePoolMat.color.set(theme.railHex);
    }
  }

  function getSharedSkipSets(): {
    geos: Set<THREE.BufferGeometry | null>;
    mats: Set<THREE.Material | null>;
  } {
    const geos = new Set<THREE.BufferGeometry | null>([
      shardGeo,
      ringGeo,
      orbCoreGeo,
      orbShellGeo,
      trailDotGeo,
      poolPlaneGeo,
      innerCoreGeo,
      bossHaloGeo,
      novaRingGeo,
    ]);
    const mats = new Set<THREE.Material | null>([
      baseRingMat,
      chromeCollarMat,
      drainMat,
      railTrimMat,
      pylonCrystalMat,
      paddleChassisMat,
      paddleChromeMat,
      paddleCoreMat,
      paddleGlassMat,
      paddlePoolMat,
    ]);
    if (prismMaterials) {
      Object.values(prismMaterials).forEach((m) => mats.add(m));
    }
    if (prismEdgeMaterials) {
      Object.values(prismEdgeMaterials).forEach((m) => mats.add(m));
    }
    return { geos, mats };
  }

  function rebuildVaultGeometry(poly: PolyTable, theme: PrismWorldTheme): void {
    if (!vaultGroup || !ctxRef) return;

    const { geos, mats } = getSharedSkipSets();
    while (vaultGroup.children.length > 0) {
      const child = vaultGroup.children.pop()!;
      disposeObjectTree(child, geos, mats);
    }
    if (floorTex) {
      floorTex.dispose();
      floorTex = null;
    }

    // 1. Sleek Honed-Obsidian Polygon Floor Slab (smooth studio reflection, zero rough noise)
    const shape = new THREE.Shape();
    poly.verts.forEach((v, idx) => {
      const wx = prismVaultToWorldX(v.x);
      const wz = prismVaultToWorldZ(v.y);
      if (idx === 0) shape.moveTo(wx, -wz);
      else shape.lineTo(wx, -wz);
    });
    shape.closePath();

    const floorGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.4,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.1,
      bevelSegments: 3,
    });
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, -0.42, 0);

    // Normalize UVs smoothly across the polygon table [-8, 8] -> [0, 1]
    const posAttr = floorGeo.attributes.position;
    const uvAttr = floorGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      uvAttr.setXY(i, posAttr.getX(i) / 16.5 + 0.5, posAttr.getZ(i) / 18 + 0.5);
    }
    uvAttr.needsUpdate = true;

    floorTex = createHonedVaultFloorTexture(
      theme.floorInnerHex,
      theme.floorOuterHex,
      theme.accentHex
    );

    const floorMat = ctxRef.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.28,
          metalness: 0.34,
        })
      : new THREE.MeshPhysicalMaterial({
          map: floorTex,
          roughness: 0.26,
          metalness: 0.32,
          clearcoat: 0.55,
          clearcoatRoughness: 0.18,
          envMapIntensity: 0.95,
        });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    vaultGroup.add(floorMesh);

    // 2. Dark anodized architectural pedestal skirt underneath the vault
    const underPedestalGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.05,
      bevelEnabled: false,
    });
    underPedestalGeo.rotateX(-Math.PI / 2);
    underPedestalGeo.translate(0, -1.5, 0);
    const underPedestalMat = new THREE.MeshStandardMaterial({
      color: '#090d18',
      roughness: 0.42,
      metalness: 0.65,
    });
    const underPedestal = new THREE.Mesh(underPedestalGeo, underPedestalMat);
    vaultGroup.add(underPedestal);

    // 3. Machined Chamfered Perimeter Rails + Glowing Neon Top Light Guide
    const railBodyMat = ctxRef.isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: '#182234',
          roughness: 0.24,
          metalness: 0.82,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#182234',
          roughness: 0.2,
          metalness: 0.86,
          clearcoat: 0.65,
          clearcoatRoughness: 0.14,
        });

    if (!railTrimMat) {
      railTrimMat = new THREE.MeshStandardMaterial({
        color: theme.railHex,
        emissive: theme.railEmissiveHex,
        emissiveIntensity: 1.5,
        roughness: 0.12,
        metalness: 0.1,
      });
    } else {
      railTrimMat.color.set(theme.railHex);
      railTrimMat.emissive.set(theme.railEmissiveHex);
    }

    if (!drainMat) {
      drainMat = new THREE.MeshBasicMaterial({
        color: theme.drainHex,
        transparent: true,
        opacity: 0.78,
      });
    } else {
      drainMat.color.set(theme.drainHex);
    }

    for (const edge of poly.edges) {
      const ax = prismVaultToWorldX(edge.a.x);
      const az = prismVaultToWorldZ(edge.a.y);
      const bx = prismVaultToWorldX(edge.b.x);
      const bz = prismVaultToWorldZ(edge.b.y);
      const dx = bx - ax;
      const dz = bz - az;
      const length = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const nx = edge.nx;
      const nz = edge.ny;

      if (edge.isDrain) {
        const drainGeo = new THREE.CapsuleGeometry(0.045, Math.max(0.1, length - 0.1), 8, 16);
        drainGeo.rotateZ(Math.PI / 2);
        const drainMesh = new THREE.Mesh(drainGeo, drainMat);
        drainMesh.position.set(mx, 0.055, mz);
        drainMesh.rotation.y = -angle;
        vaultGroup.add(drainMesh);
      } else {
        const railThickness = 0.36;
        const railHeight = 0.58;
        const railGeo = createChamferedRailGeometry(length + 0.12, railHeight, railThickness);
        const railMesh = new THREE.Mesh(railGeo, railBodyMat);
        railMesh.position.set(
          mx - nx * (railThickness * 0.5),
          -0.04,
          mz - nz * (railThickness * 0.5)
        );
        railMesh.rotation.y = -angle;
        railMesh.castShadow = true;
        railMesh.receiveShadow = true;
        vaultGroup.add(railMesh);

        // Smooth cylindrical luminous top rail tube
        const trimGeo = new THREE.CapsuleGeometry(0.048, Math.max(0.1, length), 8, 16);
        trimGeo.rotateZ(Math.PI / 2);
        const trimMesh = new THREE.Mesh(trimGeo, railTrimMat);
        trimMesh.position.set(mx - nx * 0.12, railHeight - 0.02, mz - nz * 0.12);
        trimMesh.rotation.y = -angle;
        vaultGroup.add(trimMesh);
      }
    }

    // 4. Sculpted Corner Crystal Pylons at every polygon vertex
    if (!pylonCrystalMat) {
      pylonCrystalMat = ctxRef.isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: theme.accentHex,
            emissive: theme.railEmissiveHex,
            emissiveIntensity: 1.0,
            roughness: 0.1,
            metalness: 0.15,
            flatShading: true,
          })
        : new THREE.MeshPhysicalMaterial({
            color: theme.accentHex,
            emissive: theme.railEmissiveHex,
            emissiveIntensity: 1.05,
            roughness: 0.05,
            metalness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            flatShading: true,
          });
    } else {
      pylonCrystalMat.color.set(theme.accentHex);
      pylonCrystalMat.emissive.set(theme.railEmissiveHex);
    }

    const pylonBasePts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.32, 0),
      new THREE.Vector2(0.32, 0.1),
      new THREE.Vector2(0.24, 0.5),
      new THREE.Vector2(0.28, 0.56),
      new THREE.Vector2(0.2, 0.62),
      new THREE.Vector2(0.001, 0.62),
    ];
    const pylonBaseGeo = new THREE.LatheGeometry(pylonBasePts, 24);
    const pylonGemGeo = new THREE.OctahedronGeometry(0.2, 0);

    for (const v of poly.verts) {
      const vx = prismVaultToWorldX(v.x);
      const vz = prismVaultToWorldZ(v.y);
      const base = new THREE.Mesh(pylonBaseGeo, railBodyMat);
      base.position.set(vx, -0.02, vz);
      base.castShadow = true;
      vaultGroup.add(base);

      const gem = new THREE.Mesh(pylonGemGeo, pylonCrystalMat);
      gem.position.set(vx, 0.78, vz);
      gem.scale.set(0.82, 1.35, 0.82);
      vaultGroup.add(gem);
    }
  }

  function createPrismNode(p: CrystalPrism): PrismVisualNode {
    const pal = PRISM_PALETTES[p.kind];
    const group = new THREE.Group();

    const rWorld = p.r * PRISM_WORLD_SCALE;
    const height =
      p.kind === 'BOSS'
        ? 1.52
        : p.kind === 'NOVA'
          ? 1.18
          : p.kind === 'ARMOR'
            ? 1.02
            : p.kind === 'SPLITTER'
              ? 1.06
              : 0.96;
    const segs = Math.max(3, p.sides);

    // 1. Soft colored floor light pool beneath the crystal
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex!,
      color: pal.poolHex,
      transparent: true,
      opacity: p.kind === 'BOSS' ? 0.48 : 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poolMesh = new THREE.Mesh(poolPlaneGeo!, poolMat);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.y = 0.018;
    poolMesh.scale.setScalar(rWorld * 2.55);
    group.add(poolMesh);

    // 2. Precision-turned obsidian-chrome pedestal socket + luminous accent collar
    const baseGeo = createTurnedPedestalGeometry(rWorld);
    const baseMesh = new THREE.Mesh(baseGeo, baseRingMat!);
    baseMesh.receiveShadow = true;
    baseMesh.castShadow = true;
    group.add(baseMesh);

    const collarGeo = new THREE.TorusGeometry(rWorld * 0.92, 0.024, 10, 28);
    collarGeo.rotateX(Math.PI / 2);
    const collarMat = new THREE.MeshBasicMaterial({
      color: pal.edgeHex,
      transparent: true,
      opacity: 0.78,
    });
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.position.y = 0.135;
    group.add(collarMesh);

    // 3. Sculpted Cut-Crystal Gem Group
    const crystalGroup = new THREE.Group();
    crystalGroup.position.y = 0.14;
    group.add(crystalGroup);

    const gemGeo = createCutGemGeometry(p.kind, rWorld * 0.94, height, segs);
    const gemMesh = new THREE.Mesh(gemGeo, prismMaterials![p.kind]);
    gemMesh.castShadow = true;
    crystalGroup.add(gemMesh);

    // Crisp glowing jewel facet edge highlights (makes every cut facet razor-sharp!)
    const edgesGeo = new THREE.EdgesGeometry(gemGeo, 18);
    const edgesLines = new THREE.LineSegments(edgesGeo, prismEdgeMaterials![p.kind]);
    crystalGroup.add(edgesLines);

    // Armored prisms get a sleek dark-chrome faceted bastion collar around the lower girdle
    if (p.kind === 'ARMOR') {
      const armorBandGeo = new THREE.TorusGeometry(rWorld * 0.92, 0.055, 8, segs);
      armorBandGeo.rotateX(Math.PI / 2);
      const armorBand = new THREE.Mesh(armorBandGeo, chromeCollarMat!);
      armorBand.position.y = height * 0.32;
      crystalGroup.add(armorBand);
    }

    // Glowing inner crystal heart
    const coreMat = new THREE.MeshBasicMaterial({
      color: pal.core,
      transparent: true,
      opacity: 0.92,
    });
    const coreMesh = new THREE.Mesh(innerCoreGeo!, coreMat);
    coreMesh.position.y = height * 0.46;
    coreMesh.scale.set(rWorld * 0.36, rWorld * 0.52, rWorld * 0.36);
    crystalGroup.add(coreMesh);

    // Orbital energy rings for BOSS (dual rings) and NOVA (single golden halo)
    let haloMesh: THREE.Mesh | null = null;
    let haloMesh2: THREE.Mesh | null = null;
    if (p.kind === 'BOSS') {
      const haloMat1 = new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.85,
      });
      haloMesh = new THREE.Mesh(bossHaloGeo!, haloMat1);
      haloMesh.position.y = height * 0.58;
      haloMesh.scale.setScalar(rWorld * 1.42);
      group.add(haloMesh);

      const haloMat2 = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.72,
      });
      haloMesh2 = new THREE.Mesh(bossHaloGeo!, haloMat2);
      haloMesh2.position.y = height * 0.58;
      haloMesh2.scale.setScalar(rWorld * 1.18);
      group.add(haloMesh2);
    } else if (p.kind === 'NOVA') {
      const novaMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.72,
      });
      haloMesh = new THREE.Mesh(novaRingGeo!, novaMat);
      haloMesh.position.y = height * 0.5;
      haloMesh.scale.setScalar(rWorld * 1.24);
      group.add(haloMesh);
    }

    // 4. Crisp Floating HP Badge Sprite
    const badgeKey = `${p.kind}:${p.hp}`;
    const spriteMat = new THREE.SpriteMaterial({
      map: getBadgeTexture(p.kind, p.hp),
      transparent: true,
      depthTest: false,
    });
    const badgeSprite = new THREE.Sprite(spriteMat);
    badgeSprite.position.set(0, height + 0.5, 0);
    const badgeScale = p.kind === 'BOSS' ? 1.12 : 0.82;
    badgeSprite.scale.set(badgeScale, badgeScale, 1);
    badgeSprite.renderOrder = 10;
    group.add(badgeSprite);

    prismsGroup!.add(group);
    return {
      group,
      crystalGroup,
      coreMesh,
      haloMesh,
      haloMesh2,
      badgeSprite,
      badgeKey,
      kind: p.kind,
      sides: p.sides,
      baseRadius: p.r,
    };
  }

  /**
   * Build / rebuild the precision sculpted Launch Pad at exact world width
   * so side thruster pods, bevels, and plasma tube stay 100% undistorted!
   */
  function rebuildPaddleMesh(widthWorld: number): void {
    if (!paddleGroup || !paddleChassisMat || !paddleChromeMat || !paddleCoreMat || !paddleGlassMat || !paddlePoolMat) {
      return;
    }

    const { geos, mats } = getSharedSkipSets();
    while (paddleGroup.children.length > 0) {
      const child = paddleGroup.children.pop()!;
      disposeObjectTree(child, geos, mats);
    }

    const w = Math.max(1.8, widthWorld);
    const depth = 0.5;
    const halfSpan = Math.max(0.5, w * 0.5 - 0.16);

    // 1. Sleek Beveled Stadium Titanium Chassis
    const chassisShape = createStadiumShape(w, depth);
    const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 4,
      curveSegments: 20,
    });
    chassisGeo.rotateX(-Math.PI / 2);
    chassisGeo.translate(0, 0.06, 0);
    const chassisMesh = new THREE.Mesh(chassisGeo, paddleChassisMat);
    chassisMesh.castShadow = true;
    chassisMesh.receiveShadow = true;
    paddleGroup.add(chassisMesh);

    // 2. Raised Machined Chrome Spine Plate on top
    const spineShape = createStadiumShape(w * 0.72, depth * 0.48);
    const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 16,
    });
    spineGeo.rotateX(-Math.PI / 2);
    spineGeo.translate(0, 0.27, 0.04);
    const spineMesh = new THREE.Mesh(spineGeo, paddleChromeMat);
    paddleGroup.add(spineMesh);

    // 3. Front-Facing Luminous Plasma Deflector Tube + Glossy Glass Cowling
    const tubeLen = Math.max(0.6, w - 0.62);
    const coreTubeGeo = new THREE.CapsuleGeometry(0.068, tubeLen, 10, 20);
    coreTubeGeo.rotateZ(Math.PI / 2);
    const coreTube = new THREE.Mesh(coreTubeGeo, paddleCoreMat);
    coreTube.position.set(0, 0.22, -depth * 0.34);
    paddleGroup.add(coreTube);

    const glassCowlingGeo = new THREE.CapsuleGeometry(0.105, tubeLen + 0.04, 12, 22);
    glassCowlingGeo.rotateZ(Math.PI / 2);
    const glassCowling = new THREE.Mesh(glassCowlingGeo, paddleGlassMat);
    glassCowling.position.set(0, 0.22, -depth * 0.34);
    paddleGroup.add(glassCowling);

    // 4. Twin Perfectly-Round Turned Emitter Pods at Left & Right Ends
    const podPts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.24, 0),
      new THREE.Vector2(0.26, 0.08),
      new THREE.Vector2(0.23, 0.26),
      new THREE.Vector2(0.18, 0.34),
      new THREE.Vector2(0.001, 0.36),
    ];
    const podGeo = new THREE.LatheGeometry(podPts, 28);
    const podRingGeo = new THREE.TorusGeometry(0.21, 0.032, 10, 28);
    podRingGeo.rotateX(Math.PI / 2);

    for (const side of [-1, 1]) {
      const px = side * halfSpan;
      const pod = new THREE.Mesh(podGeo, paddleChromeMat);
      pod.position.set(px, 0.04, 0);
      pod.castShadow = true;
      paddleGroup.add(pod);

      const glowRing = new THREE.Mesh(podRingGeo, paddleCoreMat);
      glowRing.position.set(px, 0.24, 0);
      paddleGroup.add(glowRing);
    }

    // 5. Center Launch Alignment Emitter Bezel
    const notchGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.08, 24);
    const notch = new THREE.Mesh(notchGeo, paddleCoreMat);
    notch.position.set(0, 0.33, -0.02);
    paddleGroup.add(notch);

    // 6. Soft Floor Light Pool underneath the Launch Pad
    const pool = new THREE.Mesh(poolPlaneGeo!, paddlePoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.02;
    pool.scale.set(w * 1.25, 1.35, 1);
    paddleGroup.add(pool);
  }

  function initPaddleMaterials(isSoftwareGl: boolean): void {
    if (!rootGroup || !poolTex) return;
    paddleGroup = new THREE.Group();

    paddleChassisMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: '#141e30',
          roughness: 0.24,
          metalness: 0.85,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#141e30',
          roughness: 0.18,
          metalness: 0.88,
          clearcoat: 0.85,
          clearcoatRoughness: 0.1,
        });

    paddleChromeMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: '#64748b',
          roughness: 0.2,
          metalness: 0.92,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#94a3b8',
          roughness: 0.14,
          metalness: 0.95,
          clearcoat: 0.9,
          clearcoatRoughness: 0.08,
        });

    paddleCoreMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.75,
      roughness: 0.1,
      metalness: 0.1,
    });

    paddleGlassMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: '#bae6fd',
          emissive: '#0891b2',
          emissiveIntensity: 0.4,
          roughness: 0.08,
          transparent: true,
          opacity: 0.45,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#e0f2fe',
          emissive: '#0891b2',
          emissiveIntensity: 0.35,
          roughness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          transparent: true,
          opacity: 0.42,
        });

    paddlePoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    rootGroup.add(paddleGroup);
  }

  function buildCueVisual(): void {
    if (!rootGroup || !poolTex) return;
    cueGroup = new THREE.Group();

    cueCoreMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#0891b2',
      emissiveIntensity: 1.65,
      roughness: 0.08,
      metalness: 0.12,
    });

    const innerWhite = new THREE.Mesh(orbCoreGeo!, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    innerWhite.position.y = 0.3;
    cueGroup.add(innerWhite);

    const sphere = new THREE.Mesh(orbShellGeo!, cueCoreMat);
    sphere.position.y = 0.3;
    cueGroup.add(sphere);

    const outerRingGeo = new THREE.TorusGeometry(0.42, 0.022, 10, 36);
    outerRingGeo.rotateX(Math.PI / 2);
    cueRingOuter = new THREE.Mesh(
      outerRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.78,
      })
    );
    cueRingOuter.position.y = 0.06;
    cueGroup.add(cueRingOuter);

    const innerRingGeo = new THREE.TorusGeometry(0.29, 0.018, 8, 28);
    innerRingGeo.rotateX(Math.PI / 2);
    cueRingInner = new THREE.Mesh(
      innerRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
      })
    );
    cueRingInner.position.y = 0.14;
    cueGroup.add(cueRingInner);

    cuePoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cuePool = new THREE.Mesh(poolPlaneGeo!, cuePoolMat);
    cuePool.rotation.x = -Math.PI / 2;
    cuePool.position.y = 0.025;
    cuePool.scale.setScalar(1.1);
    cueGroup.add(cuePool);

    rootGroup.add(cueGroup);
  }

  function buildAimSightline(): void {
    if (!rootGroup) return;
    aimGroup = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.042, 0.042, 1, 12);
    const nodeGeo = new THREE.TorusGeometry(0.24, 0.032, 10, 28);
    nodeGeo.rotateX(Math.PI / 2);
    const segColors = [0x38bdf8, 0xfbbf24, 0xc084fc];

    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: segColors[i],
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      aimGroup.add(mesh);
      aimBeams.push(mesh);
      aimBeamMats.push(mat);
    }

    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xfbbf24 : 0xc084fc,
        transparent: true,
        opacity: 0.92,
      });
      const node = new THREE.Mesh(nodeGeo, mat);
      node.visible = false;
      aimGroup.add(node);
      aimNodes.push(node);
      aimNodeMats.push(mat);
    }

    rootGroup.add(aimGroup);
  }

  function getOrCreateOrbNode(index: number): OrbVisualNode {
    if (orbPool[index]) return orbPool[index];

    const group = new THREE.Group();
    const isSoft = Boolean(ctxRef?.isSoftwareGl);
    const shellMat = isSoft
      ? new THREE.MeshStandardMaterial({
          color: '#22d3ee',
          emissive: '#06b6d4',
          emissiveIntensity: 1.5,
          roughness: 0.06,
          metalness: 0.1,
          transparent: true,
          opacity: 0.76,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#22d3ee',
          emissive: '#06b6d4',
          emissiveIntensity: 1.5,
          roughness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          transparent: true,
          opacity: 0.78,
        });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex!,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const core = new THREE.Mesh(orbCoreGeo!, coreMat);
    core.position.y = 0.28;
    group.add(core);

    const shell = new THREE.Mesh(orbShellGeo!, shellMat);
    shell.position.y = 0.28;
    shell.castShadow = true;
    group.add(shell);

    const pool = new THREE.Mesh(poolPlaneGeo!, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.03;
    pool.scale.setScalar(1.0);
    group.add(pool);

    const trailMeshes: THREE.Mesh[] = [];
    const trailMats: THREE.MeshBasicMaterial[] = [];
    for (let t = 0; t < 12; t++) {
      const tMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tMesh = new THREE.Mesh(trailDotGeo!, tMat);
      tMesh.visible = false;
      orbsGroup!.add(tMesh);
      trailMeshes.push(tMesh);
      trailMats.push(tMat);
    }

    orbsGroup!.add(group);
    const node: OrbVisualNode = {
      group,
      shellMat,
      coreMat,
      poolMat,
      trailMeshes,
      trailMats,
    };
    orbPool[index] = node;
    return node;
  }

  return {
    onInit(ctx) {
      ctxRef = ctx;
      rootGroup = new THREE.Group();
      vaultGroup = new THREE.Group();
      prismsGroup = new THREE.Group();
      orbsGroup = new THREE.Group();
      effectsGroup = new THREE.Group();
      rootGroup.add(vaultGroup, prismsGroup, orbsGroup, effectsGroup);
      ctx.rootGroup.add(rootGroup);

      poolTex = createSoftLightPoolTexture();
      rippleTex = createFeatheredRippleTexture();

      shardGeo = new THREE.OctahedronGeometry(0.12, 0);
      ringGeo = new THREE.PlaneGeometry(1, 1);
      orbCoreGeo = new THREE.SphereGeometry(0.14, 20, 20);
      orbShellGeo = new THREE.SphereGeometry(0.24, 28, 28);
      trailDotGeo = new THREE.SphereGeometry(0.13, 12, 12);
      poolPlaneGeo = new THREE.PlaneGeometry(1.1, 1.1);
      innerCoreGeo = new THREE.OctahedronGeometry(1, 0);
      bossHaloGeo = new THREE.TorusGeometry(1, 0.052, 12, 40);
      novaRingGeo = new THREE.TorusGeometry(1, 0.04, 10, 32);

      baseRingMat = ctx.isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: '#172033',
            roughness: 0.24,
            metalness: 0.85,
          })
        : new THREE.MeshPhysicalMaterial({
            color: '#172033',
            roughness: 0.18,
            metalness: 0.88,
            clearcoat: 0.8,
            clearcoatRoughness: 0.1,
          });

      chromeCollarMat = ctx.isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: '#64748b',
            roughness: 0.2,
            metalness: 0.9,
          })
        : new THREE.MeshPhysicalMaterial({
            color: '#94a3b8',
            roughness: 0.14,
            metalness: 0.94,
            clearcoat: 0.9,
            clearcoatRoughness: 0.08,
          });

      prismMaterials = {
        CRYSTAL: createPolishedGemMaterial('CRYSTAL', ctx.isSoftwareGl),
        NOVA: createPolishedGemMaterial('NOVA', ctx.isSoftwareGl),
        SPLITTER: createPolishedGemMaterial('SPLITTER', ctx.isSoftwareGl),
        ARMOR: createPolishedGemMaterial('ARMOR', ctx.isSoftwareGl),
        BOSS: createPolishedGemMaterial('BOSS', ctx.isSoftwareGl),
      };

      prismEdgeMaterials = {
        CRYSTAL: new THREE.LineBasicMaterial({ color: PRISM_PALETTES.CRYSTAL.edgeHex, transparent: true, opacity: 0.72 }),
        NOVA: new THREE.LineBasicMaterial({ color: PRISM_PALETTES.NOVA.edgeHex, transparent: true, opacity: 0.85 }),
        SPLITTER: new THREE.LineBasicMaterial({ color: PRISM_PALETTES.SPLITTER.edgeHex, transparent: true, opacity: 0.82 }),
        ARMOR: new THREE.LineBasicMaterial({ color: PRISM_PALETTES.ARMOR.edgeHex, transparent: true, opacity: 0.78 }),
        BOSS: new THREE.LineBasicMaterial({ color: PRISM_PALETTES.BOSS.edgeHex, transparent: true, opacity: 0.92 }),
      };

      initPaddleMaterials(ctx.isSoftwareGl);
      buildCueVisual();
      buildAimSightline();

      // Pre-allocate shard & ring pools
      for (let i = 0; i < 64; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.92,
        });
        const mesh = new THREE.Mesh(shardGeo, mat);
        mesh.visible = false;
        effectsGroup.add(mesh);
        shardPool.push({ mesh, mat });
      }
      for (let i = 0; i < 16; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: rippleTex,
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(ringGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.visible = false;
        effectsGroup.add(mesh);
        ringPool.push({ mesh, mat });
      }

      const init = deps.getState();
      if (init) {
        applyWorldAtmosphere(init.theme);
        rebuildVaultGeometry(init.poly, init.theme);
        builtVaultRevision = init.vaultRevision;
        const initPaddleW = init.paddleW * PRISM_WORLD_SCALE;
        rebuildPaddleMesh(initPaddleW);
        builtPaddleWidth = initPaddleW;
      }
    },

    onFrame(ctx) {
      const sim = deps.getState();
      if (!sim) return;
      applyWorldAtmosphere(sim.theme);

      if (sim.vaultRevision !== builtVaultRevision) {
        builtVaultRevision = sim.vaultRevision;
        rebuildVaultGeometry(sim.poly, sim.theme);
      }

      // 1. Subtle slow-mo focus pull + camera micro-shake
      const shakeMag = Math.hypot(sim.shakeX, sim.shakeY) * 0.032;
      if (sim.slowMoFocus) {
        const fx = prismVaultToWorldX(sim.slowMoFocus.x);
        const fz = prismVaultToWorldZ(sim.slowMoFocus.y);
        ctx.setFocusTarget({
          x: fx * 0.45,
          y: 0.35,
          z: fz * 0.45,
          zoom: 0.24,
          shake: shakeMag,
        });
      } else if (shakeMag > 0.005) {
        ctx.setFocusTarget({
          x: 0,
          y: 0,
          z: 0,
          zoom: 0,
          shake: shakeMag,
        });
      } else {
        ctx.setFocusTarget(null);
      }

      if (drainMat) {
        drainMat.opacity = 0.58 + Math.sin(sim.elapsed * 5.2) * 0.24;
      }

      // 2. Sync Crystal Prisms
      const activeIds = new Set<number>();
      for (const p of sim.prisms) {
        activeIds.add(p.id);
        let node = prismNodes.get(p.id);
        if (!node || node.kind !== p.kind || node.sides !== p.sides) {
          if (node) {
            const { geos, mats } = getSharedSkipSets();
            prismsGroup!.remove(node.group);
            disposeObjectTree(node.group, geos, mats);
          }
          node = createPrismNode(p);
          prismNodes.set(p.id, node);
        }

        const wx = prismVaultToWorldX(p.x);
        const wz = prismVaultToWorldZ(p.y);
        node.group.position.set(wx, 0, wz);
        node.crystalGroup.rotation.y = -p.rot;

        const hitBoost = 1 + p.hitFlash * 0.22;
        const bob = Math.sin(sim.elapsed * 2.6 + p.id * 0.9) * 0.045;
        node.crystalGroup.scale.set(hitBoost, 1 + p.hitFlash * 0.14, hitBoost);
        node.crystalGroup.position.y = 0.14 + bob;

        node.coreMesh.rotation.y = sim.elapsed * 1.9 + p.id;
        node.coreMesh.rotation.x = sim.elapsed * 1.1;

        if (node.haloMesh) {
          node.haloMesh.rotation.x = Math.PI * 0.36 + Math.sin(sim.elapsed * 1.6 + p.id) * 0.2;
          node.haloMesh.rotation.y = sim.elapsed * 1.45;
        }
        if (node.haloMesh2) {
          node.haloMesh2.rotation.x = -Math.PI * 0.34 + Math.cos(sim.elapsed * 1.3) * 0.2;
          node.haloMesh2.rotation.y = -sim.elapsed * 1.8;
        }

        const wantKey = `${p.kind}:${p.hp}`;
        if (node.badgeKey !== wantKey) {
          node.badgeKey = wantKey;
          const sMat = node.badgeSprite.material as THREE.SpriteMaterial;
          sMat.map = getBadgeTexture(p.kind, p.hp);
          sMat.needsUpdate = true;
        }
      }

      // Remove shattered prisms cleanly (preserving shared resources)
      const sharedSkip = getSharedSkipSets();
      for (const [id, node] of prismNodes.entries()) {
        if (!activeIds.has(id)) {
          prismsGroup!.remove(node.group);
          disposeObjectTree(node.group, sharedSkip.geos, sharedSkip.mats);
          prismNodes.delete(id);
        }
      }

      // 3. Sync Sculpted Launch Pad (rebuild only if width changed — zero stretching!)
      if (paddleGroup && paddleCoreMat && paddlePoolMat) {
        const px = prismVaultToWorldX(sim.paddleX);
        const pz = prismVaultToWorldZ(sim.paddleY);
        paddleGroup.position.set(px, 0, pz);

        const desiredWidth = sim.paddleW * PRISM_WORLD_SCALE;
        if (Math.abs(desiredWidth - builtPaddleWidth) > 0.02) {
          builtPaddleWidth = desiredWidth;
          rebuildPaddleMesh(desiredWidth);
        }

        if (sim.paddleFlash > 0.05) {
          paddleCoreMat.color.set('#a7f3d0');
          paddleCoreMat.emissive.set('#34d399');
          paddleCoreMat.emissiveIntensity = 1.9 + sim.paddleFlash * 1.6;
          paddlePoolMat.color.set('#34d399');
          paddlePoolMat.opacity = 0.48 + sim.paddleFlash * 0.32;
        } else {
          paddleCoreMat.color.set(sim.theme.railHex);
          paddleCoreMat.emissive.set(sim.theme.railEmissiveHex);
          paddleCoreMat.emissiveIntensity = 1.65;
          paddlePoolMat.color.set(sim.theme.railHex);
          paddlePoolMat.opacity = 0.34;
        }
      }

      // 4. Sync Cue Launcher Orb + Precision Rings
      if (cueGroup && cueRingOuter && cueRingInner) {
        cueGroup.visible = sim.canShoot;
        if (sim.canShoot) {
          cueGroup.position.set(
            prismVaultToWorldX(sim.cueX),
            0,
            prismVaultToWorldZ(sim.cueY)
          );
          const pulse = 1 + Math.sin(sim.elapsed * 4.2) * 0.1;
          cueRingOuter.scale.setScalar(pulse);
          cueRingOuter.rotation.z = sim.elapsed * 0.8;
          cueRingInner.scale.setScalar(1 + Math.cos(sim.elapsed * 4.2) * 0.08);
          cueRingInner.rotation.z = -sim.elapsed * 1.2;
        }
      }

      // 5. Sync 3D Multi-Bounce Laser Sightline
      const showAim = sim.canShoot && sim.dragging && sim.aimPreviewPoints.length >= 2;
      for (let i = 0; i < aimBeams.length; i++) {
        if (showAim && i < sim.aimPreviewPoints.length - 1) {
          const p0 = sim.aimPreviewPoints[i];
          const p1 = sim.aimPreviewPoints[i + 1];
          _vecA.set(prismVaultToWorldX(p0.x), 0.28, prismVaultToWorldZ(p0.y));
          _vecB.set(prismVaultToWorldX(p1.x), 0.28, prismVaultToWorldZ(p1.y));
          const dist = _vecA.distanceTo(_vecB);
          if (dist > 0.05) {
            aimBeams[i].visible = true;
            aimBeams[i].position.copy(_vecA).lerp(_vecB, 0.5);
            aimBeams[i].scale.set(1, dist, 1);
            _vecB.sub(_vecA).normalize();
            aimBeams[i].quaternion.setFromUnitVectors(_up, _vecB);
            aimBeamMats[i].opacity = 0.76 + Math.sin(sim.elapsed * 8 + i) * 0.16;
          } else {
            aimBeams[i].visible = false;
          }
        } else {
          aimBeams[i].visible = false;
        }
      }
      for (let i = 0; i < aimNodes.length; i++) {
        if (showAim && i + 1 < sim.aimPreviewPoints.length - 1) {
          const bp = sim.aimPreviewPoints[i + 1];
          aimNodes[i].visible = true;
          aimNodes[i].position.set(prismVaultToWorldX(bp.x), 0.16, prismVaultToWorldZ(bp.y));
          const s = 1 + Math.sin(sim.elapsed * 9 + i) * 0.2;
          aimNodes[i].scale.setScalar(s);
        } else {
          aimNodes[i].visible = false;
        }
      }

      // 6. Sync Active Energy Orbs & Trails
      for (let i = 0; i < sim.orbs.length; i++) {
        const orb = sim.orbs[i];
        const node = getOrCreateOrbNode(i);
        node.group.visible = true;
        node.group.position.set(prismVaultToWorldX(orb.x), 0, prismVaultToWorldZ(orb.y));

        const orbHex = orb.banks >= 3 ? '#fbbf24' : orb.banks === 2 ? '#c084fc' : '#22d3ee';
        _color.set(orbHex);
        node.shellMat.color.copy(_color);
        node.shellMat.emissive.copy(_color);
        node.shellMat.emissiveIntensity = orb.banks >= 3 ? 2.2 : orb.banks === 2 ? 1.8 : 1.45;
        node.poolMat.color.copy(_color);

        const trailLen = orb.trail.length;
        for (let t = 0; t < node.trailMeshes.length; t++) {
          const srcIdx = trailLen - 1 - t;
          if (srcIdx >= 0) {
            const pt = orb.trail[srcIdx];
            const frac = 1 - t / node.trailMeshes.length;
            const tm = node.trailMeshes[t];
            tm.visible = true;
            tm.position.set(prismVaultToWorldX(pt.x), 0.26, prismVaultToWorldZ(pt.y));
            tm.scale.setScalar(Math.max(0.15, frac * 0.92));
            node.trailMats[t].color.copy(_color);
            node.trailMats[t].opacity = frac * 0.45;
          } else {
            node.trailMeshes[t].visible = false;
          }
        }
      }
      for (let i = sim.orbs.length; i < orbPool.length; i++) {
        orbPool[i].group.visible = false;
        for (const tm of orbPool[i].trailMeshes) tm.visible = false;
      }

      // 7. Sync 3D Shatter Shards
      const shardCount = Math.min(sim.shards.length, shardPool.length);
      for (let i = 0; i < shardCount; i++) {
        const s = sim.shards[i];
        const slot = shardPool[i];
        const frac = Math.max(0, s.life / s.maxLife);
        slot.mesh.visible = true;
        slot.mesh.position.set(
          prismVaultToWorldX(s.x),
          0.12 + s.z * PRISM_WORLD_SCALE * 1.4,
          prismVaultToWorldZ(s.y)
        );
        slot.mesh.rotation.set(s.life * 9, s.life * 11, s.life * 7);
        slot.mesh.scale.setScalar(Math.max(0.2, (s.size / 5.5) * frac));
        slot.mat.color.set(s.color);
        slot.mat.opacity = frac;
      }
      for (let i = shardCount; i < shardPool.length; i++) {
        shardPool[i].mesh.visible = false;
      }

      // 8. Sync Expanding Shockwave Ripples
      const ringCount = Math.min(sim.rings.length, ringPool.length);
      for (let i = 0; i < ringCount; i++) {
        const rg = sim.rings[i];
        const slot = ringPool[i];
        slot.mesh.visible = true;
        slot.mesh.position.set(prismVaultToWorldX(rg.x), 0.06, prismVaultToWorldZ(rg.y));
        const diam = Math.max(0.25, rg.r * PRISM_WORLD_SCALE * 2.1);
        slot.mesh.scale.set(diam, diam, 1);
        slot.mat.color.set(rg.color);
        slot.mat.opacity = Math.max(0, rg.alpha * 0.85);
      }
      for (let i = ringCount; i < ringPool.length; i++) {
        ringPool[i].mesh.visible = false;
      }
    },

    onDispose() {
      if (rootGroup && ctxRef) {
        ctxRef.rootGroup.remove(rootGroup);
        disposeObjectTree(rootGroup);
      }
      prismNodes.clear();
      orbPool.length = 0;
      shardPool.length = 0;
      ringPool.length = 0;
      aimBeams.length = 0;
      aimBeamMats.length = 0;
      aimNodes.length = 0;
      aimNodeMats.length = 0;

      for (const tex of badgeCache.values()) tex.dispose();
      badgeCache.clear();

      if (prismMaterials) {
        Object.values(prismMaterials).forEach((m) => m.dispose());
        prismMaterials = null;
      }
      if (prismEdgeMaterials) {
        Object.values(prismEdgeMaterials).forEach((m) => m.dispose());
        prismEdgeMaterials = null;
      }
      baseRingMat?.dispose();
      baseRingMat = null;
      chromeCollarMat?.dispose();
      chromeCollarMat = null;
      drainMat?.dispose();
      drainMat = null;
      railTrimMat?.dispose();
      railTrimMat = null;
      pylonCrystalMat?.dispose();
      pylonCrystalMat = null;

      paddleChassisMat?.dispose();
      paddleChassisMat = null;
      paddleChromeMat?.dispose();
      paddleChromeMat = null;
      paddleCoreMat?.dispose();
      paddleCoreMat = null;
      paddleGlassMat?.dispose();
      paddleGlassMat = null;
      paddlePoolMat?.dispose();
      paddlePoolMat = null;
      paddleGroup = null;

      cueGroup = null;
      cueRingOuter = null;
      cueRingInner = null;
      cueCoreMat = null;
      cuePoolMat = null;

      shardGeo?.dispose();
      shardGeo = null;
      ringGeo?.dispose();
      ringGeo = null;
      orbCoreGeo?.dispose();
      orbCoreGeo = null;
      orbShellGeo?.dispose();
      orbShellGeo = null;
      trailDotGeo?.dispose();
      trailDotGeo = null;
      poolPlaneGeo?.dispose();
      poolPlaneGeo = null;
      innerCoreGeo?.dispose();
      innerCoreGeo = null;
      bossHaloGeo?.dispose();
      bossHaloGeo = null;
      novaRingGeo?.dispose();
      novaRingGeo = null;

      floorTex?.dispose();
      floorTex = null;
      poolTex?.dispose();
      poolTex = null;
      rippleTex?.dispose();
      rippleTex = null;

      builtVaultRevision = -1;
      activeThemeId = null;
      builtPaddleWidth = -1;

      rootGroup = null;
      vaultGroup = null;
      prismsGroup = null;
      orbsGroup = null;
      effectsGroup = null;
      aimGroup = null;
      ctxRef = null;
    },
  };
}
