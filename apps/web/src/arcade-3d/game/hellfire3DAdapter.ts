/**
 * GAMEPAD.win — Hellfire Rider HD-2.5D Hybrid 3D Stage Adapter
 *
 * Combines:
 * - Curved 3D panoramic infernal landscape backdrops (user's curated hellscapes + obsidian skyline)
 *   with seamless mirrored horizontal parallax scrolling
 * - Glossy wet-obsidian elevated 3D highway bridge with real-time dynamic PointLight reflections,
 *   metallic guardrails, steel underside girders, burning tire trails & roadside torchlight pylons
 * - High-fidelity HD-2.5D illustrated Hero Chopper (real-time CanvasTexture compositing the user's
 *   custom Hellfire Bike + 3/4 spinning spoked wheels + toggleable Emerald Skull Helmet)
 * - High-fidelity HD-2.5D illustrated Enemy & Winged Demon Overlord Boss cutouts with grounded
 *   energy pools, 3D lighting, impact flashes & dynamic motion
 * - True 3D interactive set pieces: Frosted Glass Walls, Blazing Rings of Fire, Stunt Ramps,
 *   Grapple Hooks, Lava Geysers, Articulated Chain Whip & rising Hellfire ash embers
 */

import * as THREE from 'three';
import {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
} from '../components/Arcade3DStage';
import {
  createFrostedAcrylicMaterial,
  createLuminousGlassMaterial,
  createSoftLightPoolTexture,
  createSpeedStreakTexture,
} from './arcade3DKit';
import type { Hellfire3DSnapshot } from './hellfireEngine';
import {
  computeWorldMorphState,
  getHellfireSpriteBank,
  HELLFIRE_BG_CATALOG,
  renderCompositeHeroCanvas,
  type HellfireBgKey,
  type HellfireEnemySpriteId,
} from './hellfireSprites';
import {
  getHellfireBikeSkin,
  getHellfireWorld,
  type HellfireWorldId,
} from './hellfireWorlds';

// Hero is ALWAYS anchored in the left-third of every viewport aspect ratio!
const HERO_3D_X = -5.2;

export const HELLFIRE_3D_PRESETS: ArcadeCameraPreset[] = [
  {
    id: 'iso',
    label: 'Side 3D',
    position: [-0.6, 3.15, 17.2],
    target: [-0.3, 2.25, 0],
    fov: 38,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [-5.6, 2.2, 14.4],
    target: [-0.9, 2.15, 0],
    fov: 40,
  },
  {
    id: 'top',
    label: 'Chase',
    position: [-7.2, 3.9, 13.0],
    target: [-0.8, 2.05, 0],
    fov: 42,
  },
];

/** Glossy wet dark-obsidian asphalt texture with subtle specular lanes & glowing micro-cracks */
function createGlossyHighwayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0A0B12';
  ctx.fillRect(0, 0, 512, 256);

  // Fine asphalt grain
  for (let i = 0; i < 1400; i += 1) {
    const x = (i * 197) % 512;
    const y = (i * 113) % 256;
    const shade = 12 + (i % 16);
    ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Polished wet specular wheel-track bands
  const wetGrad1 = ctx.createLinearGradient(0, 48, 0, 108);
  wetGrad1.addColorStop(0, 'rgba(30, 41, 59, 0)');
  wetGrad1.addColorStop(0.5, 'rgba(56, 70, 98, 0.24)');
  wetGrad1.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = wetGrad1;
  ctx.fillRect(0, 48, 512, 60);

  const wetGrad2 = ctx.createLinearGradient(0, 148, 0, 208);
  wetGrad2.addColorStop(0, 'rgba(30, 41, 59, 0)');
  wetGrad2.addColorStop(0.5, 'rgba(56, 70, 98, 0.24)');
  wetGrad2.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = wetGrad2;
  ctx.fillRect(0, 148, 512, 60);

  // Subtle double yellow/ember center markings
  ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
  ctx.fillRect(0, 124, 512, 3);
  ctx.fillRect(0, 130, 512, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 1);
  return tex;
}

/** Atmospheric gradient fade texture to blend the bottom of the panoramic landscape into the abyss */
function createHorizonMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(8, 8, 18, 0.0)');
  grad.addColorStop(0.45, 'rgba(12, 10, 20, 0.55)');
  grad.addColorStop(0.85, 'rgba(6, 6, 12, 0.94)');
  grad.addColorStop(1.0, 'rgba(4, 4, 10, 1.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface EnemyBillboardSlot {
  root: THREE.Group;
  plane: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
}

