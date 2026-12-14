import * as THREE from 'three';
import {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
} from '../components/Arcade3DStage';
import {
  createBrushedMetalTextureSet,
  createInternalSparkleTexture,
  createLuminousGlassMaterial,
  createObsidianFiligreeTextureSet,
  createRefractiveHeroGlassMaterial,
  createSoftLightPoolTexture,
  createSpeedStreakTexture,
  FiligreeVariant,
  PBRTextureSet,
} from './arcade3DKit';
import {
  BLOCK_H,
  MATERIAL_PROPS,
  PEDESTAL_W,
  PEDESTAL_Y,
  STAGE_W,
} from './stackSnapTowers';
import {
  BlockMaterial,
  CrownState,
  HighlightFrame,
  StackBlock,
  StackCallout,
  StackPhase,
  StackSpark,
} from './stackSnapTypes';

export const STACK_WORLD_SCALE = 0.025; // 1 world unit = 40px

export function stageToWorldX(sx: number): number {
  return (sx - STAGE_W * 0.5) * STACK_WORLD_SCALE;
}

export function stageToWorldY(sy: number): number {
  return (PEDESTAL_Y - sy) * STACK_WORLD_SCALE;
}

export function worldToStage(wx: number, wy: number): { x: number; y: number } {
  return {
    x: wx / STACK_WORLD_SCALE + STAGE_W * 0.5,
    y: PEDESTAL_Y - wy / STACK_WORLD_SCALE,
  };
}

export const STACK_CAMERA_PRESETS: ArcadeCameraPreset[] = [
  {
    id: 'iso',
    label: 'Hero',
    position: [4.8, 6.2, 18.2],
    target: [0, 4.35, 0],
    fov: 38,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [-4.4, 2.7, 17.2],
    target: [0, 5.1, 0],
    fov: 36,
  },
  {
    id: 'top',
    label: 'Front',
    position: [0, 5.2, 19.2],
    target: [0, 4.4, 0],
    fov: 37,
  },
];

export interface Stack3DSimState {
  phase: StackPhase;
  blocks: StackBlock[];
  crown: CrownState;
  sparks: StackSpark[];
  callouts: StackCallout[];
  combo: number;
  inClutchZone: boolean;
  slowMoFactor: number;
  leanAngle: number;
  towerDropOffset: number;
  impactSquash: number;
  cameraShake: number;
  cameraY: number;
  elapsed: number;
  hoveredBlockId: number | null;
  isReplaying: boolean;
  replayFrameIdx: number;
  replayClipFrames: HighlightFrame[];
}

export interface Stack3DAdapterDeps {
  getSim: () => Stack3DSimState;
  maxLeanRad: number;
}

interface MaterialPBRPreset {
  baseColor: string;
  emissive: string;
  emissiveIntensity: number;
  trimColor: string;
  trimEmissive: string;
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  opacity: number;
}

const BLOCK_PBR: Record<BlockMaterial, MaterialPBRPreset> = {
  CYAN: {
    baseColor: '#0A1626',
    emissive: '#06B6D4',
    emissiveIntensity: 0.22,
    trimColor: '#67E8F9',
    trimEmissive: '#22D3EE',
    roughness: 0.24,
    metalness: 0.36,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    opacity: 1,
  },
  AMBER: {
    baseColor: '#19110A',
    emissive: '#F59E0B',
    emissiveIntensity: 0.22,
    trimColor: '#FDE68A',
    trimEmissive: '#FBBF24',
    roughness: 0.26,
    metalness: 0.4,
    clearcoat: 0.68,
    clearcoatRoughness: 0.16,
    opacity: 1,
  },
  ICE: {
    baseColor: '#38BDF8',
    emissive: '#22D3EE',
    emissiveIntensity: 0.88,
    trimColor: '#ECFEFF',
    trimEmissive: '#67E8F9',
    roughness: 0.1,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    opacity: 0.84,
  },
  GOLD: {
    baseColor: '#B45309',
    emissive: '#F59E0B',
    emissiveIntensity: 0.34,
    trimColor: '#FEF9C3',
    trimEmissive: '#FDE047',
    roughness: 0.18,
    metalness: 0.82,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
    opacity: 1,
  },
  MAGNET: {
    baseColor: '#160B2A',
    emissive: '#9333EA',
    emissiveIntensity: 0.32,
    trimColor: '#F3E8FF',
    trimEmissive: '#C084FC',
    roughness: 0.24,
    metalness: 0.34,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    opacity: 1,
  },
  VELVET: {
    baseColor: '#2A0712',
    emissive: '#E11D48',
    emissiveIntensity: 0.26,
    trimColor: '#FFE4E6',
    trimEmissive: '#FB7185',
    roughness: 0.68,
    metalness: 0.08,
    clearcoat: 0.14,
    clearcoatRoughness: 0.52,
    opacity: 1,
  },
};

// ============================================================================
// PROCEDURAL GEOMETRY & TEXTURE BUILDERS
// ============================================================================

