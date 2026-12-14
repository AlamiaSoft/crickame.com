import * as THREE from 'three';
import type {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
  CameraPresetId,
} from '../components/Arcade3DStage';
import {
  createBrushedMetalTextureSet,
  createCleftSlateTextureSet,
  createFeatheredRippleTexture,
  createInternalSparkleTexture,
  createLuminousGlassMaterial,
  createSoftLightPoolTexture,
  PBRTextureSet,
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
    position: [0, 18.6, 13.6],
    target: [0, -0.25, 0.75],
    fov: 40,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [0, 12.2, 17.4],
    target: [0, 0.25, -0.3],
    fov: 44,
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 23.4, 1.35],
    target: [0, 0, 0.2],
    fov: 38,
  },
];

export interface Prism3DAdapterDeps {
  getState: () => Prism3DSimState;
}

interface PrismVisualNode {
  group: THREE.Group;
  crystalGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh | null;
  badgeSprite: THREE.Sprite;
  badgeKey: string;
  kind: PrismKind;
  sides: number;
  baseRadius: number;
}

interface OrbVisualNode {
  group: THREE.Group;
  shellMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  poolMat: THREE.MeshBasicMaterial;
  trailMeshes: THREE.Mesh[];
  trailMats: THREE.MeshBasicMaterial[];
}

const PRISM_PALETTES: Record<
  PrismKind,
  { color: string; emissive: string; fresnel: string; core: number; badgeBg: string; badgeBorder: string }
> = {
  CRYSTAL: {
    color: '#38bdf8',
    emissive: '#0284c7',
    fresnel: '#bae6fd',
    core: 0xe0f2fe,
    badgeBg: 'rgba(8, 22, 42, 0.88)',
    badgeBorder: '#38bdf8',
  },
  NOVA: {
    color: '#f59e0b',
    emissive: '#d97706',
    fresnel: '#fef08a',
    core: 0xfef3c7,
    badgeBg: 'rgba(42, 20, 6, 0.9)',
    badgeBorder: '#fbbf24',
  },
  SPLITTER: {
    color: '#10b981',
    emissive: '#059669',
    fresnel: '#a7f3d0',
    core: 0xd1fae5,
    badgeBg: 'rgba(6, 36, 28, 0.9)',
    badgeBorder: '#34d399',
  },
  ARMOR: {
    color: '#a855f7',
    emissive: '#7e22ce',
    fresnel: '#e9d5ff',
    core: 0xf3e8ff,
    badgeBg: 'rgba(28, 12, 46, 0.9)',
    badgeBorder: '#c084fc',
  },
  BOSS: {
    color: '#f43f5e',
    emissive: '#e11d48',
    fresnel: '#fecdd3',
    core: 0xffe4e6,
    badgeBg: 'rgba(54, 10, 26, 0.94)',
    badgeBorder: '#fb7185',
  },
};

const _color = new THREE.Color();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

function disposeTextureSet(set: PBRTextureSet | null): void {
  if (!set) return;
  set.map.dispose();
  set.bumpMap?.dispose();
  set.roughnessMap?.dispose();
}