export function createHellfire3DAdapter(
  getSnapshot: () => Hellfire3DSnapshot | null,
): Arcade3DAdapter {
  let root: THREE.Group | null = null;
  let roadGroup: THREE.Group | null = null;

  // Curved Panoramic World Landscape Backdrops (Dual-layer smooth multi-vista morph!)
  let panoramaMesh: THREE.Mesh | null = null;
  let panoramaMat: THREE.MeshBasicMaterial | null = null;
  let panoramaNextMesh: THREE.Mesh | null = null;
  let panoramaNextMat: THREE.MeshBasicMaterial | null = null;
  let horizonGlowMesh: THREE.Mesh | null = null;
  let horizonGlowMat: THREE.MeshBasicMaterial | null = null;
  const catalogBgTextures: Partial<Record<HellfireBgKey, THREE.Texture>> = {};
  let activeWorldId: HellfireWorldId | null = null;
  let activeBgCurKey: HellfireBgKey | null = null;
  let activeBgNextKey: HellfireBgKey | null = null;

  // HD-2.5D Hero Chopper Rig (Real-time CanvasTexture + 3D lighting & fire effects)
  let heroRoot: THREE.Group | null = null;
  let heroCanvas: HTMLCanvasElement | null = null;
  let heroCtx: CanvasRenderingContext2D | null = null;
  let heroTex: THREE.CanvasTexture | null = null;
  let heroPlane: THREE.Mesh | null = null;
  let heroPlaneMat: THREE.MeshBasicMaterial | null = null;
  let heroUnderGlow: THREE.Mesh | null = null;
  let heroUnderGlowMat: THREE.MeshBasicMaterial | null = null;
  let heroLight: THREE.PointLight | null = null;
  const heroExhaustPlumes: THREE.Mesh[] = [];
  let heroExhaustMat: THREE.MeshBasicMaterial | null = null;

  // HD-2.5D Demon Overlord Boss Rig
  let bossRoot: THREE.Group | null = null;
  let bossPlane: THREE.Mesh | null = null;
  let bossMat: THREE.MeshBasicMaterial | null = null;
  let bossHalo: THREE.Mesh | null = null;
  let bossLight: THREE.PointLight | null = null;

  // Spectral Helmet Apparition during Penance Stare
  let spectralMesh: THREE.Mesh | null = null;
  let spectralMat: THREE.MeshBasicMaterial | null = null;
  let spectralTexBound = false;

  // Cached CanvasTextures for the 4 enemy archetypes + boss
  const spriteTextures: Partial<Record<HellfireEnemySpriteId, THREE.CanvasTexture>> = {};
  let lastBankVersion = -1;

  // Dynamic Object Pools
  const rampPool: THREE.Group[] = [];
  const ringPool: THREE.Group[] = [];
  const glassPool: THREE.Group[] = [];
  const hookPool: THREE.Group[] = [];
  const chasmPool: THREE.Group[] = [];
  const geyserPool: THREE.Group[] = [];
  const barricadePool: THREE.Group[] = [];
  const orbPool: THREE.Mesh[] = [];
  const fireballPool: THREE.Group[] = [];

  const enemyPools: Record<'rival_biker' | 'leaper_demon' | 'chaser_rider' | 'wraith', EnemyBillboardSlot[]> = {
    rival_biker: [],
    leaper_demon: [],
    chaser_rider: [],
    wraith: [],
  };

  // Highway details, chain whip, beams, fire tire trail
  const chainLinks: THREE.Mesh[] = [];
  const beamMeshes: THREE.Mesh[] = [];
  const roadDashes: THREE.Mesh[] = [];
  const roadPosts: Array<{ group: THREE.Group; orb: THREE.Mesh }> = [];
  const bridgeGirders: THREE.Mesh[] = [];
  const trailMeshes: THREE.Mesh[] = [];

  // Instanced Particles
  let ambientEmbers: THREE.InstancedMesh | null = null;
  let emberInst: THREE.InstancedMesh | null = null;
  let shardInst: THREE.InstancedMesh | null = null;
  const AMBIENT_COUNT = 54;
  const MAX_EMBERS = 96;
  const MAX_SHARDS = 64;

  // Shared materials & textures
  let roadTex: THREE.CanvasTexture | null = null;
  let poolTex: THREE.CanvasTexture | null = null;
  let streakTex: THREE.CanvasTexture | null = null;
  let roadEdgeMat: THREE.MeshBasicMaterial | null = null;
  let roadDashMat: THREE.MeshBasicMaterial | null = null;
  let postOrbMat: THREE.MeshBasicMaterial | null = null;
  let trailMat: THREE.MeshBasicMaterial | null = null;
  let chainMat: THREE.MeshBasicMaterial | null = null;

  const disposables: Array<{ dispose: () => void }> = [];
  let elapsed = 0;

  const _dummy = new THREE.Object3D();
  const _color = new THREE.Color();
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _vDir = new THREE.Vector3();
  const _yUp = new THREE.Vector3(0, 1, 0);

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  /** Syncs decoded enemy/boss/helmet matte cutouts from hellfireSprites into THREE.CanvasTextures */
  function syncSpriteTextures(): void {
    const bank = getHellfireSpriteBank();
    if (bank.version === lastBankVersion) return;
    lastBankVersion = bank.version;

    const enemyIds: Array<'rival_biker' | 'leaper_demon' | 'chaser_rider' | 'wraith'> = [
      'rival_biker',
      'leaper_demon',
      'chaser_rider',
      'wraith',
    ];
    for (const id of enemyIds) {
      const canvas = bank.enemies[id];
      if (canvas && !spriteTextures[id]) {
        const tex = track(new THREE.CanvasTexture(canvas));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        spriteTextures[id] = tex;

        for (const slot of enemyPools[id]) {
          slot.mat.map = tex;
          slot.mat.opacity = 1;
          slot.mat.needsUpdate = true;
        }
      }
    }

    const bossCanvas = bank.enemies.boss ?? bank.helmetCrimson ?? bank.helmetRaw;
    if (bossCanvas && !spriteTextures.boss && bank.enemies.boss) {
      const tex = track(new THREE.CanvasTexture(bank.enemies.boss));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      spriteTextures.boss = tex;
      if (bossMat) {
        bossMat.map = tex;
        bossMat.opacity = 1;
        bossMat.needsUpdate = true;
      }
    } else if (bossCanvas && bossMat && !bossMat.map) {
      const tempTex = track(new THREE.CanvasTexture(bossCanvas));
      tempTex.colorSpace = THREE.SRGBColorSpace;
      bossMat.map = tempTex;
      bossMat.opacity = 1;
      bossMat.needsUpdate = true;
    }

    if (!spectralTexBound && bank.helmetReady && bank.helmetRaw && spectralMat) {
      const sTex = track(new THREE.CanvasTexture(bank.helmetRaw));
      sTex.colorSpace = THREE.SRGBColorSpace;
      spectralMat.map = sTex;
      spectralMat.needsUpdate = true;
      spectralTexBound = true;
    }
  }

  function applyWorldTheme(worldId: HellfireWorldId, ctx: Arcade3DContext): void {
    if (worldId === activeWorldId) return;
    activeWorldId = worldId;
    activeBgCurKey = null;
    activeBgNextKey = null;
    const def = getHellfireWorld(worldId);

    if (horizonGlowMat) {
      horizonGlowMat.color.set(def.accentHex);
    }
    if (roadEdgeMat) roadEdgeMat.color.set(def.trackEdgeHex).multiplyScalar(1.32);
    if (roadDashMat) roadDashMat.color.set(def.accentHex);
    if (postOrbMat) postOrbMat.color.set(def.accentHex).multiplyScalar(1.38);

    ctx.setAtmosphere({
      backgroundHex: def.skyStops[0],
      fogHex: def.skyStops[1],
      fogDensity: 0.0042,
      keyLightHex:
        worldId === 'skyscraper' ? '#BAE6FD' : worldId === 'cemetery' ? '#A7F3D0' : '#FFDFB8',
      keyLightIntensity: 1.85,
      rimLightHex: def.accentHex,
      rimLightIntensity: 1.25,
      hemiSkyHex: def.skyStops[2],
      hemiGroundHex: '#180B10',
      hemiIntensity: 0.65,
      envIntensity: 0.9,
      exposure: 1.06,
    });
  }

  function initObjectPools(parent: THREE.Group, isSoftwareGl: boolean): void {
    // 1. Stunt Kicker Ramps (Obsidian steel with glowing launch chevron lip)
    const rampShape = new THREE.Shape();
    rampShape.moveTo(0, 0);
    rampShape.lineTo(1, 0);
    rampShape.lineTo(1, 1);
    rampShape.closePath();
    const rampGeo = track(
      new THREE.ExtrudeGeometry(rampShape, {
        depth: 2.5,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
    );
    rampGeo.translate(-0.5, 0, -1.25);
    const rampBodyMat = track(
      new THREE.MeshStandardMaterial({
        color: '#191422',
        roughness: 0.36,
        metalness: 0.72,
      }),
    );
    const rampLipMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FDE047').multiplyScalar(1.36),
        toneMapped: false,
      }),
    );
    for (let i = 0; i < 6; i += 1) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(rampGeo, rampBodyMat));
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.14, 2.62)), rampLipMat);
      lip.position.set(0.48, 0.98, 0);
      g.add(lip);
      g.visible = false;
      parent.add(g);
      rampPool.push(g);
    }

    // 2. Blazing Rings of Fire (Layered fiery portal + jagged flame corona matching cover card!)
    const ringOuterGeo = track(new THREE.TorusGeometry(1.0, 0.14, 12, 32));
    const ringOuterMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F97316').multiplyScalar(1.36),
        toneMapped: false,
      }),
    );
    const ringCoreGeo = track(new THREE.TorusGeometry(0.94, 0.055, 8, 28));
    const ringCoreMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FEF08A').multiplyScalar(1.44),
        toneMapped: false,
      }),
    );
    const ringGlowMat = track(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#F97316',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: true,
      }),
    );
    const flameSpikeGeo = track(new THREE.ConeGeometry(0.14, 0.48, 5));
    for (let i = 0; i < 6; i += 1) {
      const g = new THREE.Group();
      const ringHolder = new THREE.Group();
      ringHolder.rotation.y = Math.PI * 0.32;
      ringHolder.add(new THREE.Mesh(ringOuterGeo, ringOuterMat));
      ringHolder.add(new THREE.Mesh(ringCoreGeo, ringCoreMat));
      const glowDisk = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 3.2)), ringGlowMat);
      ringHolder.add(glowDisk);
      for (let s = 0; s < 12; s += 1) {
        const ang = (s / 12) * Math.PI * 2;
        const sp = new THREE.Mesh(flameSpikeGeo, ringOuterMat);
        sp.position.set(Math.cos(ang) * 1.1, Math.sin(ang) * 1.1, 0);
        sp.rotation.z = ang - Math.PI / 2;
        ringHolder.add(sp);
      }
      g.add(ringHolder);
      g.visible = false;
      parent.add(g);
      ringPool.push(g);
    }

    // 3. Shatterable Frosted Glass Walls
    const glassMat = track(
      createFrostedAcrylicMaterial({
        color: '#BAE6FD',
        emissive: '#38BDF8',
        emissiveIntensity: 0.38,
        opacity: 0.72,
        isSoftwareGl,
      }),
    );
    const glassEdgeMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38F2FF').multiplyScalar(1.36),
        toneMapped: false,
      }),
    );
    const glassPaneGeo = track(new THREE.BoxGeometry(0.28, 1.0, 2.8));
    const glassFrameGeo = track(new THREE.BoxGeometry(0.34, 0.08, 2.88));
    for (let i = 0; i < 6; i += 1) {
      const g = new THREE.Group();
      const pane = new THREE.Mesh(glassPaneGeo, glassMat);
      pane.position.y = 0.5;
      g.add(pane);
      const topBar = new THREE.Mesh(glassFrameGeo, glassEdgeMat);
      topBar.position.y = 1.0;
      g.add(topBar);
      const botBar = new THREE.Mesh(glassFrameGeo, glassEdgeMat);
      botBar.position.y = 0.04;
      g.add(botBar);
      g.visible = false;
      parent.add(g);
      glassPool.push(g);
    }

    // 4. Overhead Cyan Grapple Hooks
    const hookGeo = track(new THREE.OctahedronGeometry(0.36, 0));
    const hookRingGeo = track(new THREE.TorusGeometry(0.56, 0.055, 8, 20));
    const hookMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38F2FF').multiplyScalar(1.4),
        toneMapped: false,
      }),
    );
    for (let i = 0; i < 6; i += 1) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(hookGeo, hookMat));
      g.add(new THREE.Mesh(hookRingGeo, hookMat));
      g.visible = false;
      parent.add(g);
      hookPool.push(g);
    }

    // 5. Molten Lava Chasms
    const chasmCoreGeo = track(new THREE.BoxGeometry(1.0, 0.16, 3.6));
    const chasmMat = track(new THREE.MeshBasicMaterial({ color: '#050308' }));
    const chasmLavaMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F97316').multiplyScalar(1.34),
        toneMapped: false,
      }),
    );
    for (let i = 0; i < 5; i += 1) {
      const g = new THREE.Group();
      const pit = new THREE.Mesh(chasmCoreGeo, chasmMat);
      pit.position.y = 0.04;
      g.add(pit);
      const rim = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.1, 3.35)), chasmLavaMat);
      rim.position.y = -0.02;
      g.add(rim);
      g.visible = false;
      parent.add(g);
      chasmPool.push(g);
    }

    // 6. Erupting Lava Geysers
    const geyserColGeo = track(new THREE.CylinderGeometry(0.36, 0.54, 1.0, 10));
    geyserColGeo.translate(0, 0.5, 0);
    const geyserMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FB923C').multiplyScalar(1.36),
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      }),
    );
    const ventGeo = track(new THREE.CylinderGeometry(0.58, 0.72, 0.24, 10));
    const ventMat = track(
      new THREE.MeshStandardMaterial({ color: '#1F151A', roughness: 0.65, metalness: 0.55 }),
    );
    for (let i = 0; i < 5; i += 1) {
      const g = new THREE.Group();
      const vent = new THREE.Mesh(ventGeo, ventMat);
      vent.position.y = 0.12;
      g.add(vent);
      const col = new THREE.Mesh(geyserColGeo, geyserMat);
      col.name = 'col';
      g.add(col);
      g.visible = false;
      parent.add(g);
      geyserPool.push(g);
    }

    // 7. Spiked Iron Hell-Barricades
    const barGeo = track(new THREE.BoxGeometry(0.92, 1.0, 2.5));
    const barMat = track(
      new THREE.MeshStandardMaterial({ color: '#241825', roughness: 0.48, metalness: 0.62 }),
    );
    const stripeMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F59E0B').multiplyScalar(1.28),
        toneMapped: false,
      }),
    );
    for (let i = 0; i < 8; i += 1) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(barGeo, barMat);
      body.position.y = 0.5;
      g.add(body);
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.16, 2.58)), stripeMat);
      stripe.position.y = 0.76;
      g.add(stripe);
      g.visible = false;
      parent.add(g);
      barricadePool.push(g);
    }

    // 8. Soul Embers (Refractive Glassy Gems!)
    const orbGeo = track(new THREE.OctahedronGeometry(0.32, 0));
    const orbMat = track(
      createLuminousGlassMaterial({
        color: '#FEF08A',
        emissive: '#38F2FF',
        emissiveIntensity: 0.72,
        opacity: 0.92,
        roughness: 0.08,
        fresnelColor: '#FDE047',
        fresnelStrength: 1.0,
        isSoftwareGl,
      }),
    );
    for (let i = 0; i < 28; i += 1) {
      const m = new THREE.Mesh(orbGeo, orbMat);
      m.visible = false;
      parent.add(m);
      orbPool.push(m);
    }

    // 9. Boss Fireballs
    const fbGeo = track(new THREE.IcosahedronGeometry(0.46, 1));
    const fbMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F43F5E').multiplyScalar(1.42),
        toneMapped: false,
      }),
    );
    const fbHaloGeo = track(new THREE.TorusGeometry(0.62, 0.06, 8, 16));
    const fbHaloMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FDE047').multiplyScalar(1.4),
        toneMapped: false,
      }),
    );
    for (let i = 0; i < 8; i += 1) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(fbGeo, fbMat));
      g.add(new THREE.Mesh(fbHaloGeo, fbHaloMat));
      g.visible = false;
      parent.add(g);
      fireballPool.push(g);
    }

    // 10. HD-2.5D Illustrated Enemy Pools (Crisp Matte-Cutout Character Planes + Ground Glow Pools!)
    const enemySpecs: Array<{
      key: 'rival_biker' | 'leaper_demon' | 'chaser_rider' | 'wraith';
      size: number;
      yOffset: number;
      glowHex: string;
      glowW: number;
    }> = [
      { key: 'rival_biker', size: 3.15, yOffset: 1.38, glowHex: '#F43F5E', glowW: 2.9 },
      { key: 'leaper_demon', size: 2.75, yOffset: 1.18, glowHex: '#F97316', glowW: 2.3 },
      { key: 'chaser_rider', size: 3.05, yOffset: 1.36, glowHex: '#C084FC', glowW: 2.8 },
      { key: 'wraith', size: 2.85, yOffset: 1.35, glowHex: '#38F2FF', glowW: 2.2 },
    ];

    for (const spec of enemySpecs) {
      const planeGeo = track(new THREE.PlaneGeometry(spec.size, spec.size));
      const glowGeo = track(new THREE.PlaneGeometry(spec.glowW, 1.55));
      for (let i = 0; i < 6; i += 1) {
        const g = new THREE.Group();
        const mat = track(
          new THREE.MeshBasicMaterial({
            color: '#FFFFFF',
            transparent: true,
            opacity: 0,
            alphaTest: 0.04,
            side: THREE.DoubleSide,
            toneMapped: true,
          }),
        );
        const plane = new THREE.Mesh(planeGeo, mat);
        plane.position.y = spec.yOffset;
        g.add(plane);

        const glowMat = track(
          new THREE.MeshBasicMaterial({
            map: poolTex,
            color: spec.glowHex,
            transparent: true,
            opacity: 0.44,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: true,
          }),
        );
        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.045;
        g.add(glow);

        g.visible = false;
        parent.add(g);
        enemyPools[spec.key].push({ root: g, plane, mat, glow, glowMat });
      }
    }

    // 11. Articulated 3D Hellfire Chain Whip Links
    chainMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FDE047').multiplyScalar(1.42),
        toneMapped: false,
      }),
    );
    const linkGeo = track(new THREE.TorusGeometry(0.16, 0.046, 6, 12));
    for (let i = 0; i < 16; i += 1) {
      const lk = new THREE.Mesh(linkGeo, chainMat);
      lk.visible = false;
      parent.add(lk);
      chainLinks.push(lk);
    }

    // 12. Penance Overdrive Lightning Beams
    const beamGeo = track(new THREE.CylinderGeometry(0.08, 0.15, 1, 8));
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38F2FF').multiplyScalar(1.48),
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
      }),
    );
    for (let i = 0; i < 12; i += 1) {
      const bm = new THREE.Mesh(beamGeo, beamMat);
      bm.visible = false;
      parent.add(bm);
      beamMeshes.push(bm);
    }

    // 13. Blazing Fire Tire Trail Ribbon Segments
    trailMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F97316').multiplyScalar(1.32),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: true,
      }),
    );
    const trailGeo = track(new THREE.PlaneGeometry(1.15, 0.48));
    for (let i = 0; i < 14; i += 1) {
      const tr = new THREE.Mesh(trailGeo, trailMat);
      tr.rotation.x = -Math.PI / 2;
      tr.position.y = 0.05;
      tr.visible = false;
      parent.add(tr);
      trailMeshes.push(tr);
    }

    // 14. Penance Slow-Mo Spectral Skull Apparition
    spectralMat = track(
      new THREE.MeshBasicMaterial({
        color: '#4ADE80',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: true,
      }),
    );
    spectralMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(6.6, 6.6)), spectralMat);
    spectralMesh.position.set(0.4, 3.6, -4.6);
    spectralMesh.visible = false;
    parent.add(spectralMesh);

    // 15. Rising Ambient Hellfire Embers + Gameplay Sparks & Crystal Glass Shards
    const emberGeo = track(new THREE.OctahedronGeometry(0.11, 0));
    const emberMat = track(
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      }),
    );
    ambientEmbers = new THREE.InstancedMesh(emberGeo, emberMat, AMBIENT_COUNT);
    ambientEmbers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(ambientEmbers);

    emberInst = new THREE.InstancedMesh(emberGeo, emberMat, MAX_EMBERS);
    emberInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(emberInst);

    const shardGeo = track(new THREE.TetrahedronGeometry(0.18, 0));
    const shardMat = track(
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.92,
        toneMapped: false,
      }),
    );
    shardInst = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHARDS);
    shardInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(shardInst);
  }

  return {
    onInit(ctx: Arcade3DContext) {
      // Ensure sprite bank preloading is running immediately
      getHellfireSpriteBank();
      ctx.setBloomParams(0.22, 1.18);

      root = new THREE.Group();
      ctx.rootGroup.add(root);

      roadTex = track(createGlossyHighwayTexture());
      poolTex = track(createSoftLightPoolTexture());
      streakTex = track(createSpeedStreakTexture());
      const mistTex = track(createHorizonMistTexture());

      // Preload all 6 curated infernal landscape textures with seamless mirrored wrapping & wide scale
      const loader = new THREE.TextureLoader();
      const bgKeys = Object.keys(HELLFIRE_BG_CATALOG) as HellfireBgKey[];
      for (const key of bgKeys) {
        const tex = track(loader.load(HELLFIRE_BG_CATALOG[key]));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(1.28, 1);
        tex.anisotropy = 4;
        catalogBgTextures[key] = tex;
      }

      // 1. Dual Curved Panoramic Infernal Landscape Arcs (Slow majestic drift + smooth 3-vista morph!)
      const panoGeo = track(
        new THREE.CylinderGeometry(52, 52, 29, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
      );
      panoramaMat = track(
        new THREE.MeshBasicMaterial({
          map: catalogBgTextures.bg_7 ?? null,
          color: '#EAE6F2',
          side: THREE.BackSide,
          fog: false,
          toneMapped: true,
        }),
      );
      panoramaMesh = new THREE.Mesh(panoGeo, panoramaMat);
      panoramaMesh.position.set(0, 8.6, 26);
      root.add(panoramaMesh);

      const panoNextGeo = track(
        new THREE.CylinderGeometry(51.4, 51.4, 29, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
      );
      panoramaNextMat = track(
        new THREE.MeshBasicMaterial({
          map: catalogBgTextures.bg_skyscraper ?? null,
          color: '#EAE6F2',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.BackSide,
          fog: false,
          toneMapped: true,
        }),
      );
      panoramaNextMesh = new THREE.Mesh(panoNextGeo, panoramaNextMat);
      panoramaNextMesh.position.set(0, 8.6, 26);
      panoramaNextMesh.visible = false;
      root.add(panoramaNextMesh);

      // Subtle atmospheric horizon blend ribbon bridging panorama & elevated highway
      const mistPlane = new THREE.Mesh(
        track(new THREE.PlaneGeometry(110, 9.5)),
        track(
          new THREE.MeshBasicMaterial({
            map: mistTex,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            fog: false,
            toneMapped: true,
          }),
        ),
      );
      mistPlane.position.set(0, 0.2, -16.5);
      root.add(mistPlane);

      horizonGlowMat = track(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: '#F97316',
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        }),
      );
      horizonGlowMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(66, 9)), horizonGlowMat);
      horizonGlowMesh.position.set(0, 2.2, -15.5);
      root.add(horizonGlowMesh);

      // 2. Elevated Glossy Wet-Obsidian Highway Bridge Deck (Cover Card Polish!)
      roadGroup = new THREE.Group();
      root.add(roadGroup);

      const deckMat = track(
        ctx.isSoftwareGl
          ? new THREE.MeshStandardMaterial({
              map: roadTex,
              roughness: 0.34,
              metalness: 0.42,
            })
          : new THREE.MeshPhysicalMaterial({
              map: roadTex,
              roughness: 0.24,
              metalness: 0.32,
              clearcoat: 0.78,
              clearcoatRoughness: 0.16,
            }),
      );
      const deckMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(92, 4.8)), deckMat);
      deckMesh.rotation.x = -Math.PI / 2;
      deckMesh.position.set(0, 0, 0);
      roadGroup.add(deckMesh);

      // Elevated concrete/steel bridge deck apron & parapet walls
      const steelMat = track(
        new THREE.MeshStandardMaterial({
          color: '#171A26',
          roughness: 0.46,
          metalness: 0.68,
        }),
      );
      const apronFront = new THREE.Mesh(track(new THREE.BoxGeometry(92, 0.72, 0.36)), steelMat);
      apronFront.position.set(0, -0.34, 2.48);
      roadGroup.add(apronFront);

      const backBarrier = new THREE.Mesh(track(new THREE.BoxGeometry(92, 0.62, 0.28)), steelMat);
      backBarrier.position.set(0, 0.28, -2.42);
      roadGroup.add(backBarrier);

      // Glowing molten/neon highway edge rails
      roadEdgeMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#FB923C').multiplyScalar(1.32),
          toneMapped: false,
        }),
      );
      const edgeGeo = track(new THREE.BoxGeometry(92, 0.085, 0.1));
      const edgeBack = new THREE.Mesh(edgeGeo, roadEdgeMat);
      edgeBack.position.set(0, 0.62, -2.35);
      roadGroup.add(edgeBack);

      const edgeFront = new THREE.Mesh(edgeGeo, roadEdgeMat);
      edgeFront.position.set(0, 0.05, 2.38);
      roadGroup.add(edgeFront);

      // High-speed center highway dashes
      roadDashMat = track(
        new THREE.MeshBasicMaterial({
          color: '#FB923C',
          transparent: true,
          opacity: 0.74,
          toneMapped: true,
        }),
      );
      const dashGeo = track(new THREE.PlaneGeometry(1.75, 0.14));
      for (let i = 0; i < 20; i += 1) {
        const dash = new THREE.Mesh(dashGeo, roadDashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(-40 + i * 4.4, 0.025, 0);
        roadGroup.add(dash);
        roadDashes.push(dash);
      }

      // Scrolling Steel Bridge Support Columns beneath highway (3D depth cue!)
      const girderGeo = track(new THREE.BoxGeometry(0.62, 7.2, 4.2));
      for (let i = 0; i < 12; i += 1) {
        const girder = new THREE.Mesh(girderGeo, steelMat);
        girder.position.set(-42 + i * 7.8, -4.1, 0);
        roadGroup.add(girder);
        bridgeGirders.push(girder);
      }

      // Sleek Roadside Gothic Highway Lamp Stanchions along the back guardrail
      const poleGeo = track(new THREE.CylinderGeometry(0.06, 0.09, 2.85, 8));
      const armGeo = track(new THREE.BoxGeometry(0.12, 0.08, 0.95));
      const orbGeo = track(new THREE.SphereGeometry(0.16, 10, 10));
      postOrbMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#FB923C').multiplyScalar(1.38),
          toneMapped: false,
        }),
      );
      for (let i = 0; i < 12; i += 1) {
        const pg = new THREE.Group();
        const pole = new THREE.Mesh(poleGeo, steelMat);
        pole.position.y = 1.45;
        pg.add(pole);

        const arm = new THREE.Mesh(armGeo, steelMat);
        arm.position.set(0, 2.85, 0.42);
        pg.add(arm);

        const orb = new THREE.Mesh(orbGeo, postOrbMat);
        orb.position.set(0, 2.78, 0.82);
        pg.add(orb);

        pg.position.set(-42 + i * 7.8, 0.3, -2.55);
        roadGroup.add(pg);
        roadPosts.push({ group: pg, orb });
      }

      // 3. HD-2.5D Illustrated Hero Rig (Exact User Hellfire Bike + Spinning Wheels + Emerald Helmet!)
      heroRoot = new THREE.Group();
      heroRoot.position.set(HERO_3D_X, 0, 0.15);
      root.add(heroRoot);

      heroCanvas = document.createElement('canvas');
      heroCanvas.width = 420;
      heroCanvas.height = 356;
      heroCtx = heroCanvas.getContext('2d');
      heroTex = track(new THREE.CanvasTexture(heroCanvas));
      heroTex.colorSpace = THREE.SRGBColorSpace;
      heroTex.minFilter = THREE.LinearFilter;
      heroTex.magFilter = THREE.LinearFilter;
      heroTex.generateMipmaps = false;

      heroPlaneMat = track(
        new THREE.MeshBasicMaterial({
          map: heroTex,
          color: '#FFFFFF',
          transparent: true,
          alphaTest: 0.03,
          side: THREE.DoubleSide,
          toneMapped: true,
        }),
      );
      heroPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(4.6, 3.9)), heroPlaneMat);
      heroPlane.position.set(-0.08, 1.72, 0);
      heroRoot.add(heroPlane);

      // Local Fiery 3D PointLight illuminating the wet obsidian highway & passing obstacles!
      heroLight = new THREE.PointLight('#FF7A24', 5.2, 14, 1.35);
      heroLight.position.set(0.3, 1.65, 1.85);
      heroRoot.add(heroLight);

      // Grounded fire light pool beneath the blazing chopper tires
      heroUnderGlowMat = track(
        new THREE.MeshBasicMaterial({
          map: poolTex,
          color: '#F97316',
          transparent: true,
          opacity: 0.56,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        }),
      );
      heroUnderGlow = new THREE.Mesh(track(new THREE.PlaneGeometry(4.4, 2.2)), heroUnderGlowMat);
      heroUnderGlow.rotation.x = -Math.PI / 2;
      heroUnderGlow.position.set(0.15, 0.045, 0);
      heroRoot.add(heroUnderGlow);

      // 3D Twin Additive Exhaust Flame Ribbons trailing behind rear pipes
      heroExhaustMat = track(
        new THREE.MeshBasicMaterial({
          map: streakTex,
          color: '#FB923C',
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: true,
        }),
      );
      const exhaustGeo = track(new THREE.PlaneGeometry(1.7, 0.44));
      exhaustGeo.translate(-0.85, 0, 0);
      for (let i = 0; i < 2; i += 1) {
        const plume = new THREE.Mesh(exhaustGeo, heroExhaustMat);
        plume.position.set(-1.35, 0.65 + i * 0.22, -0.15 + i * 0.3);
        heroRoot.add(plume);
        heroExhaustPlumes.push(plume);
      }

      // 4. HD-2.5D Winged Demon Overlord Boss Rig
      bossRoot = new THREE.Group();
      bossMat = track(
        new THREE.MeshBasicMaterial({
          color: '#FFFFFF',
          transparent: true,
          opacity: 0,
          alphaTest: 0.04,
          side: THREE.DoubleSide,
          toneMapped: true,
        }),
      );
      bossPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(5.5, 5.5)), bossMat);
      bossRoot.add(bossPlane);

      const bossHaloMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#FB7185').multiplyScalar(1.38),
          toneMapped: false,
        }),
      );
      bossHalo = new THREE.Mesh(track(new THREE.TorusGeometry(2.35, 0.075, 8, 32)), bossHaloMat);
      bossHalo.position.z = -0.35;
      bossRoot.add(bossHalo);

      bossLight = new THREE.PointLight('#F43F5E', 4.5, 16, 1.4);
      bossLight.position.set(-0.6, 0.2, 2.2);
      bossRoot.add(bossLight);

      bossRoot.visible = false;
      root.add(bossRoot);

      // 5. Dynamic Object & Enemy Pools
      initObjectPools(root, ctx.isSoftwareGl);

      // Default atmosphere & initial world theme
      applyWorldTheme('highway', ctx);
      syncSpriteTextures();
    },

    onFrame(ctx: Arcade3DContext, dt: number) {
      elapsed += dt;
      const snap = getSnapshot();
      if (!snap || !root || !heroRoot) return;

      applyWorldTheme(snap.worldId, ctx);
      syncSpriteTextures();

      // Hero-anchored coordinate projection (guaranteed visible on EVERY aspect ratio!)
      const viewW = Math.max(640, snap.width);
      const pxToWorld = 19.8 / viewW;
      const to3DX = (x2d: number) => HERO_3D_X + (x2d - snap.bikeX) * pxToWorld;
      const to3DY = (yAboveGround: number) => Math.max(0, yAboveGround * pxToWorld * 1.06);

      // Subtle camera-facing yaw so HD-2.5D character cutouts stay lush & crisp in Drama / Chase angles
      const camYaw = Math.atan2(ctx.camera.position.x - HERO_3D_X, Math.max(6, ctx.camera.position.z));
      const heroSoftYaw = THREE.MathUtils.clamp(camYaw * 0.34, -0.26, 0.26);

      // 1. Slow Majestic Multi-Landscape Morph + Wet Highway + Posts + Bridge Girders
      const morph = computeWorldMorphState(snap.worldId, snap.worldScroll);
      const curTex = catalogBgTextures[morph.currentKey];
      const nextTex = catalogBgTextures[morph.nextKey];

      if (panoramaMat && curTex) {
        if (activeBgCurKey !== morph.currentKey) {
          activeBgCurKey = morph.currentKey;
          panoramaMat.map = curTex;
          panoramaMat.needsUpdate = true;
        }
        curTex.offset.x = ((snap.worldScroll * 0.000054) + morph.segmentIndex * 0.27) % 2;
      }

      if (panoramaNextMesh && panoramaNextMat && nextTex) {
        if (morph.blend > 0.002) {
          if (activeBgNextKey !== morph.nextKey) {
            activeBgNextKey = morph.nextKey;
            panoramaNextMat.map = nextTex;
            panoramaNextMat.needsUpdate = true;
          }
          nextTex.offset.x = ((snap.worldScroll * 0.000054) + (morph.segmentIndex + 1) * 0.27) % 2;
          panoramaNextMat.opacity = morph.blend;
          panoramaNextMesh.visible = true;
        } else {
          panoramaNextMesh.visible = false;
        }
      }

      if (roadTex) {
        roadTex.offset.x = (snap.worldScroll * pxToWorld * 0.095) % 1;
      }

      const dashWrap = 88;
      const dashOffset = (snap.worldScroll * pxToWorld) % 4.4;
      for (let i = 0; i < roadDashes.length; i += 1) {
        let x = -40 + i * 4.4 - dashOffset;
        if (x < -44) x += dashWrap;
        roadDashes[i].position.x = x;
      }

      const postSpan = 93.6;
      const postOffset = (snap.worldScroll * pxToWorld) % 7.8;
      for (let i = 0; i < roadPosts.length; i += 1) {
        let x = -42 + i * 7.8 - postOffset;
        if (x < -46.8) x += postSpan;
        roadPosts[i].group.position.x = x;
        const pulse = 0.88 + Math.sin(elapsed * 8 + i * 1.4) * 0.16;
        roadPosts[i].orb.scale.setScalar(pulse);
      }

      for (let i = 0; i < bridgeGirders.length; i += 1) {
        let x = -42 + i * 7.8 - postOffset;
        if (x < -46.8) x += postSpan;
        bridgeGirders[i].position.x = x;
      }

      // 2. Update HD-2.5D Illustrated Hero Chopper Rig
      const isOver = snap.overdriveTimer > 0;
      const blinkHide = snap.invulnTimer > 0 && !isOver && Math.floor(snap.invulnTimer * 18) % 2 === 0;
      const skin = getHellfireBikeSkin(snap.skinId);

      const bike3DX = HERO_3D_X;
      const bike3DY = to3DY(snap.bikeY);
      const susp = -snap.suspensionOffset * pxToWorld * 0.85;

      heroRoot.visible = !blinkHide;
      heroRoot.position.set(bike3DX, bike3DY + susp, 0.18);
      heroRoot.rotation.set(0, heroSoftYaw, -snap.bikePitch);

      // Update live HD hero CanvasTexture (spins actual 3/4 artwork wheels + emerald helmet flame mane!)
      if (heroCtx && heroCanvas && heroTex) {
        const rendered = renderCompositeHeroCanvas(heroCtx, heroCanvas.width, heroCanvas.height, {
          bank: getHellfireSpriteBank(),
          skinId: snap.skinId,
          helmetEquipped: snap.helmetEquipped,
          overdrive: isOver,
          wheelAngle: snap.wheelAngle,
          elapsed: snap.elapsed,
          speed: snap.speed,
          boostActive: snap.boostTimer > 0,
        });
        if (rendered) {
          heroTex.needsUpdate = true;
        }
      }

      // Update Hero 3D PointLight & Grounded Fire Pool
      const glowHex = isOver ? '#38F2FF' : skin.cMid;
      if (heroLight) {
        heroLight.color.set(glowHex);
        heroLight.intensity = (isOver ? 6.8 : 5.0) + Math.sin(elapsed * 16) * 0.55;
      }
      if (heroUnderGlow && heroUnderGlowMat) {
        heroUnderGlowMat.color.set(glowHex);
        heroUnderGlow.position.y = Math.max(0.04, -bike3DY - susp + 0.045);
        const hFade = Math.max(0.14, 1 - bike3DY * 0.14);
        heroUnderGlowMat.opacity = (isOver ? 0.72 : 0.52) * hFade;
        heroUnderGlow.scale.set(1 + (1 - hFade) * 0.35, 1, 1);
      }

      // Animate 3D Rear Exhaust Ribbons
      const boostScale = isOver ? 1.5 : snap.boostTimer > 0 ? 1.25 : 0.82;
      if (heroExhaustMat) {
        heroExhaustMat.color.set(isOver ? '#38F2FF' : skin.cMid);
      }
      for (let i = 0; i < heroExhaustPlumes.length; i += 1) {
        const pl = heroExhaustPlumes[i];
        const flick = 0.78 + Math.sin(elapsed * 26 + i * 2.1) * 0.25;
        pl.scale.set(boostScale * flick, 0.82 + flick * 0.26, 1);
      }

      // 3. Blazing Fire Tire Trail Ribbon on Highway Surface
      if (trailMat) {
        trailMat.color.set(isOver ? '#38F2FF' : skin.cMid).multiplyScalar(1.32);
      }
      for (let i = 0; i < trailMeshes.length; i += 1) {
        const tr = trailMeshes[i];
        if (snap.grounded && !blinkHide) {
          tr.visible = true;
          const t = i / trailMeshes.length;
          tr.position.set(
            bike3DX - 1.45 - i * 0.78,
            0.055,
            0.12 + Math.sin(elapsed * 18 + i) * 0.06,
          );
          tr.scale.set(1.0 - t * 0.38, Math.max(0.16, 1.0 - t * 0.82), 1);
        } else {
          tr.visible = false;
        }
      }

      // 4. Update HD-2.5D Winged Demon Overlord Boss
      if (bossRoot && bossPlane && bossMat && bossHalo && bossLight) {
        if (snap.boss.active && snap.boss.hp > 0) {
          bossRoot.visible = true;
          const bx = to3DX(snap.boss.x);
          const by = to3DY(snap.boss.y) + 1.5;
          bossRoot.position.set(
            bx,
            by + Math.sin(snap.boss.phase * 2.0) * 0.22,
            0.1,
          );
          bossRoot.rotation.set(0, heroSoftYaw * 0.65, Math.sin(snap.boss.phase * 1.2) * 0.055);
          bossHalo.rotation.z = elapsed * 2.1;

          const hurt = snap.boss.hurtFlash > 0;
          if (hurt) {
            bossMat.color.set('#FFFFFF').multiplyScalar(1.85);
            bossLight.color.set('#38F2FF');
            bossLight.intensity = 7.5;
          } else {
            bossMat.color.set('#FFFFFF');
            bossLight.color.set(snap.worldId === 'citadel' ? '#F43F5E' : '#F97316');
            bossLight.intensity = 4.6 + Math.sin(elapsed * 9) * 0.6;
          }
        } else {
          bossRoot.visible = false;
        }
      }

      // 5. Update All Pooled World Entities (Ramps, Rings, Glass Walls, Hooks, Chasms, Geysers, Barricades, Orbs, Fireballs)
      let rampIdx = 0;
      let ringIdx = 0;
      let glassIdx = 0;
      let hookIdx = 0;
      let chasmIdx = 0;
      let geyserIdx = 0;
      let barIdx = 0;
      let orbIdx = 0;
      let fbIdx = 0;

      for (let i = 0; i < snap.entities.length; i += 1) {
        const e = snap.entities[i];
        const cx = to3DX(e.x + e.w * 0.5);
        if (cx < -22 || cx > 28) continue;

        const w3 = Math.max(0.5, e.w * pxToWorld);
        const h3 = Math.max(0.5, e.h * pxToWorld * 1.06);
        const yBase = to3DY(e.y);

        if (e.kind === 'ramp' && rampIdx < rampPool.length) {
          const m = rampPool[rampIdx++];
          m.visible = true;
          m.position.set(cx, 0.02, 0);
          m.scale.set(w3, h3 * 1.12, 1);
        } else if (e.kind === 'ring' && ringIdx < ringPool.length) {
          const m = ringPool[ringIdx++];
          m.visible = true;
          const rScale = Math.max(0.95, h3 * 0.56);
          m.position.set(cx, yBase + h3 * 0.52, 0);
          m.scale.setScalar(rScale);
          m.rotation.z = Math.sin(elapsed * 4 + e.phase) * 0.08;
        } else if (e.kind === 'glass_wall' && glassIdx < glassPool.length) {
          const m = glassPool[glassIdx++];
          m.visible = true;
          m.position.set(cx, yBase, 0);
          m.scale.set(1, h3 * 1.15, 1);
        } else if (e.kind === 'hook' && hookIdx < hookPool.length) {
          const m = hookPool[hookIdx++];
          m.visible = true;
          m.position.set(cx, yBase + 0.5, 0);
          m.rotation.y = elapsed * 2.8 + e.phase;
          m.rotation.z = Math.sin(elapsed * 3 + e.phase) * 0.25;
        } else if (e.kind === 'chasm' && chasmIdx < chasmPool.length) {
          const m = chasmPool[chasmIdx++];
          m.visible = true;
          m.position.set(cx, 0, 0);
          m.scale.set(w3, 1, 1);
        } else if (e.kind === 'geyser' && geyserIdx < geyserPool.length) {
          const m = geyserPool[geyserIdx++];
          m.visible = true;
          m.position.set(cx, 0, 0);
          const erupting = Math.sin(e.phase * 0.72) > -0.15;
          const col = m.getObjectByName('col');
          if (col) {
            col.visible = erupting;
            col.scale.set(1, erupting ? h3 * (0.95 + Math.sin(elapsed * 22) * 0.1) : 0.01, 1);
          }
        } else if (e.kind === 'barricade' && barIdx < barricadePool.length) {
          const m = barricadePool[barIdx++];
          m.visible = true;
          m.position.set(cx, yBase, 0);
          m.scale.set(Math.max(0.95, w3), h3 * 1.06, 1);
        } else if (e.kind === 'soul_orb' && orbIdx < orbPool.length) {
          const m = orbPool[orbIdx++];
          m.visible = true;
          m.position.set(cx, yBase + 0.45 + Math.sin(elapsed * 5 + e.phase) * 0.16, 0);
          m.rotation.y = elapsed * 3.4 + e.phase;
          m.rotation.x = elapsed * 1.8;
        } else if (e.kind === 'fireball' && fbIdx < fireballPool.length) {
          const m = fireballPool[fbIdx++];
          m.visible = true;
          m.position.set(cx, yBase + 0.52, 0.15);
          m.rotation.z = elapsed * 8;
          m.rotation.x = elapsed * 5;
        }
      }

      for (let i = rampIdx; i < rampPool.length; i += 1) rampPool[i].visible = false;
      for (let i = ringIdx; i < ringPool.length; i += 1) ringPool[i].visible = false;
      for (let i = glassIdx; i < glassPool.length; i += 1) glassPool[i].visible = false;
      for (let i = hookIdx; i < hookPool.length; i += 1) hookPool[i].visible = false;
      for (let i = chasmIdx; i < chasmPool.length; i += 1) chasmPool[i].visible = false;
      for (let i = geyserIdx; i < geyserPool.length; i += 1) geyserPool[i].visible = false;
      for (let i = barIdx; i < barricadePool.length; i += 1) barricadePool[i].visible = false;
      for (let i = orbIdx; i < orbPool.length; i += 1) orbPool[i].visible = false;
      for (let i = fbIdx; i < fireballPool.length; i += 1) fireballPool[i].visible = false;

      // 6. Update HD-2.5D Illustrated Enemies (Rival Bikers, Leapers, Raiders, Wraiths)
      const used: Record<'rival_biker' | 'leaper_demon' | 'chaser_rider' | 'wraith', number> = {
        rival_biker: 0,
        leaper_demon: 0,
        chaser_rider: 0,
        wraith: 0,
      };

      for (let i = 0; i < snap.enemies.length; i += 1) {
        const en = snap.enemies[i];
        const ex = to3DX(en.x + en.w * 0.5);
        if (ex < -22 || ex > 28) continue;
        const ey = to3DY(en.y);

        const key: 'rival_biker' | 'leaper_demon' | 'chaser_rider' | 'wraith' =
          en.archetype === 'rival_biker' ||
          en.archetype === 'leaper_demon' ||
          en.archetype === 'chaser_rider'
            ? en.archetype
            : 'wraith';

        const pool = enemyPools[key];
        const idx = used[key];
        if (idx >= pool.length) continue;
        used[key] = idx + 1;

        const slot = pool[idx];
        slot.root.visible = true;

        const bob =
          key === 'wraith'
            ? Math.sin(elapsed * 4.5 + en.phase) * 0.24
            : key === 'chaser_rider'
              ? Math.sin(elapsed * 7 + en.phase) * 0.1
              : Math.sin(elapsed * 12 + en.phase) * 0.05;
        slot.root.position.set(ex, ey + bob, 0.05);
        slot.root.rotation.set(
          0,
          heroSoftYaw * 0.72,
          key === 'rival_biker'
            ? -0.06 + Math.sin(elapsed * 8 + en.phase) * 0.04
            : key === 'wraith'
              ? Math.sin(elapsed * 3.2 + en.phase) * 0.08
              : 0,
        );

        // Ground contact glow stays anchored on the highway surface
        slot.glow.position.y = Math.max(0.04, -ey - bob + 0.045);
        slot.glowMat.opacity = Math.max(0.14, 0.48 - ey * 0.08);

        if (en.hitFlash > 0) {
          slot.mat.color.set('#FFFFFF').multiplyScalar(1.85);
        } else {
          slot.mat.color.set('#FFFFFF');
        }
      }

      for (const k of ['rival_biker', 'leaper_demon', 'chaser_rider', 'wraith'] as const) {
        const pool = enemyPools[k];
        for (let i = used[k]; i < pool.length; i += 1) {
          pool[i].root.visible = false;
        }
      }

      // 7. Articulated 3D Hellfire Chain Whip
      if (snap.chainTimer > 0 && chainMat) {
        chainMat.color.set(isOver ? '#38F2FF' : skin.cGold).multiplyScalar(1.44);
        const progress = 1 - snap.chainTimer / Math.max(0.01, snap.chainDuration);
        const origX = bike3DX + 0.55;
        const origY = bike3DY + 1.95;

        let endX = origX + 6.4 * Math.sin(Math.min(1, progress * 1.15) * Math.PI * 0.85);
        let endY = origY + Math.sin(-0.95 + progress * 1.65) * 3.1;
        if (snap.chainGrappleTarget) {
          endX = to3DX(snap.chainGrappleTarget.x);
          endY = to3DY(snap.groundY - snap.chainGrappleTarget.y);
        }

        for (let i = 0; i < chainLinks.length; i += 1) {
          const lk = chainLinks[i];
          lk.visible = true;
          const t = (i + 1) / chainLinks.length;
          const lx = THREE.MathUtils.lerp(origX, endX, t);
          const ly =
            THREE.MathUtils.lerp(origY, endY, t) +
            Math.sin(t * Math.PI) * (snap.chainGrappleTarget ? 0.35 : 0.72 * (1 - progress));
          lk.position.set(lx, ly, 0.28);
          lk.rotation.set(i % 2 === 0 ? 0.3 : Math.PI / 2, elapsed * 10 + i, t * 2);
        }
      } else {
        for (let i = 0; i < chainLinks.length; i += 1) chainLinks[i].visible = false;
      }

      // 8. Penance Overdrive Lightning Beams
      for (let i = 0; i < beamMeshes.length; i += 1) {
        const bm = beamMeshes[i];
        if (i < snap.penanceBeams.length) {
          const b = snap.penanceBeams[i];
          bm.visible = true;
          _vA.set(bike3DX + 0.35, bike3DY + 2.35, 0.25);
          _vB.set(to3DX(b.targetX), to3DY(snap.groundY - b.targetY), 0.15);
          _vDir.subVectors(_vB, _vA);
          const len = Math.max(0.2, _vDir.length());
          bm.position.copy(_vA).addScaledVector(_vDir, 0.5);
          bm.scale.set(1, len, 1);
          bm.quaternion.setFromUnitVectors(_yUp, _vDir.normalize());
        } else {
          bm.visible = false;
        }
      }

      // 9. Penance Slow-Mo Spectral Skull Helmet Apparition
      if (spectralMesh && spectralMat) {
        if (snap.penanceSlowMoTimer > 0 && spectralTexBound) {
          const t = Math.min(1, snap.penanceSlowMoTimer / 0.82);
          spectralMesh.visible = true;
          spectralMesh.scale.setScalar(1.0 + (1 - t) * 0.42);
          spectralMat.opacity = Math.sin(t * Math.PI) * 0.72;
        } else {
          spectralMesh.visible = false;
        }
      }

      // 10. Ambient Rising Hellfire Ash Embers
      if (ambientEmbers) {
        const def = getHellfireWorld(snap.worldId);
        _color.set(def.accentHex).multiplyScalar(1.25);
        for (let i = 0; i < AMBIENT_COUNT; i += 1) {
          const seed = i * 37.13;
          const x = (((seed * 19 - snap.worldScroll * 0.015) % 44) + 44) % 44 - 22;
          const y = ((seed * 7 + elapsed * (0.8 + (i % 5) * 0.22)) % 11) + 0.2;
          const z = -2.2 - (i % 9) * 1.15;
          const sc = 0.45 + (i % 4) * 0.25;
          _dummy.position.set(x, y, z);
          _dummy.rotation.set(elapsed + i, elapsed * 1.5, i);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          ambientEmbers.setMatrixAt(i, _dummy.matrix);
          ambientEmbers.setColorAt(i, _color);
        }
        ambientEmbers.instanceMatrix.needsUpdate = true;
        if (ambientEmbers.instanceColor) ambientEmbers.instanceColor.needsUpdate = true;
      }

      // 11. Gameplay Sparks & Shattered Glass Shards
      if (emberInst && shardInst) {
        let eCount = 0;
        let sCount = 0;
        for (let i = 0; i < snap.particles.length; i += 1) {
          const p = snap.particles[i];
          const alpha = Math.max(0, p.life / Math.max(0.01, p.maxLife));
          const px = to3DX(p.x);
          const py = to3DY(snap.groundY - p.y);
          const pz = ((i % 7) - 3) * 0.22;

          _dummy.position.set(px, py, pz);
          _dummy.rotation.set(elapsed * 5 + i, elapsed * 7 + i, i);
          _dummy.scale.setScalar(Math.max(0.15, (p.size / 4.8) * alpha));
          _dummy.updateMatrix();
          _color.set(p.color).multiplyScalar(1.28);

          if (p.kind === 'shard' && sCount < MAX_SHARDS) {
            shardInst.setMatrixAt(sCount, _dummy.matrix);
            shardInst.setColorAt(sCount, _color);
            sCount += 1;
          } else if (eCount < MAX_EMBERS) {
            emberInst.setMatrixAt(eCount, _dummy.matrix);
            emberInst.setColorAt(eCount, _color);
            eCount += 1;
          }
        }
        emberInst.count = eCount;
        emberInst.instanceMatrix.needsUpdate = true;
        if (emberInst.instanceColor) emberInst.instanceColor.needsUpdate = true;

        shardInst.count = sCount;
        shardInst.instanceMatrix.needsUpdate = true;
        if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
      }

      // 12. Subtle Impact Camera Shake via Arcade3DStage focus shake
      if (snap.shakeTime > 0 && snap.shakeMag > 0) {
        ctx.setFocusTarget({
          x: HERO_3D_X + 3.2,
          y: 2.0,
          z: 0,
          zoom: 0,
          shake: Math.min(0.22, snap.shakeMag * 0.016),
        });
      } else {
        ctx.setFocusTarget(null);
      }
    },

    onDispose() {
      for (const d of disposables) {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      }
      disposables.length = 0;
      if (root && root.parent) {
        root.parent.remove(root);
      }
      root = null;
      heroRoot = null;
      bossRoot = null;
      roadGroup = null;
    },
  };
}