/** Chamfered octagonal cross-section slab extruded along X (length 1.0, scalable by width!) */
function createChamferedSlabGeo(): THREE.BufferGeometry {
  const halfH = (BLOCK_H * STACK_WORLD_SCALE) * 0.48; // ~0.456
  const halfD = 1.12; // 2.24 world units deep for rich 3D architecture
  const c = 0.095;
  const s = new THREE.Shape();
  s.moveTo(-halfD + c, -halfH);
  s.lineTo(halfD - c, -halfH);
  s.lineTo(halfD, -halfH + c);
  s.lineTo(halfD, halfH - c);
  s.lineTo(halfD - c, halfH);
  s.lineTo(-halfD + c, halfH);
  s.lineTo(-halfD, halfH - c);
  s.lineTo(-halfD, -halfH + c);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.center();
  // Rotate so extrusion length runs along X, cross-section depth runs along Z, height along Y
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Lathe-turned royal golden crown base band */
function createCrownBandGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.62, 0.04),
    new THREE.Vector2(0.59, 0.14),
    new THREE.Vector2(0.66, 0.46),
    new THREE.Vector2(0.71, 0.54),
    new THREE.Vector2(0.62, 0.56),
    new THREE.Vector2(0.54, 0.14),
    new THREE.Vector2(0.52, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/** Architectural dark studio floor with luminous concentric demolition arena rings */
function createStudioFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0, '#131C30');
    grad.addColorStop(0.5, '#0A0F1D');
    grad.addColorStop(1, '#050810');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.lineWidth = 2;
    for (let r = 90; r <= 440; r += 70) {
      ctx.globalAlpha = 0.25 - (r / 440) * 0.18;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle radial architectural grid spokes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 1;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(size / 2 + Math.cos(ang) * 90, size / 2 + Math.sin(ang) * 90);
      ctx.lineTo(size / 2 + Math.cos(ang) * 460, size / 2 + Math.sin(ang) * 460);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCalloutTexture(text: string, color: string, subtext?: string): THREE.CanvasTexture {
  const w = 512;
  const h = 148;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const yMain = subtext ? 54 : 74;

    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(4, 7, 15, 0.88)';
    ctx.strokeText(text, w / 2, yMain);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, yMain);

    if (subtext) {
      ctx.font = '800 24px monospace';
      ctx.lineWidth = 6;
      ctx.strokeText(subtext, w / 2, 108);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(subtext, w / 2, 108);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// RIG INTERFACES
// ============================================================================

interface BlockRig {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  faceMesh: THREE.Mesh;
  topTrim: THREE.Mesh;
  frontRail: THREE.Mesh;
  backRail: THREE.Mesh;
  streakMesh: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  streakMat: THREE.MeshBasicMaterial;
  lastFiligreeKey: string;
  zOffset: number;
  pitchX: number;
  yawY: number;
}

interface SparkRig {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
}

interface CalloutRig {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  key: string;
}

// ============================================================================
// STACK SNAP 3D ADAPTER FACTORY
// ============================================================================

export function createStackSnap3DAdapter(deps: Stack3DAdapterDeps): Arcade3DAdapter {
  const PED_WORLD_W = PEDESTAL_W * STACK_WORLD_SCALE; // 7.15
  const BLOCK_WORLD_H = BLOCK_H * STACK_WORLD_SCALE; // 0.95

  let isSoftwareGl = false;
  let root: THREE.Group | null = null;
  let sharedGeos: THREE.BufferGeometry[] = [];
  let sharedMats: THREE.Material[] = [];
  let sharedTex: THREE.Texture[] = [];
  let sharedPbrSets: PBRTextureSet[] = [];

  // Shared geometries
  let slabGeo: THREE.BufferGeometry;
  let facePlateGeo: THREE.PlaneGeometry;
  let topTrimGeo: THREE.BoxGeometry;
  let edgeRailGeo: THREE.BoxGeometry;
  let streakGeo: THREE.PlaneGeometry;

  // Shared procedural PBR & glass resources
  let filigreeSets: Record<FiligreeVariant, PBRTextureSet> | null = null;
  let iceGlassMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | null = null;
  let streakTex: THREE.CanvasTexture | null = null;
  let lightPoolTex: THREE.CanvasTexture | null = null;
  let podiumPoolMat: THREE.MeshBasicMaterial | null = null;

  // Groups
  let blocksGroup: THREE.Group;
  let fxGroup: THREE.Group;

  // Pedestal & Lean Gauge refs
  let podiumTrimMat: THREE.MeshStandardMaterial | null = null;
  let impactRing: THREE.Mesh | null = null;
  let impactRingMat: THREE.MeshBasicMaterial | null = null;
  let leanNeedle: THREE.Mesh | null = null;
  let leanNeedleMat: THREE.MeshStandardMaterial | null = null;

  // Royal Golden Crown rig
  let crownGroup: THREE.Group | null = null;
  let crownGoldMat: THREE.MeshStandardMaterial | null = null;
  let crownHalo: THREE.Mesh | null = null;

  // Pools
  const blockPool: BlockRig[] = [];
  const sparkPool: SparkRig[] = [];
  const calloutPool: CalloutRig[] = [];
  const calloutTexCache = new Map<string, THREE.CanvasTexture>();
  let sparkTex: THREE.CanvasTexture | null = null;

  // Cinematic slow-mo & drop zoom state
  let zoomAmount = 0;
  let dropZoomPulse = 0;
  let lastDropOffset = 0;
  let lastSlowMoState = false;
  let smoothFocusY = 4.3;

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    sharedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    sharedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    sharedTex.push(t);
    return t;
  };
  const trackPbr = (p: PBRTextureSet): PBRTextureSet => {
    sharedPbrSets.push(p);
    return p;
  };

  const applyAtmosphere = (ctx: Arcade3DContext, slowMo: boolean) => {
    lastSlowMoState = slowMo;
    if (slowMo) {
      ctx.setAtmosphere({
        backgroundHex: '#130516',
        fogHex: '#130516',
        fogDensity: 0.0042,
        keyLightHex: '#FFE4E6',
        keyLightIntensity: 1.72,
        rimLightHex: '#FB7185',
        rimLightIntensity: 1.5,
        hemiSkyHex: '#FECDD3',
        hemiGroundHex: '#1A0714',
        hemiIntensity: 0.42,
        envIntensity: 0.62,
        exposure: 1.06,
      });
      ctx.setBloomParams(0.3, 1.1);
      ctx.setBackdropAccent('#FB7185');
    } else {
      ctx.setAtmosphere({
        backgroundHex: '#050811',
        fogHex: '#050811',
        fogDensity: 0.0032,
        keyLightHex: '#F8FAFC',
        keyLightIntensity: 1.62,
        rimLightHex: '#38BDF8',
        rimLightIntensity: 1.12,
        hemiSkyHex: '#CBE6FF',
        hemiGroundHex: '#080E1C',
        hemiIntensity: 0.4,
        envIntensity: 0.6,
        exposure: 1.03,
      });
      ctx.setBloomParams(0.22, 1.16);
      ctx.setBackdropAccent('#38BDF8');
    }
  };

  const ensureBlockPool = (count: number) => {
    while (blockPool.length < count) {
      const bRoot = new THREE.Group();

      const bodyMat = isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: '#0A1626',
            roughness: 0.24,
            metalness: 0.36,
          })
        : new THREE.MeshPhysicalMaterial({
            color: '#0A1626',
            roughness: 0.22,
            metalness: 0.36,
            clearcoat: 0.75,
            clearcoatRoughness: 0.12,
          });

      const faceMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#FFFFFF',
        emissiveIntensity: 1.25,
        roughness: 0.3,
        metalness: 0.42,
        bumpScale: 0.035,
      });

      const trimMat = new THREE.MeshStandardMaterial({
        color: '#67E8F9',
        emissive: '#22D3EE',
        emissiveIntensity: 1.35,
        roughness: 0.18,
        metalness: 0.22,
        toneMapped: false,
      });

      const streakMat = new THREE.MeshBasicMaterial({
        map: streakTex,
        color: '#38BDF8',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

      const bodyMesh = new THREE.Mesh(slabGeo, bodyMat);
      bodyMesh.castShadow = !isSoftwareGl;
      bodyMesh.receiveShadow = !isSoftwareGl;
      bRoot.add(bodyMesh);

      // UV-crisp Art-Deco Obsidian Filigree Face Plate mounted flush on front of slab
      const faceMesh = new THREE.Mesh(facePlateGeo, faceMat);
      faceMesh.position.set(0, 0, 1.124);
      bRoot.add(faceMesh);

      // Luminous upper & lower front neon bevel rails framing every slab
      const frontRail = new THREE.Mesh(edgeRailGeo, trimMat);
      frontRail.position.set(0, BLOCK_WORLD_H * 0.39, 1.132);
      bRoot.add(frontRail);

      const backRail = new THREE.Mesh(edgeRailGeo, trimMat);
      backRail.position.set(0, -BLOCK_WORLD_H * 0.39, 1.132);
      bRoot.add(backRail);

      // Top inset luminous trim bar
      const topTrim = new THREE.Mesh(topTrimGeo, trimMat);
      topTrim.position.set(0, BLOCK_WORLD_H * 0.486, 0);
      bRoot.add(topTrim);

      // Glowing plasma speed-streak ribbon when a block is whipped sideways
      const streakMesh = new THREE.Mesh(streakGeo, streakMat);
      streakMesh.position.set(0, 0, 0.25);
      streakMesh.visible = false;
      bRoot.add(streakMesh);

      bRoot.visible = false;
      blocksGroup.add(bRoot);
      blockPool.push({
        root: bRoot,
        bodyMesh,
        faceMesh,
        topTrim,
        frontRail,
        backRail,
        streakMesh,
        bodyMat,
        faceMat,
        trimMat,
        streakMat,
        lastFiligreeKey: '',
        zOffset: 0,
        pitchX: 0,
        yawY: 0,
      });
    }
  };

  const ensureSparkPool = (count: number) => {
    while (sparkPool.length < count) {
      const mat = new THREE.SpriteMaterial({
        map: sparkTex,
        color: '#67E8F9',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      fxGroup.add(sprite);
      sparkPool.push({ sprite, mat });
    }
  };

  const ensureCalloutPool = (count: number) => {
    while (calloutPool.length < count) {
      const mat = new THREE.SpriteMaterial({
        transparent: true,
        opacity: 1,
        depthWrite: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      fxGroup.add(sprite);
      calloutPool.push({ sprite, mat, key: '' });
    }
  };

  const getCalloutTex = (text: string, color: string, subtext?: string): THREE.CanvasTexture => {
    const key = `${text}|${color}|${subtext ?? ''}`;
    let tex = calloutTexCache.get(key);
    if (!tex) {
      if (calloutTexCache.size > 36) {
        const firstKey = calloutTexCache.keys().next().value;
        if (firstKey !== undefined) {
          calloutTexCache.get(firstKey)?.dispose();
          calloutTexCache.delete(firstKey);
        }
      }
      tex = createCalloutTexture(text, color, subtext);
      calloutTexCache.set(key, tex);
    }
    return tex;
  };

  return {
    onInit: (ctx: Arcade3DContext) => {
      isSoftwareGl = ctx.isSoftwareGl;
      root = ctx.rootGroup;

      sparkTex = trackTex(createSparkTexture());
      streakTex = trackTex(createSpeedStreakTexture());
      lightPoolTex = trackTex(createSoftLightPoolTexture());
      const floorTex = trackTex(createStudioFloorTexture());
      const sparkleMap = trackTex(createInternalSparkleTexture());
      const turntableMetal = trackPbr(createBrushedMetalTextureSet('#1A2234', true));

      // Reusable Art-Deco Obsidian Filigree PBR Texture Sets (cover-art look!)
      filigreeSets = {
        CYAN: trackPbr(createObsidianFiligreeTextureSet('CYAN', '#22D3EE', '#FBBF24', '#06111F')),
        AMBER: trackPbr(createObsidianFiligreeTextureSet('AMBER', '#FBBF24', '#38BDF8', '#140C07')),
        GOLD: trackPbr(createObsidianFiligreeTextureSet('GOLD', '#FEF08A', '#F59E0B', '#281705')),
        MAGNET: trackPbr(createObsidianFiligreeTextureSet('MAGNET', '#E879F9', '#38BDF8', '#130924')),
        VELVET: trackPbr(createObsidianFiligreeTextureSet('VELVET', '#FB7185', '#FDE68A', '#260712')),
      };

      // Tier 1 Reusable Glass: Luminous Inner-Lit Fresnel Cyan Ice Slab Material
      iceGlassMat = trackMat(
        createLuminousGlassMaterial({
          color: '#38BDF8',
          emissive: '#06B6D4',
          emissiveIntensity: 0.46,
          opacity: 0.86,
          roughness: 0.1,
          clearcoat: 0.92,
          fresnelColor: '#A5F3FC',
          fresnelPower: 2.4,
          fresnelStrength: 0.8,
          sparkleMap,
          isSoftwareGl,
        })
      );

      // Shared geometries
      slabGeo = trackGeo(createChamferedSlabGeo());
      facePlateGeo = trackGeo(new THREE.PlaneGeometry(0.95, BLOCK_WORLD_H * 0.86));
      edgeRailGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.048, 0.045));
      topTrimGeo = trackGeo(new THREE.BoxGeometry(0.88, 0.026, 1.82));
      streakGeo = trackGeo(new THREE.PlaneGeometry(5.6, 1.15));

      // Architectural Dark Studio Arena Floor
      const floorMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.72,
          metalness: 0.12,
          envMapIntensity: 0.32,
        })
      );
      const studioFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(88, 88)), floorMat);
      studioFloor.rotation.x = -Math.PI * 0.5;
      studioFloor.position.y = -1.65;
      studioFloor.receiveShadow = !isSoftwareGl;
      root.add(studioFloor);

      // Circular Machined Brushed-Titanium Turntable Pedestal (top flush at y = 0!)
      const turntableTopMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: turntableMetal.map,
          bumpMap: turntableMetal.bumpMap,
          bumpScale: 0.022,
          roughnessMap: turntableMetal.roughnessMap,
          roughness: 0.36,
          metalness: 0.82,
          envMapIntensity: 0.9,
        })
      );
      const darkTitaniumMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#111827',
          roughness: 0.32,
          metalness: 0.74,
        })
      );
      const chromeRingMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#64748B',
          roughness: 0.22,
          metalness: 0.9,
        })
      );
      podiumTrimMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#67E8F9',
          emissive: '#22D3EE',
          emissiveIntensity: 1.35,
          roughness: 0.18,
          metalness: 0.2,
          toneMapped: false,
        })
      );

      const deckRadius = PED_WORLD_W * 0.56; // ~4.0 world units wide circular turntable

      // Inner raised brushed-titanium platter (y from -0.22 to 0)
      const pedDeck = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(deckRadius * 0.92, deckRadius * 0.97, 0.22, 48)),
        turntableTopMat
      );
      pedDeck.position.set(0, -0.11, 0);
      pedDeck.receiveShadow = !isSoftwareGl;
      pedDeck.castShadow = !isSoftwareGl;
      root.add(pedDeck);

      // Stepped chrome bevel ring encircling the upper platter
      const pedBevelRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(deckRadius * 0.97, 0.06, 12, 56)),
        chromeRingMat
      );
      pedBevelRing.rotation.x = Math.PI * 0.5;
      pedBevelRing.position.set(0, -0.19, 0);
      root.add(pedBevelRing);

      // Luminous circular neon collar ring
      const pedGlowRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(deckRadius * 1.05, 0.048, 10, 56)),
        podiumTrimMat
      );
      pedGlowRing.rotation.x = Math.PI * 0.5;
      pedGlowRing.position.set(0, -0.28, 0);
      root.add(pedGlowRing);

      // Heavy machined outer cylindrical turntable drum (y from -1.65 to -0.22)
      const pedDrum = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(deckRadius * 1.12, deckRadius * 1.18, 1.43, 48)),
        darkTitaniumMat
      );
      pedDrum.position.set(0, -0.935, 0);
      pedDrum.receiveShadow = !isSoftwareGl;
      root.add(pedDrum);

      // Soft additive contact light pool glowing on the brushed turntable surface beneath the tower
      podiumPoolMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: lightPoolTex,
          color: '#22D3EE',
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const podiumPool = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(deckRadius * 1.85, deckRadius * 1.85)),
        podiumPoolMat
      );
      podiumPool.rotation.x = -Math.PI * 0.5;
      podiumPool.position.y = 0.012;
      root.add(podiumPool);

      // Integrated 3D Lean Stability Gauge mounted cleanly on front face of the turntable drum
      const gaugeZ = deckRadius * 1.15;
      const gaugeTrack = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.4, 0.1, 0.09)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: '#0B1120',
            roughness: 0.4,
            metalness: 0.6,
          })
        )
      );
      gaugeTrack.position.set(0, -0.64, gaugeZ);
      root.add(gaugeTrack);

      const centerTick = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.24, 0.11)),
        chromeRingMat
      );
      centerTick.position.set(0, -0.64, gaugeZ + 0.02);
      root.add(centerTick);

      leanNeedleMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#67E8F9',
          emissive: '#22D3EE',
          emissiveIntensity: 1.35,
          roughness: 0.18,
          metalness: 0.25,
          toneMapped: false,
        })
      );
      leanNeedle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.24, 0.15)), leanNeedleMat);
      leanNeedle.position.set(0, -0.64, gaugeZ + 0.04);
      root.add(leanNeedle);

      // Impact shockwave ring on top of turntable
      impactRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#67E8F9',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      impactRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.4, 1.82, 40)), impactRingMat);
      impactRing.rotation.x = -Math.PI * 0.5;
      impactRing.position.y = 0.028;
      root.add(impactRing);

      // Sculpted Multi-Part 3D Royal Golden Crown with Tier 3 Refractive Hero Glass Jewels
      crownGroup = new THREE.Group();
      crownGoldMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FACC15',
          emissive: '#D97706',
          emissiveIntensity: 0.42,
          roughness: 0.14,
          metalness: 0.88,
          envMapIntensity: 1.15,
        })
      );
      const velvetCapMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#0E7490',
          emissive: '#06B6D4',
          emissiveIntensity: 0.35,
          roughness: 0.55,
          metalness: 0.15,
        })
      );
      // Tier 3 Refractive Hero Glass: electric cyan diamond & crimson ruby jewels
      const rubyMat = trackMat(
        createRefractiveHeroGlassMaterial({
          color: '#38BDF8',
          attenuationColor: '#06B6D4',
          emissive: '#22D3EE',
          emissiveIntensity: 0.95,
          ior: 1.72,
          thickness: 0.85,
          isSoftwareGl,
        })
      );
      const emeraldMat = trackMat(
        createRefractiveHeroGlassMaterial({
          color: '#FB7185',
          attenuationColor: '#E11D48',
          emissive: '#F43F5E',
          emissiveIntensity: 0.85,
          ior: 1.72,
          thickness: 0.85,
          isSoftwareGl,
        })
      );

      const bandMesh = new THREE.Mesh(trackGeo(createCrownBandGeo()), crownGoldMat);
      bandMesh.castShadow = !isSoftwareGl;
      crownGroup.add(bandMesh);

      const capDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.54, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        velvetCapMat
      );
      capDome.position.y = 0.16;
      capDome.scale.set(1, 0.78, 1);
      crownGroup.add(capDome);

      // 6 Crown spikes + gleaming golden orb finials + front jewels
      const spikeGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.42, 6));
      const orbGeo = trackGeo(new THREE.SphereGeometry(0.095, 12, 10));
      const jewelGeo = trackGeo(new THREE.OctahedronGeometry(0.095, 0));
      const spikeCount = 6;
      for (let i = 0; i < spikeCount; i++) {
        const ang = (i / spikeCount) * Math.PI * 2 + Math.PI / 6;
        const r = 0.64;
        const sx = Math.cos(ang) * r;
        const sz = Math.sin(ang) * r;
        const isFront = Math.sin(ang) > 0.75;

        const spike = new THREE.Mesh(spikeGeo, crownGoldMat);
        spike.position.set(sx, isFront ? 0.72 : 0.65, sz);
        spike.scale.y = isFront ? 1.25 : 1.0;
        spike.castShadow = !isSoftwareGl;
        crownGroup.add(spike);

        const orb = new THREE.Mesh(orbGeo, isFront ? rubyMat : crownGoldMat);
        orb.position.set(sx, isFront ? 0.96 : 0.87, sz);
        crownGroup.add(orb);

        const jewel = new THREE.Mesh(jewelGeo, i % 2 === 0 ? rubyMat : emeraldMat);
        jewel.position.set(Math.cos(ang) * 0.65, 0.28, Math.sin(ang) * 0.65);
        crownGroup.add(jewel);
      }

      // Radiant golden victory halo ring around the Crown
      crownHalo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.95, 0.04, 8, 32)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: '#FDE047',
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          })
        )
      );
      crownHalo.rotation.x = Math.PI * 0.5;
      crownHalo.position.y = 0.08;
      crownHalo.visible = false;
      crownGroup.add(crownHalo);

      root.add(crownGroup);

      blocksGroup = new THREE.Group();
      fxGroup = new THREE.Group();
      root.add(blocksGroup);
      root.add(fxGroup);

      applyAtmosphere(ctx, false);
    },

    onFrame: (ctx: Arcade3DContext, dt: number) => {
      const s = deps.getSim();
      const replayFrame: HighlightFrame | null =
        s.isReplaying && s.replayClipFrames.length > 0
          ? s.replayClipFrames[Math.min(s.replayFrameIdx, s.replayClipFrames.length - 1)]
          : null;

      const slowMo = replayFrame
        ? replayFrame.slowMoActive
        : s.inClutchZone && s.phase === 'PLAYING';
      if (slowMo !== lastSlowMoState) {
        applyAtmosphere(ctx, slowMo);
      }

      const camY = replayFrame ? replayFrame.cameraY : s.cameraY;
      const leanRatio = replayFrame
        ? replayFrame.leanRatio
        : Math.max(-1, Math.min(1, s.leanAngle / deps.maxLeanRad));

      // 1. Sync Pedestal Rim, Lean Stability Needle & Drop Shockwave
      const absLean = Math.abs(leanRatio);
      if (leanNeedle && leanNeedleMat) {
        leanNeedle.position.x = leanRatio * 2.0;
        const needleHex = absLean > 0.62 ? '#FB7185' : absLean > 0.34 ? '#FBBF24' : '#22D3EE';
        leanNeedleMat.color.set(needleHex);
        leanNeedleMat.emissive.set(needleHex);
        leanNeedleMat.emissiveIntensity = slowMo ? 1.5 + Math.sin(s.elapsed * 14) * 0.45 : 0.95;
      }

      if (podiumTrimMat) {
        if (s.phase === 'VICTORY') {
          podiumTrimMat.color.set('#FEF08A');
          podiumTrimMat.emissive.set('#FACC15');
          podiumTrimMat.emissiveIntensity = 1.05 + Math.sin(s.elapsed * 6) * 0.2;
          if (podiumPoolMat) {
            podiumPoolMat.color.set('#FACC15');
            podiumPoolMat.opacity = 0.28 + Math.sin(s.elapsed * 5) * 0.06;
          }
        } else if (slowMo) {
          podiumTrimMat.color.set('#FDA4AF');
          podiumTrimMat.emissive.set('#FB7185');
          podiumTrimMat.emissiveIntensity = 1.15 + Math.sin(s.elapsed * 12) * 0.25;
          if (podiumPoolMat) {
            podiumPoolMat.color.set('#FB7185');
            podiumPoolMat.opacity = 0.24 + Math.sin(s.elapsed * 10) * 0.06;
          }
        } else {
          podiumTrimMat.color.set('#67E8F9');
          podiumTrimMat.emissive.set('#22D3EE');
          podiumTrimMat.emissiveIntensity = 0.85 + s.impactSquash * 3.5;
          if (podiumPoolMat) {
            podiumPoolMat.color.set('#22D3EE');
            podiumPoolMat.opacity = 0.16 + s.impactSquash * 1.1;
          }
        }
      }

      if (impactRing && impactRingMat) {
        if (s.impactSquash > 0.008) {
          impactRing.visible = true;
          const progress = 1 - Math.min(1, s.impactSquash / 0.16);
          const sc = 1 + progress * 1.9;
          impactRing.scale.set(sc, sc, 1);
          impactRingMat.opacity = Math.max(0, (1 - progress) * 0.78);
        } else {
          impactRing.visible = false;
        }
      }

      // 2. Sync 3D Art-Deco Obsidian Filigree & Luminous Glass Blocks (Live or Highlight Replay)
      const blockList = replayFrame ? replayFrame.blocks : s.blocks;
      ensureBlockPool(blockList.length);

      for (let i = 0; i < blockPool.length; i++) {
        const rig = blockPool[i];
        if (i >= blockList.length) {
          rig.root.visible = false;
          rig.streakMesh.visible = false;
          rig.zOffset = 0;
          rig.pitchX = 0;
          rig.yawY = 0;
          continue;
        }
        const b = blockList[i];
        if (b.alpha <= 0.02) {
          rig.root.visible = false;
          continue;
        }

        const pbr = BLOCK_PBR[b.material];
        const props = MATERIAL_PROPS[b.material];
        const isIceGlass = b.material === 'ICE';
        const isHovered = !replayFrame && 'id' in b && s.hoveredBlockId === b.id && b.state === 'STACKED';

        rig.root.visible = true;
        const wx = stageToWorldX(b.wx);
        const wy = stageToWorldY(b.wy);

        // Give whipped/tumbling blocks thrilling 3D depth kick & glowing speed streak!
        if (b.state === 'STACKED') {
          rig.zOffset = 0;
          rig.pitchX = 0;
          rig.yawY = 0;
          rig.streakMesh.visible = false;
        } else if (b.state === 'SNAPPING') {
          const dirSign = b.wx >= STAGE_W * 0.5 ? 1 : -1;
          rig.zOffset += dt * 4.2;
          rig.yawY += dt * dirSign * 4.5;
          rig.pitchX += dt * 2.4;
          rig.streakMesh.visible = true;
          rig.streakMesh.position.set(-dirSign * 2.4, 0, 0.25);
          rig.streakMesh.scale.set(dirSign, 1, 1);
          rig.streakMat.color.set(isIceGlass ? '#67E8F9' : props.border);
          rig.streakMat.opacity = Math.min(0.95, b.alpha * 0.92);
        } else {
          const seedSign = i % 2 === 0 ? 1 : -1;
          rig.zOffset += dt * seedSign * 2.4;
          rig.pitchX += dt * seedSign * 3.8;
          rig.yawY += dt * seedSign * 2.8;
          rig.streakMesh.visible = false;
        }

        const squashScaleY =
          !replayFrame && b.state === 'STACKED' ? 1 - s.impactSquash * 0.45 : 1;
        const squashScaleX =
          !replayFrame && b.state === 'STACKED' ? 1 + s.impactSquash * 0.25 : 1;

        rig.root.position.set(wx, wy, rig.zOffset);
        rig.root.rotation.set(rig.pitchX, rig.yawY, -b.angle);

        const worldW = Math.max(0.4, b.w * STACK_WORLD_SCALE);
        rig.bodyMesh.scale.set(worldW * squashScaleX, squashScaleY, 1);
        rig.faceMesh.scale.set(worldW * squashScaleX, squashScaleY, 1);
        rig.frontRail.scale.set(worldW * squashScaleX, 1, 1);
        rig.backRail.scale.set(worldW * squashScaleX, 1, 1);
        rig.topTrim.scale.set(worldW * squashScaleX, 1, 1);

        const magnetPulse = b.material === 'MAGNET' ? Math.sin(s.elapsed * 7 + i) * 0.22 : 0;

        if (isIceGlass && iceGlassMat) {
          // Tier 1 Luminous Fresnel Resin/Crystal Glass slab (glows straight through!)
          if (rig.bodyMesh.material !== iceGlassMat) {
            rig.bodyMesh.material = iceGlassMat;
          }
          rig.faceMesh.visible = false;
        } else {
          if (rig.bodyMesh.material !== rig.bodyMat) {
            rig.bodyMesh.material = rig.bodyMat;
          }
          rig.faceMesh.visible = true;

          // Bind Art-Deco Obsidian Filigree PBR textures for this block material
          if (filigreeSets && rig.lastFiligreeKey !== b.material) {
            const set = filigreeSets[b.material as FiligreeVariant];
            if (set) {
              rig.faceMat.map = set.map;
              rig.faceMat.emissiveMap = set.emissiveMap ?? null;
              rig.faceMat.bumpMap = set.bumpMap;
              rig.faceMat.roughnessMap = set.roughnessMap;
              rig.faceMat.needsUpdate = true;
              rig.lastFiligreeKey = b.material;
            }
          }

          rig.faceMat.emissiveIntensity =
            0.84 + magnetPulse + b.flash * 0.75 + (isHovered ? 0.42 : 0);
          const faceTrans = b.alpha < 0.99;
          if (rig.faceMat.transparent !== faceTrans) {
            rig.faceMat.transparent = faceTrans;
            rig.faceMat.needsUpdate = true;
          }
          rig.faceMat.opacity = b.alpha;

          // Update glossy chamfered dark obsidian structural core
          rig.bodyMat.color.set(pbr.baseColor);
          rig.bodyMat.emissive.set(pbr.emissive);
          rig.bodyMat.emissiveIntensity =
            pbr.emissiveIntensity +
            magnetPulse +
            b.flash * 0.7 +
            (isHovered ? 0.25 : 0);
          rig.bodyMat.roughness = pbr.roughness;
          rig.bodyMat.metalness = pbr.metalness;
          if ('clearcoat' in rig.bodyMat) {
            rig.bodyMat.clearcoat = pbr.clearcoat;
            rig.bodyMat.clearcoatRoughness = pbr.clearcoatRoughness;
          }
          const effectiveOpacity = pbr.opacity * b.alpha;
          const needsTrans = effectiveOpacity < 0.99;
          if (rig.bodyMat.transparent !== needsTrans) {
            rig.bodyMat.transparent = needsTrans;
            rig.bodyMat.needsUpdate = true;
          }
          rig.bodyMat.opacity = effectiveOpacity;
        }

        rig.trimMat.color.set(isHovered ? '#FFFFFF' : pbr.trimColor);
        rig.trimMat.emissive.set(isHovered ? props.border : pbr.trimEmissive);
        rig.trimMat.emissiveIntensity = isHovered
          ? 1.35
          : (isIceGlass ? 1.05 : 0.85) + b.flash * 0.9 + magnetPulse * 1.1;
        if (rig.trimMat.transparent !== (b.alpha < 0.99)) {
          rig.trimMat.transparent = b.alpha < 0.99;
          rig.trimMat.needsUpdate = true;
        }
        rig.trimMat.opacity = b.alpha;
      }

      // 3. Sync Royal Golden Crown
      const crown = replayFrame ? replayFrame.crown : s.crown;
      if (crownGroup && crownGoldMat && crownHalo) {
        const cx = stageToWorldX(crown.wx);
        const cy = stageToWorldY(crown.wy) - 0.36;
        crownGroup.position.set(cx, cy, 0);
        const crownSpin = crown.landedOnPedestal ? s.elapsed * 1.4 : Math.sin(s.elapsed * 1.5) * 0.18;
        crownGroup.rotation.set(0, crownSpin, -crown.angle);

        crownGoldMat.emissiveIntensity = crown.landedOnPedestal
          ? 0.55 + Math.sin(s.elapsed * 6) * 0.2
          : slowMo
            ? 0.45
            : 0.26;

        crownHalo.visible = crown.landedOnPedestal;
        if (crownHalo.visible) {
          const hs = 1 + Math.sin(s.elapsed * 5) * 0.1;
          crownHalo.scale.set(hs, hs, 1);
        }
      }

      // 4. Sync Luminous Sparks
      const sparkList = replayFrame ? replayFrame.sparks : s.sparks;
      const maxSparks = Math.min(64, sparkList.length);
      ensureSparkPool(maxSparks);
      for (let i = 0; i < sparkPool.length; i++) {
        const rig = sparkPool[i];
        if (i >= maxSparks) {
          rig.sprite.visible = false;
          continue;
        }
        const sp = sparkList[i];
        const alpha = 'alpha' in sp ? sp.alpha : Math.max(0, sp.life / sp.maxLife);
        if (alpha <= 0.02) {
          rig.sprite.visible = false;
          continue;
        }
        rig.sprite.visible = true;
        rig.sprite.position.set(
          stageToWorldX(sp.x),
          stageToWorldY(sp.y),
          1.25 + Math.sin(i * 1.7) * 0.6
        );
        rig.mat.color.set(sp.color);
        rig.mat.opacity = alpha;
        const sc = Math.max(0.18, sp.size * 0.085) * (0.6 + alpha * 0.6);
        rig.sprite.scale.set(sc, sc, 1);
      }

      // 5. Sync Floating 3D Callout Sprites
      const calloutList = replayFrame ? replayFrame.callouts : s.callouts;
      const maxCallouts = Math.min(8, calloutList.length);
      ensureCalloutPool(maxCallouts);
      for (let i = 0; i < calloutPool.length; i++) {
        const rig = calloutPool[i];
        if (i >= maxCallouts) {
          rig.sprite.visible = false;
          continue;
        }
        const c = calloutList[i];
        const alpha = 'alpha' in c ? c.alpha : Math.min(1, c.life * 2);
        if (alpha <= 0.02) {
          rig.sprite.visible = false;
          continue;
        }
        const key = `${c.text}|${c.color}|${c.subtext ?? ''}`;
        if (rig.key !== key) {
          rig.key = key;
          rig.mat.map = getCalloutTex(c.text, c.color, c.subtext);
          rig.mat.needsUpdate = true;
        }
        rig.sprite.visible = true;
        rig.sprite.position.set(stageToWorldX(c.x), stageToWorldY(c.y), 1.9);
        rig.mat.opacity = alpha;
        rig.sprite.scale.set(4.1 * c.scale, 1.18 * c.scale, 1);
      }

      // 6. Slow-Mo Cinematic Camera Zoom for Tower Drops, Clutch Saves & Victory Crown Landing!
      const dropIncreased = !replayFrame && s.towerDropOffset > lastDropOffset + 4;
      lastDropOffset = s.towerDropOffset;
      if (dropIncreased) {
        // Trigger dramatic tower-drop punch-in (stronger on combo chains & final Crown drops!)
        const comboBoost = Math.min(0.28, s.combo * 0.045);
        dropZoomPulse = Math.max(dropZoomPulse, 0.44 + comboBoost);
      }
      if (!replayFrame && s.towerDropOffset > 2) {
        dropZoomPulse = Math.max(dropZoomPulse, 0.48);
      }
      dropZoomPulse = Math.max(0, dropZoomPulse - dt * 1.45);

      const panY = -camY * STACK_WORLD_SCALE;
      const crownWorldX = stageToWorldX(crown.wx);
      const crownWorldY = Math.max(0.8, stageToWorldY(crown.wy));

      let targetZoom = 0;
      let focusX = 0;
      let focusY = Math.max(2.0, crownWorldY * 0.58);

      if (slowMo) {
        // Intense Slow-Mo Clutch Zoom focusing right on the wobbling upper stack & Crown
        targetZoom = 0.86;
        focusX = crownWorldX * 0.55;
        focusY = Math.max(2.2, crownWorldY * 0.72);
      } else if (s.phase === 'VICTORY' && !replayFrame) {
        // Heroic Victory Crown Landing showcase close-up on the pedestal!
        targetZoom = 0.76;
        focusX = crownWorldX * 0.5;
        focusY = Math.max(1.15, crownWorldY);
      } else if (s.phase === 'COLLAPSED' && !replayFrame) {
        // Track tumbling Crown briefly during collapse
        targetZoom = 0.42;
        focusX = Math.max(-4.5, Math.min(4.5, crownWorldX * 0.45));
        focusY = Math.max(1.8, Math.min(7.5, crownWorldY * 0.65));
      } else if (dropZoomPulse > 0.04) {
        // Expressive Tower Drop cinematic punch-in as the stack slams down onto the podium!
        targetZoom = dropZoomPulse;
        focusX = crownWorldX * 0.3;
        focusY = Math.max(1.8, crownWorldY * 0.48);
      }

      const zoomRate = targetZoom > zoomAmount ? 6.5 : 3.0;
      zoomAmount += (targetZoom - zoomAmount) * Math.min(1, dt * zoomRate);
      smoothFocusY += (focusY - smoothFocusY) * Math.min(1, dt * 6.0);

      const shakeWorld = !replayFrame ? s.cameraShake * 0.032 : 0;

      ctx.setFocusTarget({
        x: focusX,
        y: smoothFocusY,
        z: 0,
        zoom: zoomAmount,
        panY,
        shake: shakeWorld,
      });
    },

    onDispose: () => {
      for (const tex of calloutTexCache.values()) tex.dispose();
      calloutTexCache.clear();
      for (const p of sharedPbrSets) p.dispose();
      for (const t of sharedTex) t.dispose();
      for (const g of sharedGeos) g.dispose();
      for (const m of sharedMats) m.dispose();
      sharedPbrSets = [];
      sharedTex = [];
      sharedGeos = [];
      sharedMats = [];
      filigreeSets = null;
      iceGlassMat = null;
      blockPool.length = 0;
      sparkPool.length = 0;
      calloutPool.length = 0;
      sparkTex = null;
      root = null;
    },
  };
}