export function createPrism3DAdapter(deps: Prism3DAdapterDeps): Arcade3DAdapter {
  let ctxRef: Arcade3DContext | null = null;
  let rootGroup: THREE.Group | null = null;
  let vaultGroup: THREE.Group | null = null;
  let prismsGroup: THREE.Group | null = null;
  let orbsGroup: THREE.Group | null = null;
  let effectsGroup: THREE.Group | null = null;
  let aimGroup: THREE.Group | null = null;

  let slateTextures: PBRTextureSet | null = null;
  let metalTextures: PBRTextureSet | null = null;
  let sparkleTex: THREE.CanvasTexture | null = null;
  let poolTex: THREE.CanvasTexture | null = null;
  let rippleTex: THREE.CanvasTexture | null = null;

  let prismMaterials: Record<PrismKind, THREE.Material> | null = null;
  let baseRingMat: THREE.MeshStandardMaterial | null = null;
  let drainMat: THREE.MeshBasicMaterial | null = null;
  let railTrimMat: THREE.MeshStandardMaterial | null = null;
  let pylonCrystalMat: THREE.MeshStandardMaterial | null = null;

  // Paddle composite group
  let paddleGroup: THREE.Group | null = null;
  let paddleCoreMat: THREE.MeshStandardMaterial | null = null;
  let paddleCapMat: THREE.MeshStandardMaterial | null = null;
  let paddlePoolMat: THREE.MeshBasicMaterial | null = null;

  // Cue orb marker
  let cueGroup: THREE.Group | null = null;
  let cueRingMesh: THREE.Mesh | null = null;
  let cueCoreMat: THREE.MeshStandardMaterial | null = null;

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

  // Pools
  const prismNodes = new Map<number, PrismVisualNode>();
  const badgeCache = new Map<string, THREE.CanvasTexture>();
  const orbPool: OrbVisualNode[] = [];
  const shardPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  const ringPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  let builtVaultRevision = -1;
  let activeThemeId: string | null = null;
  let lastPaddleW = -1;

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
    c.beginPath();
    c.arc(64, 64, 42, 0, Math.PI * 2);
    c.fillStyle = pal.badgeBg;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = pal.badgeBorder;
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
    c.font = hp >= 10 || kind !== 'CRYSTAL' ? '900 38px "JetBrains Mono", monospace' : '900 46px "JetBrains Mono", monospace';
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
      fogDensity: 0.014,
      keyLightHex: hexNumToCss(theme.keyLightHex),
      keyLightIntensity: 2.35,
      rimLightHex: hexNumToCss(theme.rimLightHex),
      rimLightIntensity: 2.55,
      envIntensity: 0.88,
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
  }

  function rebuildVaultGeometry(poly: PolyTable, theme: PrismWorldTheme): void {
    if (!vaultGroup || !slateTextures || !metalTextures) return;

    while (vaultGroup.children.length > 0) {
      const child = vaultGroup.children.pop()!;
      disposeObjectTree(child);
    }

    // 1. Extruded Polygon Floor Slab (XZ plane)
    const shape = new THREE.Shape();
    poly.verts.forEach((v, idx) => {
      const wx = prismVaultToWorldX(v.x);
      const wz = prismVaultToWorldZ(v.y);
      // Shape is in XY; rotateX(-PI/2) maps (x, y) -> (x, 0, -y), so pass -wz for y
      if (idx === 0) shape.moveTo(wx, -wz);
      else shape.lineTo(wx, -wz);
    });
    shape.closePath();

    const floorGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.1,
      bevelSegments: 2,
    });
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, -0.44, 0);

    // Rescale planar UVs for crisp tileable slate grain
    const posAttr = floorGeo.attributes.position;
    const uvAttr = floorGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      uvAttr.setXY(i, posAttr.getX(i) * 0.16, posAttr.getZ(i) * 0.16);
    }
    uvAttr.needsUpdate = true;

    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.floorInnerHex).lerp(new THREE.Color('#273552'), 0.35),
      map: slateTextures.map,
      bumpMap: slateTextures.bumpMap,
      bumpScale: 0.035,
      roughnessMap: slateTextures.roughnessMap,
      roughness: 0.56,
      metalness: 0.22,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    vaultGroup.add(floorMesh);

    // 2. Subtle geometric blueprint grid plane sitting just above the floor
    const gridHelper = new THREE.GridHelper(18, 20, theme.railEmissiveHex, theme.floorOuterHex);
    gridHelper.position.set(0, 0.015, 0);
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.2;
    });
    vaultGroup.add(gridHelper);

    // 3. Dark metallic pedestal skirt underneath the vault
    const underPedestalGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.1,
      bevelEnabled: false,
    });
    underPedestalGeo.rotateX(-Math.PI / 2);
    underPedestalGeo.translate(0, -1.56, 0);
    const underPedestalMat = new THREE.MeshStandardMaterial({
      color: '#0b101d',
      roughness: 0.65,
      metalness: 0.55,
    });
    const underPedestal = new THREE.Mesh(underPedestalGeo, underPedestalMat);
    vaultGroup.add(underPedestal);

    // 4. Perimeter Rails (Obsidian metal housing + glowing bank trim, or pulsing drain barrier)
    const railBodyMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      map: metalTextures.map,
      roughnessMap: metalTextures.roughnessMap,
      roughness: 0.34,
      metalness: 0.78,
    });

    if (!railTrimMat) {
      railTrimMat = new THREE.MeshStandardMaterial({
        color: theme.railHex,
        emissive: theme.railEmissiveHex,
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.2,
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

      // Offset wall center slightly outward so inner collision surface aligns exactly with physics edge
      const nx = edge.nx;
      const nz = edge.ny;

      if (edge.isDrain) {
        const drainGeo = new THREE.BoxGeometry(length, 0.08, 0.14);
        const drainMesh = new THREE.Mesh(drainGeo, drainMat);
        drainMesh.position.set(mx, 0.06, mz);
        drainMesh.rotation.y = -angle;
        vaultGroup.add(drainMesh);
      } else {
        const railThickness = 0.36;
        const railHeight = 0.62;
        const railGeo = new THREE.BoxGeometry(length + 0.14, railHeight, railThickness);
        const railMesh = new THREE.Mesh(railGeo, railBodyMat);
        railMesh.position.set(
          mx - nx * (railThickness * 0.5),
          railHeight * 0.5 - 0.06,
          mz - nz * (railThickness * 0.5)
        );
        railMesh.rotation.y = -angle;
        railMesh.castShadow = true;
        railMesh.receiveShadow = true;
        vaultGroup.add(railMesh);

        // Glowing neon top bevel bar
        const trimGeo = new THREE.BoxGeometry(length + 0.08, 0.09, 0.11);
        const trimMesh = new THREE.Mesh(trimGeo, railTrimMat);
        trimMesh.position.set(
          mx - nx * 0.12,
          railHeight - 0.01,
          mz - nz * 0.12
        );
        trimMesh.rotation.y = -angle;
        vaultGroup.add(trimMesh);
      }
    }

    // 5. Corner Crystal Pylons at every polygon vertex
    if (!pylonCrystalMat) {
      pylonCrystalMat = new THREE.MeshStandardMaterial({
        color: theme.accentHex,
        emissive: theme.railEmissiveHex,
        emissiveIntensity: 1.15,
        roughness: 0.18,
        metalness: 0.25,
      });
    } else {
      pylonCrystalMat.color.set(theme.accentHex);
      pylonCrystalMat.emissive.set(theme.railEmissiveHex);
    }

    const pylonBaseGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.56, 6);
    const pylonGemGeo = new THREE.OctahedronGeometry(0.21, 0);
    for (const v of poly.verts) {
      const vx = prismVaultToWorldX(v.x);
      const vz = prismVaultToWorldZ(v.y);
      const base = new THREE.Mesh(pylonBaseGeo, railBodyMat);
      base.position.set(vx, 0.24, vz);
      base.castShadow = true;
      vaultGroup.add(base);

      const gem = new THREE.Mesh(pylonGemGeo, pylonCrystalMat);
      gem.position.set(vx, 0.72, vz);
      gem.scale.set(0.85, 1.35, 0.85);
      vaultGroup.add(gem);
    }
  }

  function createPrismNode(p: CrystalPrism): PrismVisualNode {
    const pal = PRISM_PALETTES[p.kind];
    const group = new THREE.Group();

    const rWorld = p.r * PRISM_WORLD_SCALE;
    const height = p.kind === 'BOSS' ? 1.55 : p.kind === 'ARMOR' ? 1.05 : p.kind === 'NOVA' ? 1.18 : 0.94;
    const segs = Math.max(3, p.sides);

    // Dark metallic socket pedestal ring resting on the slate floor
    const baseGeo = new THREE.CylinderGeometry(rWorld * 1.02, rWorld * 1.12, 0.14, segs);
    const baseMesh = new THREE.Mesh(baseGeo, baseRingMat!);
    baseMesh.position.y = 0.07;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const crystalGroup = new THREE.Group();
    crystalGroup.position.y = 0.14;
    group.add(crystalGroup);

    // Outer luminous crystal body (tapered faceted prism + faceted crown)
    const bodyGeo = new THREE.CylinderGeometry(rWorld * 0.76, rWorld * 0.96, height * 0.72, segs);
    const bodyMesh = new THREE.Mesh(bodyGeo, prismMaterials![p.kind]);
    bodyMesh.position.y = height * 0.36;
    bodyMesh.castShadow = true;
    crystalGroup.add(bodyMesh);

    const crownGeo = new THREE.ConeGeometry(rWorld * 0.76, height * 0.34, segs);
    const crownMesh = new THREE.Mesh(crownGeo, prismMaterials![p.kind]);
    crownMesh.position.y = height * 0.72 + height * 0.17;
    crystalGroup.add(crownMesh);

    // Glowing inner crystal heart
    const coreMat = new THREE.MeshBasicMaterial({
      color: pal.core,
      transparent: true,
      opacity: 0.9,
    });
    const coreMesh = new THREE.Mesh(innerCoreGeo!, coreMat);
    coreMesh.position.y = height * 0.48;
    coreMesh.scale.setScalar(rWorld * 0.44);
    crystalGroup.add(coreMesh);

    // Boss Apex Core orbital halo ring
    let haloMesh: THREE.Mesh | null = null;
    if (p.kind === 'BOSS') {
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.78,
      });
      haloMesh = new THREE.Mesh(bossHaloGeo!, haloMat);
      haloMesh.position.y = height * 0.55;
      haloMesh.scale.setScalar(rWorld * 1.45);
      group.add(haloMesh);
    }

    // Crisp floating HP badge sprite
    const badgeKey = `${p.kind}:${p.hp}`;
    const spriteMat = new THREE.SpriteMaterial({
      map: getBadgeTexture(p.kind, p.hp),
      transparent: true,
      depthTest: false,
    });
    const badgeSprite = new THREE.Sprite(spriteMat);
    badgeSprite.position.set(0, height + 0.52, 0);
    const badgeScale = p.kind === 'BOSS' ? 1.15 : 0.84;
    badgeSprite.scale.set(badgeScale, badgeScale, 1);
    badgeSprite.renderOrder = 10;
    group.add(badgeSprite);

    prismsGroup!.add(group);
    return {
      group,
      crystalGroup,
      coreMesh,
      haloMesh,
      badgeSprite,
      badgeKey,
      kind: p.kind,
      sides: p.sides,
      baseRadius: p.r,
    };
  }

  function buildPaddleVisual(): void {
    if (!rootGroup || !metalTextures || !poolTex) return;
    paddleGroup = new THREE.Group();

    const housingMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      map: metalTextures.map,
      roughness: 0.28,
      metalness: 0.85,
    });
    paddleCoreMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.5,
      roughness: 0.16,
      metalness: 0.15,
    });
    paddleCapMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#0891b2',
      emissiveIntensity: 1.2,
      roughness: 0.22,
      metalness: 0.5,
    });
    paddlePoolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1, 0.26, 0.42), housingMat);
    chassis.position.y = 0.16;
    chassis.castShadow = true;
    paddleGroup.add(chassis);

    const energyBar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.46), paddleCoreMat);
    energyBar.position.y = 0.24;
    paddleGroup.add(energyBar);

    const leftCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.32, 8), paddleCapMat);
    leftCap.position.set(-0.5, 0.18, 0);
    paddleGroup.add(leftCap);

    const rightCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.32, 8), paddleCapMat);
    rightCap.position.set(0.5, 0.18, 0);
    paddleGroup.add(rightCap);

    const pool = new THREE.Mesh(poolPlaneGeo!, paddlePoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.025;
    pool.scale.set(1.5, 0.9, 1);
    paddleGroup.add(pool);

    rootGroup.add(paddleGroup);
  }

  function buildCueVisual(): void {
    if (!rootGroup) return;
    cueGroup = new THREE.Group();
    cueCoreMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#0891b2',
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.1,
    });
    const sphere = new THREE.Mesh(orbShellGeo!, cueCoreMat);
    sphere.position.y = 0.28;
    cueGroup.add(sphere);

    const ringGeoCue = new THREE.RingGeometry(0.36, 0.46, 28);
    const ringMatCue = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    cueRingMesh = new THREE.Mesh(ringGeoCue, ringMatCue);
    cueRingMesh.rotation.x = -Math.PI / 2;
    cueRingMesh.position.y = 0.04;
    cueGroup.add(cueRingMesh);

    rootGroup.add(cueGroup);
  }

  function buildAimSightline(): void {
    if (!rootGroup) return;
    aimGroup = new THREE.Group();
    const beamGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    const nodeGeo = new THREE.RingGeometry(0.16, 0.28, 20);
    const segColors = [0x22d3ee, 0xfbbf24, 0xc084fc];

    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: segColors[i],
        transparent: true,
        opacity: 0.88,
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
        opacity: 0.9,
        side: THREE.DoubleSide,
      });
      const node = new THREE.Mesh(nodeGeo, mat);
      node.rotation.x = -Math.PI / 2;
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
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex!,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.42,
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
    pool.scale.setScalar(0.95);
    group.add(pool);

    const trailMeshes: THREE.Mesh[] = [];
    const trailMats: THREE.MeshBasicMaterial[] = [];
    for (let t = 0; t < 12; t++) {
      const tMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.4,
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

      slateTextures = createCleftSlateTextureSet('#111d36', '#080e1c', '#22d3ee', '#38bdf8', 17);
      metalTextures = createBrushedMetalTextureSet('#1e293b', false);
      sparkleTex = createInternalSparkleTexture();
      poolTex = createSoftLightPoolTexture();
      rippleTex = createFeatheredRippleTexture();

      shardGeo = new THREE.OctahedronGeometry(0.11, 0);
      ringGeo = new THREE.PlaneGeometry(1, 1);
      orbCoreGeo = new THREE.SphereGeometry(0.14, 14, 14);
      orbShellGeo = new THREE.SphereGeometry(0.24, 18, 18);
      trailDotGeo = new THREE.SphereGeometry(0.13, 8, 8);
      poolPlaneGeo = new THREE.PlaneGeometry(1.1, 1.1);
      innerCoreGeo = new THREE.OctahedronGeometry(1, 0);
      bossHaloGeo = new THREE.TorusGeometry(1, 0.06, 10, 32);

      baseRingMat = new THREE.MeshStandardMaterial({
        color: '#1e293b',
        map: metalTextures.map,
        roughness: 0.35,
        metalness: 0.78,
      });

      prismMaterials = {
        CRYSTAL: createLuminousGlassMaterial({
          color: PRISM_PALETTES.CRYSTAL.color,
          emissive: PRISM_PALETTES.CRYSTAL.emissive,
          emissiveIntensity: 0.62,
          fresnelColor: PRISM_PALETTES.CRYSTAL.fresnel,
          sparkleMap: sparkleTex,
          isSoftwareGl: ctx.isSoftwareGl,
        }),
        NOVA: createLuminousGlassMaterial({
          color: PRISM_PALETTES.NOVA.color,
          emissive: PRISM_PALETTES.NOVA.emissive,
          emissiveIntensity: 0.85,
          fresnelColor: PRISM_PALETTES.NOVA.fresnel,
          sparkleMap: sparkleTex,
          isSoftwareGl: ctx.isSoftwareGl,
        }),
        SPLITTER: createLuminousGlassMaterial({
          color: PRISM_PALETTES.SPLITTER.color,
          emissive: PRISM_PALETTES.SPLITTER.emissive,
          emissiveIntensity: 0.7,
          fresnelColor: PRISM_PALETTES.SPLITTER.fresnel,
          sparkleMap: sparkleTex,
          isSoftwareGl: ctx.isSoftwareGl,
        }),
        ARMOR: createLuminousGlassMaterial({
          color: PRISM_PALETTES.ARMOR.color,
          emissive: PRISM_PALETTES.ARMOR.emissive,
          emissiveIntensity: 0.68,
          opacity: 0.9,
          fresnelColor: PRISM_PALETTES.ARMOR.fresnel,
          sparkleMap: sparkleTex,
          isSoftwareGl: ctx.isSoftwareGl,
        }),
        BOSS: createLuminousGlassMaterial({
          color: PRISM_PALETTES.BOSS.color,
          emissive: PRISM_PALETTES.BOSS.emissive,
          emissiveIntensity: 0.95,
          fresnelColor: PRISM_PALETTES.BOSS.fresnel,
          sparkleMap: sparkleTex,
          isSoftwareGl: ctx.isSoftwareGl,
        }),
      };

      buildPaddleVisual();
      buildCueVisual();
      buildAimSightline();

      // Pre-allocate shard & ring pools
      for (let i = 0; i < 64; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.9,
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
          opacity: 0.8,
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
      applyWorldAtmosphere(init.theme);
      rebuildVaultGeometry(init.poly, init.theme);
      builtVaultRevision = init.vaultRevision;
    },

    onFrame(ctx) {
      const sim = deps.getState();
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

      // Pulse drain energy barrier
      if (drainMat) {
        drainMat.opacity = 0.56 + Math.sin(sim.elapsed * 5.2) * 0.24;
      }

      // 2. Sync Crystal Prisms
      const activeIds = new Set<number>();
      for (const p of sim.prisms) {
        activeIds.add(p.id);
        let node = prismNodes.get(p.id);
        if (!node || node.kind !== p.kind || node.sides !== p.sides) {
          if (node) {
            prismsGroup!.remove(node.group);
            disposeObjectTree(node.group);
          }
          node = createPrismNode(p);
          prismNodes.set(p.id, node);
        }

        const wx = prismVaultToWorldX(p.x);
        const wz = prismVaultToWorldZ(p.y);
        node.group.position.set(wx, 0, wz);
        node.crystalGroup.rotation.y = -p.rot;

        // Impact squash/punch + gentle hover pulse
        const hitBoost = 1 + p.hitFlash * 0.22;
        const bob = Math.sin(sim.elapsed * 2.8 + p.id * 0.9) * 0.04;
        node.crystalGroup.scale.set(hitBoost, 1 + p.hitFlash * 0.12, hitBoost);
        node.crystalGroup.position.y = 0.14 + bob;

        node.coreMesh.rotation.y = sim.elapsed * 1.9 + p.id;
        node.coreMesh.rotation.x = sim.elapsed * 1.1;

        if (node.haloMesh) {
          node.haloMesh.rotation.x = Math.PI * 0.35 + Math.sin(sim.elapsed * 1.5) * 0.22;
          node.haloMesh.rotation.y = sim.elapsed * 1.4;
        }

        const wantKey = `${p.kind}:${p.hp}`;
        if (node.badgeKey !== wantKey) {
          node.badgeKey = wantKey;
          const sMat = node.badgeSprite.material as THREE.SpriteMaterial;
          sMat.map = getBadgeTexture(p.kind, p.hp);
          sMat.needsUpdate = true;
        }
      }

      // Remove shattered prisms
      for (const [id, node] of prismNodes.entries()) {
        if (!activeIds.has(id)) {
          prismsGroup!.remove(node.group);
          disposeObjectTree(node.group);
          prismNodes.delete(id);
        }
      }

      // 3. Sync Energy Deflector Paddle
      if (paddleGroup && paddleCoreMat && paddlePoolMat) {
        const px = prismVaultToWorldX(sim.paddleX);
        const pz = prismVaultToWorldZ(sim.paddleY);
        paddleGroup.position.set(px, 0, pz);

        const desiredWidth = sim.paddleW * PRISM_WORLD_SCALE;
        if (Math.abs(desiredWidth - lastPaddleW) > 0.01) {
          lastPaddleW = desiredWidth;
          paddleGroup.scale.set(desiredWidth, 1, 1);
        }

        if (sim.paddleFlash > 0.05) {
          paddleCoreMat.color.set('#6ee7b7');
          paddleCoreMat.emissive.set('#34d399');
          paddleCoreMat.emissiveIntensity = 1.6 + sim.paddleFlash * 1.5;
          paddlePoolMat.color.set('#34d399');
          paddlePoolMat.opacity = 0.45 + sim.paddleFlash * 0.3;
        } else {
          paddleCoreMat.color.set(sim.theme.railHex);
          paddleCoreMat.emissive.set(sim.theme.railEmissiveHex);
          paddleCoreMat.emissiveIntensity = 1.35;
          paddlePoolMat.color.set(sim.theme.railHex);
          paddlePoolMat.opacity = 0.32;
        }
      }

      // 4. Sync Cue Orb
      if (cueGroup && cueRingMesh) {
        cueGroup.visible = sim.canShoot;
        if (sim.canShoot) {
          cueGroup.position.set(
            prismVaultToWorldX(sim.cueX),
            0,
            prismVaultToWorldZ(sim.cueY)
          );
          const pulse = 1 + Math.sin(sim.elapsed * 4.5) * 0.14;
          cueRingMesh.scale.setScalar(pulse);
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
            aimBeamMats[i].opacity = 0.72 + Math.sin(sim.elapsed * 8 + i) * 0.18;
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
          aimNodes[i].position.set(prismVaultToWorldX(bp.x), 0.14, prismVaultToWorldZ(bp.y));
          const s = 1 + Math.sin(sim.elapsed * 9 + i) * 0.22;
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
        node.shellMat.emissiveIntensity = orb.banks >= 3 ? 2.1 : orb.banks === 2 ? 1.7 : 1.35;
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
      baseRingMat?.dispose();
      drainMat?.dispose();
      railTrimMat?.dispose();
      pylonCrystalMat?.dispose();

      shardGeo?.dispose();
      ringGeo?.dispose();
      orbCoreGeo?.dispose();
      orbShellGeo?.dispose();
      trailDotGeo?.dispose();
      poolPlaneGeo?.dispose();
      innerCoreGeo?.dispose();
      bossHaloGeo?.dispose();

      disposeTextureSet(slateTextures);
      disposeTextureSet(metalTextures);
      sparkleTex?.dispose();
      poolTex?.dispose();
      rippleTex?.dispose();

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
