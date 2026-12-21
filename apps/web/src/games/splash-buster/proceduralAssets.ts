import * as THREE from 'three';
import type { BlockKind, BlockShape, ObstacleKind, SplashTheme, TableStyle } from './types';

export interface SplashMaterialLibrary {
  balsa: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodTrim: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  ice: THREE.MeshPhysicalMaterial;
  fruitCrate: THREE.MeshStandardMaterial;
  tntBody: THREE.MeshStandardMaterial;
  tntIron: THREE.MeshStandardMaterial;
  duckYellow: THREE.MeshPhysicalMaterial;
  duckBeak: THREE.MeshStandardMaterial;
  duckEye: THREE.MeshStandardMaterial;
  jarLiquid: THREE.MeshStandardMaterial;
  jarCork: THREE.MeshStandardMaterial;
  cannonIron: THREE.MeshStandardMaterial;
  cannonBrass: THREE.MeshStandardMaterial;
  cannonOak: THREE.MeshStandardMaterial;
  cricketBall: THREE.MeshStandardMaterial;
  ironBall: THREE.MeshStandardMaterial;
  bombBall: THREE.MeshStandardMaterial;
  bombGlow: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface CannonRig {
  root: THREE.Group;
  yawGroup: THREE.Group;
  pitchGroup: THREE.Group;
  barrelGroup: THREE.Group;
  muzzlePoint: THREE.Object3D;
  chargeRing: THREE.Mesh;
}

export interface ThemePalette {
  skyColor: number;
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  celestialHex: string;
  stars: boolean;
  fogColor: number;
  hemiSky: number;
  hemiGround: number;
  sunColor: number;
  waterColor: number;
  pedestalTopColor: string;
  pedestalSideColor: number;
  islandColor: number;
  leafColor: number;
  rockColor: number;
}

export const THEME_PALETTES: Record<SplashTheme, ThemePalette> = {
  sunlit_courtyard: {
    skyColor: 0x67c3f8,
    skyTopHex: '#1d7be3',
    skyMidHex: '#63c2ff',
    skyHorizonHex: '#e7f5ff',
    celestialHex: '#fff5c2',
    stars: false,
    fogColor: 0xcbeeff,
    hemiSky: 0xe0f2fe,
    hemiGround: 0xd9b382,
    sunColor: 0xfff5dc,
    waterColor: 0x0ea5e9,
    pedestalTopColor: '#e7d5b8',
    pedestalSideColor: 0x947e63,
    islandColor: 0x52a357,
    leafColor: 0x3b8c47,
    rockColor: 0x78716c,
  },
  tropical_pier: {
    skyColor: 0x38bdf8,
    skyTopHex: '#0284c7',
    skyMidHex: '#2dd4bf',
    skyHorizonHex: '#fef3c7',
    celestialHex: '#fde68a',
    stars: false,
    fogColor: 0x99f6e4,
    hemiSky: 0xccfbf1,
    hemiGround: 0xc2935e,
    sunColor: 0xffefc2,
    waterColor: 0x0284c7,
    pedestalTopColor: '#c9935b',
    pedestalSideColor: 0x6b4423,
    islandColor: 0xe2c785,
    leafColor: 0x16a34a,
    rockColor: 0x878073,
  },
  alpine_glacier: {
    skyColor: 0x93c5fd,
    skyTopHex: '#1e3a8a',
    skyMidHex: '#60a5fa',
    skyHorizonHex: '#eef6ff',
    celestialHex: '#f8fafc',
    stars: false,
    fogColor: 0xdbeafe,
    hemiSky: 0xf0f9ff,
    hemiGround: 0x64748b,
    sunColor: 0xffffff,
    waterColor: 0x1d4ed8,
    pedestalTopColor: '#cbd5e1',
    pedestalSideColor: 0x475569,
    islandColor: 0xe2e8f0,
    leafColor: 0x1e6058,
    rockColor: 0x94a3b8,
  },
  sunset_rooftop: {
    skyColor: 0xf97316,
    skyTopHex: '#4c1d95',
    skyMidHex: '#ea580c',
    skyHorizonHex: '#fde68a',
    celestialHex: '#fef08a',
    stars: false,
    fogColor: 0xfdba74,
    hemiSky: 0xfed7aa,
    hemiGround: 0x7c2d12,
    sunColor: 0xffedd5,
    waterColor: 0xc2410c,
    pedestalTopColor: '#d97757',
    pedestalSideColor: 0x7c2d12,
    islandColor: 0xb45309,
    leafColor: 0xd97706,
    rockColor: 0x57534e,
  },
  bamboo_garden: {
    skyColor: 0x6ee7b7,
    skyTopHex: '#065f46',
    skyMidHex: '#34d399',
    skyHorizonHex: '#ecfdf5',
    celestialHex: '#fef9c3',
    stars: false,
    fogColor: 0xa7f3d0,
    hemiSky: 0xd1fae5,
    hemiGround: 0x365314,
    sunColor: 0xfefce8,
    waterColor: 0x059669,
    pedestalTopColor: '#a3b18a',
    pedestalSideColor: 0x3a5a40,
    islandColor: 0x588157,
    leafColor: 0x15803d,
    rockColor: 0x526356,
  },
  volcanic_caldera: {
    skyColor: 0x7f1d1d,
    skyTopHex: '#1c1917',
    skyMidHex: '#7f1d1d',
    skyHorizonHex: '#ea580c',
    celestialHex: '#fb923c',
    stars: false,
    fogColor: 0x451a03,
    hemiSky: 0xfca5a5,
    hemiGround: 0x1c1917,
    sunColor: 0xfdba74,
    waterColor: 0xdc2626,
    pedestalTopColor: '#57534e',
    pedestalSideColor: 0x292524,
    islandColor: 0x1c1917,
    leafColor: 0x7c2d12,
    rockColor: 0x292524,
  },
  neon_skydock: {
    skyColor: 0x1e1b4b,
    skyTopHex: '#090724',
    skyMidHex: '#312e81',
    skyHorizonHex: '#0891b2',
    celestialHex: '#67e8f9',
    stars: true,
    fogColor: 0x1e1b4b,
    hemiSky: 0x67e8f9,
    hemiGround: 0x4c1d95,
    sunColor: 0xe0f2fe,
    waterColor: 0x0e7490,
    pedestalTopColor: '#334155',
    pedestalSideColor: 0x0f172a,
    islandColor: 0x1e293b,
    leafColor: 0x06b6d4,
    rockColor: 0x334155,
  },
  starlight_oasis: {
    skyColor: 0x0f172a,
    skyTopHex: '#020617',
    skyMidHex: '#1e293b',
    skyHorizonHex: '#4338ca',
    celestialHex: '#fde68a',
    stars: true,
    fogColor: 0x1e1b4b,
    hemiSky: 0xc7d2fe,
    hemiGround: 0x78350f,
    sunColor: 0xe0e7ff,
    waterColor: 0x1d4ed8,
    pedestalTopColor: '#d6a76c',
    pedestalSideColor: 0x78350f,
    islandColor: 0xc2935e,
    leafColor: 0x0f766e,
    rockColor: 0x78350f,
  },
};

function createCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeWoodTexture(maxAniso: number): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#c98a4b';
      ctx.fillRect(0, 0, s, s);
      // Plank grain stripes
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(116,66,26,0.16)' : 'rgba(255,222,173,0.12)';
        const y = (i / 42) * s;
        ctx.fillRect(0, y, s, 4 + (i % 3));
      }
      // Plank seams
      ctx.strokeStyle = 'rgba(72,38,14,0.55)';
      ctx.lineWidth = 4;
      for (let row = 1; row < 4; row++) {
        const y = (row * s) / 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      // Outer border trim & corner nails
      ctx.strokeStyle = '#7c4a1d';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, s - 14, s - 14);

      ctx.fillStyle = '#334155';
      const pad = 22;
      for (const [nx, ny] of [
        [pad, pad],
        [s - pad, pad],
        [pad, s - pad],
        [s - pad, s - pad],
      ]) {
        ctx.beginPath();
        ctx.arc(nx, ny, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    maxAniso
  );
}

function makeStoneTexture(maxAniso: number): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#8b95a5';
      ctx.fillRect(0, 0, s, s);
      // Speckled granite grain
      for (let i = 0; i < 480; i++) {
        const x = (i * 53) % s;
        const y = (i * 97) % s;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(30,41,59,0.22)' : 'rgba(241,245,249,0.2)';
        ctx.fillRect(x, y, 6, 4);
      }
      // Masonry mortar lines
      ctx.strokeStyle = 'rgba(30,41,59,0.55)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, s - 6, s - 6);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.5);
      ctx.lineTo(s, s * 0.5);
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.5, s * 0.5);
      ctx.moveTo(s * 0.25, s * 0.5);
      ctx.lineTo(s * 0.25, s);
      ctx.moveTo(s * 0.75, s * 0.5);
      ctx.lineTo(s * 0.75, s);
      ctx.stroke();
    },
    maxAniso
  );
}

function makeTntTexture(maxAniso: number): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, s, s);
      // Vertical barrel staves
      ctx.strokeStyle = 'rgba(127,29,29,0.5)';
      ctx.lineWidth = 4;
      for (let x = 0; x < s; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, s);
        ctx.stroke();
      }
      // Yellow hazard band
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, s * 0.34, s, s * 0.32);
      // Diagonal caution stripes along edges of band
      ctx.fillStyle = '#18181b';
      for (let x = -32; x < s + 32; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, s * 0.34);
        ctx.lineTo(x + 14, s * 0.34);
        ctx.lineTo(x + 6, s * 0.41);
        ctx.lineTo(x - 8, s * 0.41);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x, s * 0.59);
        ctx.lineTo(x + 14, s * 0.59);
        ctx.lineTo(x + 6, s * 0.66);
        ctx.lineTo(x - 8, s * 0.66);
        ctx.closePath();
        ctx.fill();
      }
      // Bold TNT text
      ctx.fillStyle = '#18181b';
      ctx.font = '900 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', s * 0.25, s * 0.51);
      ctx.fillText('TNT', s * 0.75, s * 0.51);
    },
    maxAniso
  );
}

function makeFruitCrateTexture(maxAniso: number): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    (ctx, s) => {
      // Bright orange/lime fruit backdrop peeking between wooden slats
      ctx.fillStyle = '#f97316';
      ctx.fillRect(0, 0, s, s);
      const colors = ['#fb923c', '#84cc16', '#facc15', '#ef4444'];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = colors[(row * 3 + col) % colors.length];
          ctx.beginPath();
          ctx.arc(32 + col * 64, 32 + row * 64, 28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Wooden crate slats on top
      ctx.fillStyle = '#d49a5a';
      ctx.fillRect(0, 0, s, 26);
      ctx.fillRect(0, s - 26, s, 26);
      ctx.fillRect(0, 0, 26, s);
      ctx.fillRect(s - 26, 0, 26, s);
      ctx.fillRect(0, s * 0.46, s, 22);
      ctx.strokeStyle = '#7c4a1d';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    },
    maxAniso
  );
}

export function makePlatformTopTexture(
  baseHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  return createCanvasTexture(
    512,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      // Tile grid with warm subtle bevels
      const step = 64;
      ctx.strokeStyle = 'rgba(30,41,59,0.16)';
      ctx.lineWidth = 3;
      for (let x = 0; x <= s; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, s);
        ctx.stroke();
      }
      for (let y = 0; y <= s; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      // Soft checkerboard tint
      for (let r = 0; r < s / step; r++) {
        for (let c = 0; c < s / step; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(c * step, r * step, step, step);
          }
        }
      }
    },
    maxAniso
  );
}

export function createMaterialLibrary(
  isSoftwareGl: boolean,
  maxAniso: number
): SplashMaterialLibrary {
  const woodTex = makeWoodTexture(maxAniso);
  const stoneTex = makeStoneTexture(maxAniso);
  const tntTex = makeTntTexture(maxAniso);
  const fruitTex = makeFruitCrateTexture(maxAniso);

  const balsaTex = createCanvasTexture(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#f2d39c';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(161, 98, 7, 0.25)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(0, (i * s) / 8);
        ctx.lineTo(s, (i * s) / 8);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    },
    maxAniso
  );
  const brickTex = createCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#b45339';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#d6cfc4';
      const rows = 4;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        ctx.fillRect(0, r * rh, s, 6);
        const offset = (r % 2) * (s / 4);
        for (let c = 0; c < 2; c++) {
          ctx.fillRect((c * s) / 2 + offset, r * rh, 6, rh);
        }
      }
      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = r % 2 === 0 ? 'rgba(255,220,190,0.08)' : 'rgba(60,15,5,0.12)';
        ctx.fillRect(0, r * rh + 6, s, rh - 8);
      }
    },
    maxAniso
  );
  const steelTex = createCanvasTexture(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#3b4758';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, (i * s) / 24, s, 3);
      }
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, s - 6, s - 6);
      ctx.fillStyle = '#94a3b8';
      for (const [rx, ry] of [[14, 14], [s - 14, 14], [14, s - 14], [s - 14, s - 14]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    maxAniso
  );

  const balsa = new THREE.MeshStandardMaterial({
    map: balsaTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const wood = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const woodTrim = new THREE.MeshStandardMaterial({
    color: 0x854d27,
    roughness: 0.78,
    metalness: 0.05,
  });
  const brick = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.86,
    metalness: 0.04,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    emissive: 0x9d174d,
    emissiveIntensity: 0.25,
    roughness: 0.34,
    metalness: 0.12,
  });
  const stone = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.06,
  });
  const steel = new THREE.MeshStandardMaterial({
    map: steelTex,
    roughness: 0.32,
    metalness: 0.88,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.02,
    transmission: isSoftwareGl ? 0 : 0.78,
    transparent: true,
    opacity: isSoftwareGl ? 0.5 : 0.92,
    ior: 1.5,
    thickness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const ice = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.16,
    metalness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.45,
    transparent: true,
    opacity: isSoftwareGl ? 0.72 : 0.94,
    clearcoat: 0.85,
    ior: 1.31,
  });
  const fruitCrate = new THREE.MeshStandardMaterial({
    map: fruitTex,
    roughness: 0.62,
    metalness: 0.05,
  });
  const tntBody = new THREE.MeshStandardMaterial({
    map: tntTex,
    roughness: 0.45,
    metalness: 0.15,
  });
  const tntIron = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const duckYellow = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.75,
    clearcoatRoughness: 0.15,
  });
  const duckBeak = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.38,
    metalness: 0.04,
  });
  const duckEye = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.2,
  });
  const jarLiquid = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.08,
  });
  const jarCork = new THREE.MeshStandardMaterial({
    color: 0xb47b44,
    roughness: 0.9,
    metalness: 0.0,
  });
  const cannonIron = new THREE.MeshStandardMaterial({
    color: 0x263244,
    roughness: 0.32,
    metalness: 0.86,
  });
  const cannonBrass = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.92,
  });
  const cannonOak = new THREE.MeshStandardMaterial({
    color: 0x7c4a1d,
    roughness: 0.75,
    metalness: 0.06,
  });
  const cricketTex = createCanvasTexture(
    256,
    (ctx, s) => {
      // Polished deep crimson leather cricket ball with crisp double-stitched white seam
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#7f1d1d');
      grad.addColorStop(0.32, '#b91c1c');
      grad.addColorStop(0.5, '#991b1b');
      grad.addColorStop(0.68, '#b91c1c');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
      // Subtle leather grain speckle
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let i = 0; i < 160; i++) {
        ctx.fillRect((i * 73) % s, (i * 41) % s, 2, 2);
      }
      // Raised central seam band
      const mid = s * 0.5;
      ctx.fillStyle = '#5c1111';
      ctx.fillRect(0, mid - 16, s, 32);
      // Crisp double-row white stitching on both sides of equator
      ctx.fillStyle = '#f8fafc';
      for (let x = 2; x < s; x += 14) {
        ctx.fillRect(x, mid - 11, 8, 4);
        ctx.fillRect(x + 4, mid + 7, 8, 4);
        ctx.fillRect(x + 2, mid - 2, 6, 4);
      }
    },
    maxAniso
  );

  const ironBall = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.25,
    metalness: 0.92,
  });
  const cricketBall = new THREE.MeshStandardMaterial({
    map: cricketTex,
    roughness: 0.3,
    metalness: 0.08,
  });
  const bombBall = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    roughness: 0.28,
    metalness: 0.78,
  });
  const bombGlow = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xff5722,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });

  const allMaterials = [
    balsa,
    wood,
    woodTrim,
    brick,
    rubber,
    stone,
    steel,
    glass,
    ice,
    fruitCrate,
    tntBody,
    tntIron,
    duckYellow,
    duckBeak,
    duckEye,
    jarLiquid,
    jarCork,
    cannonIron,
    cannonBrass,
    cannonOak,
    cricketBall,
    ironBall,
    bombBall,
    bombGlow,
  ];
  const allTextures = [woodTex, stoneTex, tntTex, fruitTex, balsaTex, brickTex, steelTex, cricketTex];

  return {
    balsa,
    wood,
    woodTrim,
    brick,
    rubber,
    stone,
    steel,
    glass,
    ice,
    fruitCrate,
    tntBody,
    tntIron,
    duckYellow,
    duckBeak,
    duckEye,
    jarLiquid,
    jarCork,
    cannonIron,
    cannonBrass,
    cannonOak,
    cricketBall,
    ironBall,
    bombBall,
    bombGlow,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Composite 9-part 3D Cannon Launcher (wheeled oak carriage + brass-ringed lathed cast-iron barrel).
 */
export function createCannonRig(mats: SplashMaterialLibrary): CannonRig {
  const root = new THREE.Group();

  // Swiveling carriage base
  const yawGroup = new THREE.Group();
  root.add(yawGroup);

  // Heavy circular turntable plinth
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.32, 0.26, 24),
    mats.cannonIron
  );
  basePlate.position.y = 0.13;
  basePlate.receiveShadow = true;
  basePlate.castShadow = true;
  root.add(basePlate);

  // Left & right oak carriage cheeks
  const cheekGeo = new THREE.BoxGeometry(0.2, 0.72, 1.45);
  const leftCheek = new THREE.Mesh(cheekGeo, mats.cannonOak);
  leftCheek.position.set(-0.56, 0.62, 0.05);
  leftCheek.castShadow = true;
  yawGroup.add(leftCheek);

  const rightCheek = new THREE.Mesh(cheekGeo, mats.cannonOak);
  rightCheek.position.set(0.56, 0.62, 0.05);
  rightCheek.castShadow = true;
  yawGroup.add(rightCheek);

  // Cross-brace & axle
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 1.56, 12),
    mats.cannonIron
  );
  axle.rotation.z = Math.PI * 0.5;
  axle.position.set(0, 0.42, 0.12);
  yawGroup.add(axle);

  // 2 wheels with brass hubcaps
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18);
  const hubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.18, 12);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(wheelGeo, mats.cannonOak);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(side * 0.74, 0.42, 0.12);
    wheel.castShadow = true;
    yawGroup.add(wheel);

    const hub = new THREE.Mesh(hubGeo, mats.cannonBrass);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(side * 0.75, 0.42, 0.12);
    yawGroup.add(hub);
  }

  // Pitch trunnion assembly
  const pitchGroup = new THREE.Group();
  pitchGroup.position.set(0, 0.88, 0.05);
  yawGroup.add(pitchGroup);

  const barrelGroup = new THREE.Group();
  pitchGroup.add(barrelGroup);

  // Lathed tapered cast-iron cannon barrel pointing along -Z
  const lathePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.78),
    new THREE.Vector2(0.24, -0.74), // breech cascabel
    new THREE.Vector2(0.44, -0.58), // breech base
    new THREE.Vector2(0.42, -0.15),
    new THREE.Vector2(0.35, 0.65),
    new THREE.Vector2(0.31, 1.25),
    new THREE.Vector2(0.39, 1.42), // flared muzzle ring
    new THREE.Vector2(0.35, 1.5),
    new THREE.Vector2(0.25, 1.48), // inner bore lip
  ];
  const barrelGeo = new THREE.LatheGeometry(lathePoints, 24);
  barrelGeo.rotateX(-Math.PI * 0.5); // orient tip toward -Z
  const barrelMesh = new THREE.Mesh(barrelGeo, mats.cannonIron);
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  barrelGroup.add(barrelMesh);

  // Brass reinforcing bands along the barrel
  for (const [zPos, r] of [
    [0.35, 0.44],
    [-0.45, 0.37],
    [-1.25, 0.34],
  ] as const) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.045, 10, 24),
      mats.cannonBrass
    );
    band.position.z = zPos;
    barrelGroup.add(band);
  }

  // Glowing power indicator ring near muzzle
  const chargeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.04, 10, 24),
    mats.bombGlow
  );
  chargeRing.position.z = -1.38;
  barrelGroup.add(chargeRing);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, -1.62);
  barrelGroup.add(muzzlePoint);

  return {
    root,
    yawGroup,
    pitchGroup,
    barrelGroup,
    muzzlePoint,
    chargeRing,
  };
}

/**
 * Composite 8-part 3D Rubber Duck Hero Target (centered at local origin for Cannon.js sync).
 */
function createRubberDuckMesh(
  w: number,
  h: number,
  d: number,
  mats: SplashMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();
  const s = Math.min(w, h, d);

  // Plump oval body
  const body = new THREE.Mesh(new THREE.SphereGeometry(s * 0.44, 18, 14), mats.duckYellow);
  body.scale.set(0.95, 0.72, 1.15);
  body.position.set(0, -s * 0.14, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Upturned tail tuft
  const tail = new THREE.Mesh(new THREE.ConeGeometry(s * 0.18, s * 0.28, 10), mats.duckYellow);
  tail.position.set(0, s * 0.04, -s * 0.44);
  tail.rotation.x = -0.75;
  tail.castShadow = true;
  group.add(tail);

  // Tucked side wings
  const wingGeo = new THREE.SphereGeometry(s * 0.24, 12, 10);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, mats.duckYellow);
    wing.scale.set(0.45, 0.65, 1.15);
    wing.position.set(side * s * 0.36, -s * 0.1, -s * 0.02);
    wing.rotation.z = side * 0.25;
    wing.castShadow = true;
    group.add(wing);
  }

  // Cheerful round head
  const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.29, 16, 14), mats.duckYellow);
  head.position.set(0, s * 0.24, s * 0.2);
  head.castShadow = true;
  group.add(head);

  // Rounded orange duck bill facing +Z (toward cannon!)
  const bill = new THREE.Mesh(new THREE.SphereGeometry(s * 0.16, 12, 10), mats.duckBeak);
  bill.scale.set(1.15, 0.48, 1.25);
  bill.position.set(0, s * 0.2, s * 0.48);
  bill.castShadow = true;
  group.add(bill);

  // Glossy dark eyes
  const eyeGeo = new THREE.SphereGeometry(s * 0.052, 10, 10);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mats.duckEye);
    eye.position.set(side * s * 0.14, s * 0.31, s * 0.41);
    group.add(eye);
  }

  return group;
}

/**
 * Composite 5-part Crystal Splash Jar Target.
 */
function createSplashJarMesh(
  w: number,
  h: number,
  d: number,
  mats: SplashMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();
  const r = Math.min(w, d) * 0.44;

  // Glowing juice splash core inside jar
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.78, r * 0.74, h * 0.56, 16),
    mats.jarLiquid
  );
  core.position.y = -h * 0.12;
  group.add(core);

  // Outer curved glass vessel
  const jarPts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -h * 0.5),
    new THREE.Vector2(r * 0.9, -h * 0.48),
    new THREE.Vector2(r * 1.02, -h * 0.15),
    new THREE.Vector2(r * 0.95, h * 0.22),
    new THREE.Vector2(r * 0.62, h * 0.34),
    new THREE.Vector2(r * 0.68, h * 0.44),
  ];
  const vessel = new THREE.Mesh(new THREE.LatheGeometry(jarPts, 20), mats.glass);
  vessel.castShadow = true;
  vessel.renderOrder = 2;
  group.add(vessel);

  // Cork stopper
  const cork = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.52, r * 0.44, h * 0.18, 14),
    mats.jarCork
  );
  cork.position.y = h * 0.44;
  cork.castShadow = true;
  group.add(cork);

  // Brass collar band so target pops visually
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(r * 0.64, 0.035, 8, 20),
    mats.cannonBrass
  );
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = h * 0.34;
  group.add(collar);

  return group;
}

/**
 * Composite 5-part TNT Barrel.
 */
function createTntBarrelMesh(
  w: number,
  h: number,
  d: number,
  mats: SplashMaterialLibrary
): THREE.Group {
  const group = new THREE.Group();
  const r = Math.min(w, d) * 0.48;

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.95, r * 0.95, h * 0.96, 18),
    mats.tntBody
  );
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Top & bottom iron hoops
  for (const yPos of [-h * 0.36, h * 0.36]) {
    const hoop = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.96, 0.04, 8, 20),
      mats.tntIron
    );
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.y = yPos;
    group.add(hoop);
  }

  // Fuse & glowing ember tip
  const fuse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8),
    mats.jarCork
  );
  fuse.position.y = h * 0.52;
  group.add(fuse);

  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), mats.bombGlow);
  ember.position.y = h * 0.64;
  group.add(ember);

  return group;
}

/**
 * Adds subtle visible fracture lines onto a multi-HP block mesh after partial damage.
 */
export function markBlockCracked(mesh: THREE.Object3D): void {
  if (mesh.userData.cracked) return;
  mesh.userData.cracked = true;
  mesh.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      if (!child.userData.origColor) {
        child.userData.origColor = child.material.color.getHex();
      }
      child.material = child.material.clone();
      child.material.color.multiplyScalar(0.76);
      child.material.emissive.setHex(0x1f0a05);
      child.material.emissiveIntensity = 0.25;
      child.userData.clonedMat = true;
    }
  });
}

function buildShapeGeometry(shape: BlockShape, w: number, h: number, d: number): THREE.BufferGeometry {
  if (shape === 'cylinder') {
    const r = Math.min(w, d) * 0.5;
    return new THREE.CylinderGeometry(r, r, h, 18);
  }
  if (shape === 'sphere') {
    const r = Math.min(w, h, d) * 0.5;
    return new THREE.SphereGeometry(r, 18, 14);
  }
  if (shape === 'wedge') {
    const tri = new THREE.Shape();
    tri.moveTo(-w * 0.5, -h * 0.5);
    tri.lineTo(w * 0.5, -h * 0.5);
    tri.lineTo(0, h * 0.5);
    tri.closePath();
    const geo = new THREE.ExtrudeGeometry(tri, {
      depth: d,
      bevelEnabled: false,
    });
    geo.translate(0, 0, -d * 0.5);
    return geo;
  }
  return new THREE.BoxGeometry(w, h, d);
}

/**
 * Factory creating a 3D physics block visual mesh matching exact (w, h, d) bounds & shape.
 */
export function createBlockMesh(
  kind: BlockKind,
  w: number,
  h: number,
  d: number,
  mats: SplashMaterialLibrary,
  shape: BlockShape = 'box'
): THREE.Object3D {
  switch (kind) {
    case 'duck':
      return createRubberDuckMesh(w, h, d, mats);
    case 'jar_target':
      return createSplashJarMesh(w, h, d, mats);
    case 'tnt':
      return createTntBarrelMesh(w, h, d, mats);
    case 'fruit': {
      const group = new THREE.Group();
      const box = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.fruitCrate);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);
      if (shape === 'box') {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04),
          mats.woodTrim
        );
        rail.position.y = h * 0.45;
        group.add(rail);
      }
      return group;
    }
    case 'balsa': {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.balsa);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case 'brick': {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.brick);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case 'rubber': {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.rubber);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      if (shape === 'box') {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.04, h * 0.24, d + 0.04),
          mats.cannonBrass
        );
        group.add(stripe);
      }
      return group;
    }
    case 'steel': {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.steel);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case 'glass': {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.glass);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.renderOrder = 2;
      return mesh;
    }
    case 'ice': {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.ice);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case 'stone': {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.stone);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
    case 'wood':
    default: {
      const mesh = new THREE.Mesh(buildShapeGeometry(shape, w, h, d), mats.wood);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }
  }
}

export interface TablePhysicsSpec {
  shape: 'box' | 'cylinder';
  halfX: number;
  halfZ: number;
  radius: number;
  topThickness: number;
  centerZ: number;
  subBoxes?: Array<{ offsetX: number; offsetZ: number; halfX: number; halfZ: number }>;
}

export interface BuiltPuzzleTable {
  group: THREE.Group;
  physics: TablePhysicsSpec;
  dispose: () => void;
}

/**
 * Builds one of 10 compact, progressively unlocked composite 3D Puzzle Tables.
 * Tabletop upper surface is always flush at Y = 0.0, centered at (0, 0, -7.6).
 */
export function createPuzzleTable(
  style: TableStyle,
  isSoftwareGl: boolean,
  maxAniso: number
): BuiltPuzzleTable {
  const group = new THREE.Group();
  const centerZ = -7.6;
  group.position.set(0, 0, centerZ);
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  if (style === 'hex_pavilion') {
    const radius = 3.65;
    const topThick = 0.38;
    const hexTex = track(makePlatformTopTexture('#dfd6c5', maxAniso));
    const topMat = track(new THREE.MeshStandardMaterial({ map: hexTex, roughness: 0.45, metalness: 0.08 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.3 }));
    const topMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius * 0.96, topThick, 6)), topMat);
    topMesh.position.y = -topThick * 0.5;
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    group.add(topMesh);
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(radius + 0.08, radius + 0.04, 0.14, 6)), trimMat);
    band.position.y = -topThick + 0.02;
    group.add(band);
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.45, 2.02, 6)), trimMat);
    pillar.position.y = -1.4;
    pillar.castShadow = true;
    group.add(pillar);
    return {
      group,
      physics: { shape: 'cylinder', halfX: radius * 0.88, halfZ: radius * 0.88, radius: radius * 0.94, topThickness: topThick, centerZ },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'twin_pier') {
    const pierW = 2.9;
    const gap = 1.4;
    const d = 4.3;
    const topThick = 0.4;
    const oakTex = track(makePlatformTopTexture('#c48950', maxAniso));
    const topMat = track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.68, metalness: 0.04 }));
    const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3618, roughness: 0.84 }));
    const offsetX = pierW * 0.5 + gap * 0.5;
    for (const sx of [-1, 1]) {
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(pierW, topThick, d)), topMat);
      deck.position.set(sx * offsetX, -topThick * 0.5, 0);
      deck.receiveShadow = true;
      deck.castShadow = true;
      group.add(deck);
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 2.02, 0.45)), darkMat);
        leg.position.set(sx * offsetX, -1.39, sz * (d * 0.5 - 0.5));
        group.add(leg);
      }
    }
    return {
      group,
      physics: {
        shape: 'box',
        halfX: pierW + gap * 0.5,
        halfZ: d * 0.5,
        radius: pierW + gap * 0.5,
        topThickness: topThick,
        centerZ,
        subBoxes: [
          { offsetX: -offsetX, offsetZ: 0, halfX: pierW * 0.5, halfZ: d * 0.5 },
          { offsetX: offsetX, offsetZ: 0, halfX: pierW * 0.5, halfZ: d * 0.5 },
        ],
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'turntable_lazy') {
    const radius = 3.55;
    const topThick = 0.36;
    const topTex = track(makePlatformTopTexture('#e2e8f0', maxAniso));
    const topMat = track(new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.34, metalness: 0.15 }));
    const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.24, metalness: 0.9 }));
    const disk = new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius, topThick, 32)), topMat);
    disk.position.y = -topThick * 0.5;
    disk.receiveShadow = true;
    disk.castShadow = true;
    group.add(disk);
    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(radius, 0.09, 10, 36)), brassMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = -topThick * 0.5;
    group.add(rim);
    // Rotation marker spoke so player reads spinning motion immediately
    const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 1.9, 0.06, 0.2)), brassMat);
    spoke.position.y = 0.01;
    group.add(spoke);
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.3, 2.02, 16)), brassMat);
    base.position.y = -1.39;
    group.add(base);
    return {
      group,
      physics: { shape: 'cylinder', halfX: radius, halfZ: radius, radius, topThickness: topThick, centerZ },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'seesaw_plank') {
    const w = 7.4;
    const d = 4.0;
    const topThick = 0.36;
    const plankTex = track(makePlatformTopTexture('#d69a5c', maxAniso));
    const topMat = track(new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.62, metalness: 0.06 }));
    const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 }));
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(w, topThick, d)), topMat);
    deck.position.y = -topThick * 0.5;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);
    const fulcrum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, d + 0.35, 16)), ironMat);
    fulcrum.rotation.x = Math.PI * 0.5;
    fulcrum.position.y = -topThick - 0.38;
    group.add(fulcrum);
    return {
      group,
      physics: { shape: 'box', halfX: w * 0.5, halfZ: d * 0.5, radius: w * 0.5, topThickness: topThick, centerZ },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'slider_barge') {
    const w = 6.6;
    const d = 4.2;
    const topThick = 0.38;
    const steelTex = track(makePlatformTopTexture('#64748b', maxAniso));
    const topMat = track(new THREE.MeshStandardMaterial({ map: steelTex, roughness: 0.44, metalness: 0.35 }));
    const accentMat = track(new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0e7490, emissiveIntensity: 0.45, roughness: 0.25 }));
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(w, topThick, d)), topMat);
    deck.position.y = -topThick * 0.5;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.14)), accentMat);
    rail.position.y = -topThick + 0.04;
    group.add(rail);
    const skate = new THREE.Mesh(track(new THREE.BoxGeometry(w - 1.4, 0.36, d - 1.2)), accentMat);
    skate.position.y = -topThick - 0.22;
    group.add(skate);
    return {
      group,
      physics: { shape: 'box', halfX: w * 0.5, halfZ: d * 0.5, radius: w * 0.5, topThickness: topThick, centerZ },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'elevator_lift') {
    const w = 6.4;
    const d = 4.2;
    const topThick = 0.38;
    const deckTex = track(makePlatformTopTexture('#cbd5e1', maxAniso));
    const topMat = track(new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.38, metalness: 0.24 }));
    const hazardMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.34, metalness: 0.42 }));
    const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.85 }));
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(w, topThick, d)), topMat);
    deck.position.y = -topThick * 0.5;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.16, 0.16, d + 0.16)), hazardMat);
    trim.position.y = -topThick + 0.05;
    group.add(trim);
    // Central telescoping hydraulic piston + side stabilizer columns
    const piston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.72, 3.6, 16)), steelMat);
    piston.position.y = -topThick - 1.8;
    piston.castShadow = true;
    group.add(piston);
    for (const sx of [-1, 1]) {
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 3.4, 12)), hazardMat);
      collar.position.set(sx * 2.2, -topThick - 1.7, 0);
      group.add(collar);
    }
    return {
      group,
      physics: { shape: 'box', halfX: w * 0.5, halfZ: d * 0.5, radius: w * 0.5, topThickness: topThick, centerZ },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'bistro_round') {
    const radius = 3.45;
    const topThick = 0.36;

    const marbleTex = track(makePlatformTopTexture('#f3ede0', maxAniso));
    const topMat = track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        roughness: 0.28,
        metalness: 0.08,
      })
    );
    const brassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd99b26,
        roughness: 0.24,
        metalness: 0.88,
      })
    );
    const ironMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.82,
      })
    );

    const topMesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius, radius * 0.98, topThick, 36)),
      topMat
    );
    topMesh.position.y = -topThick * 0.5;
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    group.add(topMesh);

    // Brass table rim molding
    const rim = new THREE.Mesh(
      track(new THREE.TorusGeometry(radius, 0.085, 10, 42)),
      brassMat
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = -topThick * 0.5;
    group.add(rim);

    // Turned cast-iron central column
    const column = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.55, 0.78, 2.05, 20)),
      ironMat
    );
    column.position.y = -1.35;
    column.castShadow = true;
    group.add(column);

    const collar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.68, 0.12, 10, 20)),
      brassMat
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = -0.85;
    group.add(collar);

    // 4 heavy splayed iron legs down to deck (Y = -2.4)
    const legGeo = track(new THREE.BoxGeometry(0.38, 0.32, 3.2));
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(legGeo, ironMat);
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      leg.rotation.y = ang;
      leg.position.set(Math.sin(ang) * 1.15, -2.24, Math.cos(ang) * 1.15);
      leg.castShadow = true;
      group.add(leg);
    }

    return {
      group,
      physics: {
        shape: 'cylinder',
        halfX: radius,
        halfZ: radius,
        radius,
        topThickness: topThick,
        centerZ,
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'harbor_bench') {
    // 3. Compact Nautical Harbor Timber Workbench with brass corner brackets & lower plank shelf
    const w = 7.0;
    const d = 4.2;
    const topThick = 0.42;

    const topTex = track(makePlatformTopTexture('#b97b42', maxAniso));
    topTex.repeat.set(3, 2);
    const woodMat = track(
      new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.74,
        metalness: 0.05,
      })
    );
    const darkTimberMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x5c3618,
        roughness: 0.82,
        metalness: 0.05,
      })
    );
    const brassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.28,
        metalness: 0.88,
      })
    );

    const topMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, topThick, d)),
      woodMat
    );
    topMesh.position.y = -topThick * 0.5;
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    group.add(topMesh);

    // Lower deck shelf
    const shelf = new THREE.Mesh(
      track(new THREE.BoxGeometry(w - 1.1, 0.24, d - 1.0)),
      darkTimberMat
    );
    shelf.position.y = -1.65;
    shelf.receiveShadow = true;
    group.add(shelf);

    // 4 heavy timber pilings + brass corner caps
    const legGeo = track(new THREE.BoxGeometry(0.62, 2.02, 0.62));
    const capGeo = track(new THREE.BoxGeometry(0.76, 0.48, 0.76));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, darkTimberMat);
        leg.position.set(sx * (w * 0.5 - 0.6), -1.39, sz * (d * 0.5 - 0.6));
        leg.castShadow = true;
        group.add(leg);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(sx * (w * 0.5 - 0.35), -topThick * 0.5, sz * (d * 0.5 - 0.35));
        group.add(cap);
      }
    }

    return {
      group,
      physics: {
        shape: 'box',
        halfX: w * 0.5,
        halfZ: d * 0.5,
        radius: w * 0.5,
        topThickness: topThick,
        centerZ,
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'crystal_banquet') {
    // 4. Compact Frosted Crystal Banqueting Table on sculpted glacier trestle legs
    const w = 7.2;
    const d = 4.4;
    const topThick = 0.4;

    const crystalMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        roughness: 0.14,
        metalness: 0.08,
        transmission: isSoftwareGl ? 0 : 0.42,
        transparent: true,
        opacity: isSoftwareGl ? 0.82 : 0.94,
        clearcoat: 0.95,
      })
    );
    const slateMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.65,
        metalness: 0.25,
      })
    );
    const glowTrimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      })
    );

    const topMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, topThick, d)),
      crystalMat
    );
    topMesh.position.y = -topThick * 0.5;
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    group.add(topMesh);

    // Glowing glacial apron frame beneath crystal top
    const frame = new THREE.Mesh(
      track(new THREE.BoxGeometry(w - 0.3, 0.18, d - 0.3)),
      glowTrimMat
    );
    frame.position.y = -topThick - 0.09;
    group.add(frame);

    // Two wide sculpted stone trestle pedestals
    const trestleGeo = track(new THREE.BoxGeometry(1.1, 1.85, d - 1.1));
    for (const sx of [-1, 1]) {
      const trestle = new THREE.Mesh(trestleGeo, slateMat);
      trestle.position.set(sx * 3.1, -1.48, 0);
      trestle.castShadow = true;
      group.add(trestle);
    }
    const crossBeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(6.2, 0.36, 0.55)),
      slateMat
    );
    crossBeam.position.set(0, -1.65, 0);
    group.add(crossBeam);

    return {
      group,
      physics: {
        shape: 'box',
        halfX: w * 0.5,
        halfZ: d * 0.5,
        radius: w * 0.5,
        topThickness: topThick,
        centerZ,
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (style === 'royal_pedestal') {
    // 5. Compact Royal Marble Coliseum Pedestal Table with fluted pillars & gilded molding
    const w = 7.4;
    const d = 4.6;
    const topThick = 0.44;

    const marbleTex = track(makePlatformTopTexture('#f5efe6', maxAniso));
    marbleTex.repeat.set(3, 2);
    const marbleMat = track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        roughness: 0.32,
        metalness: 0.06,
      })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.2,
        metalness: 0.92,
      })
    );
    const crimsonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        roughness: 0.72,
        metalness: 0.05,
      })
    );

    const topMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, topThick, d)),
      marbleMat
    );
    topMesh.position.y = -topThick * 0.5;
    topMesh.receiveShadow = true;
    topMesh.castShadow = true;
    group.add(topMesh);

    // Gilded upper & lower frieze molding
    const goldBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16)),
      goldMat
    );
    goldBand.position.y = -topThick + 0.02;
    group.add(goldBand);

    // Royal crimson runner apron
    const apron = new THREE.Mesh(
      track(new THREE.BoxGeometry(w - 0.5, 0.26, d - 0.5)),
      crimsonMat
    );
    apron.position.y = -topThick - 0.13;
    group.add(apron);

    // 4 fluted marble columns
    const colGeo = track(new THREE.CylinderGeometry(0.46, 0.54, 1.85, 16));
    const baseGeo = track(new THREE.BoxGeometry(1.15, 0.24, 1.15));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (w * 0.5 - 1.15);
        const cz = sz * (d * 0.5 - 1.05);
        const col = new THREE.Mesh(colGeo, marbleMat);
        col.position.set(cx, -1.42, cz);
        col.castShadow = true;
        group.add(col);

        const base = new THREE.Mesh(baseGeo, goldMat);
        base.position.set(cx, -2.28, cz);
        group.add(base);
      }
    }

    return {
      group,
      physics: {
        shape: 'box',
        halfX: w * 0.5,
        halfZ: d * 0.5,
        radius: w * 0.5,
        topThickness: topThick,
        centerZ,
      },
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // Default 1: Compact Classic Oak Craft Table (4 timber legs, apron frame, cross stretchers)
  const w = 6.8;
  const d = 4.4;
  const topThick = 0.38;

  const oakTex = track(makePlatformTopTexture('#d9a870', maxAniso));
  oakTex.repeat.set(3, 2);
  const topMat = track(
    new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.64,
      metalness: 0.04,
    })
  );
  const legMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c4a1d,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const topMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(w, topThick, d)),
    topMat
  );
  topMesh.position.y = -topThick * 0.5;
  topMesh.receiveShadow = true;
  topMesh.castShadow = true;
  group.add(topMesh);

  // Recessed apron rail under tabletop
  const apron = new THREE.Mesh(
    track(new THREE.BoxGeometry(w - 0.65, 0.34, d - 0.65)),
    legMat
  );
  apron.position.y = -topThick - 0.17;
  group.add(apron);

  // 4 sturdy oak legs down to Y = -2.4
  const legGeo = track(new THREE.BoxGeometry(0.46, 2.02, 0.46));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(sx * (w * 0.5 - 0.68), -1.39, sz * (d * 0.5 - 0.68));
      leg.castShadow = true;
      group.add(leg);
    }
  }

  // Lower horizontal stretcher bar connecting leg pairs
  const stretcher = new THREE.Mesh(
    track(new THREE.BoxGeometry(w - 1.5, 0.24, 0.28)),
    legMat
  );
  stretcher.position.set(0, -1.85, 0);
  group.add(stretcher);

  return {
    group,
    physics: {
      shape: 'box',
      halfX: w * 0.5,
      halfZ: d * 0.5,
      radius: w * 0.5,
      topThickness: topThick,
      centerZ,
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * Builds the outdoor sunlit arena floor (at Y = -2.4 so the 3D puzzle table stands boldly above it),
 * surrounding water, cannon pier, and natural distant perimeter islands/trees/rocks.
 */
export function createArenaEnvironment(
  theme: SplashTheme,
  maxAniso: number
): { group: THREE.Group; waterMesh: THREE.Mesh; dispose: () => void } {
  const palette = THEME_PALETTES[theme];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 0. Rich Procedural Sky Dome (vivid gradient + celestial sun/moon + twinkling stars)
  const skyTex = createCanvasTexture(
    512,
    (ctx, s) => {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, palette.skyTopHex);
      grad.addColorStop(0.45, palette.skyMidHex);
      grad.addColorStop(0.68, palette.skyHorizonHex);
      grad.addColorStop(1, palette.skyHorizonHex);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
      if (palette.stars) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 140; i++) {
          const sx = (i * 197 + 23) % s;
          const sy = (i * 89 + 11) % Math.floor(s * 0.48);
          ctx.globalAlpha = 0.35 + (i % 5) * 0.14;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3 === 0 ? 1.8 : 1.0), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        // Soft painterly horizon clouds
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        for (let i = 0; i < 9; i++) {
          const cx = ((i * 73) % s);
          const cy = s * (0.42 + (i % 3) * 0.05);
          ctx.beginPath();
          ctx.ellipse(cx, cy, 46 + (i % 3) * 18, 12 + (i % 2) * 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Subtle sun/moon disc glow
      const gx = s * 0.52;
      const gy = s * 0.42;
      const glow = ctx.createRadialGradient(gx, gy, 8, gx, gy, 72);
      glow.addColorStop(0, palette.celestialHex);
      glow.addColorStop(0.35, palette.celestialHex + '88');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, 72, 0, Math.PI * 2);
      ctx.fill();
    },
    1
  );
  const skyGeo = new THREE.SphereGeometry(125, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);
  disposables.push(skyTex, skyGeo, skyMat);

  // 1. Extended sunlit water ocean plane out to horizon fog
  const waterGeo = new THREE.PlaneGeometry(240, 240);
  const waterMat = new THREE.MeshStandardMaterial({
    color: palette.waterColor,
    roughness: 0.16,
    metalness: 0.25,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.y = -3.4;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 2. Courtyard Floor Deck beneath the 3D Puzzle Table (top surface at Y = -2.4)
  const topTex = makePlatformTopTexture(palette.pedestalTopColor, maxAniso);
  topTex.repeat.set(4, 3);
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: palette.pedestalSideColor,
    roughness: 0.84,
    metalness: 0.06,
  });

  const deckGeo = new THREE.BoxGeometry(15.6, 1.4, 12.6);
  const deck = new THREE.Mesh(deckGeo, [
    sideMat,
    sideMat,
    topMat,
    sideMat,
    sideMat,
    sideMat,
  ]);
  deck.position.set(0, -3.1, -7.6);
  deck.receiveShadow = true;
  group.add(deck);

  const rimMat = new THREE.MeshStandardMaterial({
    color: palette.pedestalSideColor,
    roughness: 0.74,
    metalness: 0.08,
  });
  const rimGeo = new THREE.BoxGeometry(16.0, 0.22, 13.0);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(0, -2.5, -7.6);
  rim.receiveShadow = true;
  group.add(rim);

  // 3. Cannon firing pier (centered at z = 7.2, top at y = 0)
  const pierGeo = new THREE.CylinderGeometry(2.4, 2.9, 3.6, 24);
  const pier = new THREE.Mesh(pierGeo, [sideMat, topMat, sideMat]);
  pier.position.set(0, -1.8, 7.2);
  pier.receiveShadow = true;
  group.add(pier);

  // 4. Natural outdoor perimeter: distant islands, boulders, & composite stylized trees
  const islandMat = new THREE.MeshStandardMaterial({
    color: palette.islandColor,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x78492a,
    roughness: 0.85,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: palette.leafColor,
    roughness: 0.72,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: palette.rockColor,
    roughness: 0.9,
  });

  const islandConfigs = [
    { x: -20, z: -23, r: 9.5, h: 3.8 },
    { x: 22, z: -24, r: 10.5, h: 4.3 },
    { x: -25, z: -4, r: 7.5, h: 3.0 },
    { x: 26, z: -6, r: 8.2, h: 3.3 },
    { x: 0, z: -36, r: 15, h: 5.8 },
  ];
  const islandGeo = new THREE.CylinderGeometry(0.7, 1.0, 1, 14);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.4, 8);
  const foliageGeo = new THREE.ConeGeometry(1.15, 2.2, 8);

  islandConfigs.forEach((isl, idx) => {
    const mound = new THREE.Mesh(islandGeo, islandMat);
    mound.scale.set(isl.r, isl.h, isl.r);
    mound.position.set(isl.x, -3.4 + isl.h * 0.45, isl.z);
    mound.receiveShadow = true;
    group.add(mound);

    for (let t = 0; t < 3; t++) {
      const ang = idx * 1.7 + t * 2.1;
      const dist = isl.r * 0.38;
      const tx = isl.x + Math.cos(ang) * dist;
      const tz = isl.z + Math.sin(ang) * dist;
      const ty = -3.4 + isl.h * 0.92;

      const treeGroup = new THREE.Group();
      treeGroup.position.set(tx, ty, tz);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.1;
      treeGroup.add(trunk);

      const crown1 = new THREE.Mesh(foliageGeo, leafMat);
      crown1.position.y = 2.6;
      treeGroup.add(crown1);

      const crown2 = new THREE.Mesh(foliageGeo, leafMat);
      crown2.scale.set(0.75, 0.8, 0.75);
      crown2.position.y = 3.6;
      treeGroup.add(crown2);

      const sc = 0.85 + ((idx + t) % 3) * 0.2;
      treeGroup.scale.setScalar(sc);
      group.add(treeGroup);
    }

    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.scale.set(1.5, 1.0, 1.3);
    rock.position.set(isl.x + isl.r * 0.55, -2.9, isl.z + isl.r * 0.32);
    rock.rotation.set(0.3, idx, 0.2);
    group.add(rock);
  });

  disposables.push(
    topTex,
    topMat,
    sideMat,
    deckGeo,
    rimMat,
    rimGeo,
    pierGeo,
    islandMat,
    trunkMat,
    leafMat,
    rockMat,
    islandGeo,
    rockGeo,
    trunkGeo,
    foliageGeo
  );

  return {
    group,
    waterMesh,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface BuiltObstacleRig {
  kind: ObstacleKind;
  group: THREE.Group;
  rotorGroup?: THREE.Group;
  pivotGroup?: THREE.Group;
  gateMesh?: THREE.Object3D;
  windRibbons?: THREE.Mesh[];
  hubPos: THREE.Vector3;
  bladeCount: number;
  bladeLength: number;
  bladeWidth: number;
  bladeDepth: number;
  shieldSize?: { w: number; h: number; d: number; armLength: number };
  gateSize?: { w: number; h: number; d: number };
  dispose: () => void;
}

/**
 * Creates a physical shot-blocking obstacle or crosswind turbine in front of the puzzle table.
 */
export function createStageObstacle(
  kind: ObstacleKind,
  windForceX = 0
): BuiltObstacleRig | null {
  if (kind === 'none') return null;

  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.85 })
  );
  const crimsonMat = track(
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.2, roughness: 0.35, metalness: 0.4 })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.82 })
  );

  if (kind === 'fan_blocker') {
    const hubPos = new THREE.Vector3(0, 2.05, -4.3);
    const bladeCount = 3;
    const bladeLength = 2.15;
    const bladeWidth = 0.44;
    const bladeDepth = 0.42; // generous depth so fast cricket balls never tunnel

    // Sturdy base stand & rear pylon down to deck (-2.4)
    const pylon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.26, 4.45, 12)), steelMat);
    pylon.position.set(0, -0.18, hubPos.z - 0.36);
    pylon.castShadow = true;
    group.add(pylon);

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.28, 1.1)), brassMat);
    base.position.set(0, -2.26, hubPos.z - 0.36);
    group.add(base);

    const rotorGroup = new THREE.Group();
    rotorGroup.position.copy(hubPos);
    group.add(rotorGroup);

    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.56, 18)), brassMat);
    hub.rotation.x = Math.PI * 0.5;
    hub.castShadow = true;
    rotorGroup.add(hub);

    const bladeGeo = track(new THREE.BoxGeometry(bladeLength, bladeWidth, bladeDepth));
    const tipGeo = track(new THREE.BoxGeometry(0.32, bladeWidth + 0.06, bladeDepth + 0.04));
    for (let i = 0; i < bladeCount; i++) {
      const a = (i * Math.PI * 2) / bladeCount;
      const arm = new THREE.Group();
      arm.rotation.z = a;
      const blade = new THREE.Mesh(bladeGeo, crimsonMat);
      blade.position.x = bladeLength * 0.5;
      blade.castShadow = true;
      arm.add(blade);
      const tip = new THREE.Mesh(tipGeo, brassMat);
      tip.position.x = bladeLength - 0.14;
      arm.add(tip);
      rotorGroup.add(arm);
    }

    return {
      kind,
      group,
      rotorGroup,
      hubPos,
      bladeCount,
      bladeLength,
      bladeWidth,
      bladeDepth,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (kind === 'pendulum_guard') {
    const hubPos = new THREE.Vector3(0, 5.4, -4.0);
    const armLength = 3.55;
    const shieldSize = { w: 1.55, h: 1.18, d: 0.45, armLength };

    // Overhead dark-iron portal arch frame
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(8.6, 0.34, 0.44)), steelMat);
    beam.position.set(0, hubPos.y + 0.12, hubPos.z);
    beam.castShadow = true;
    group.add(beam);

    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 8.0, 0.44)), steelMat);
      leg.position.set(sx * 4.2, hubPos.y - 3.88, hubPos.z);
      leg.castShadow = true;
      group.add(leg);
    }

    const pivotGroup = new THREE.Group();
    pivotGroup.position.copy(hubPos);
    group.add(pivotGroup);

    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, armLength, 10)), brassMat);
    rod.position.y = -armLength * 0.5;
    pivotGroup.add(rod);

    const shield = new THREE.Mesh(
      track(new THREE.BoxGeometry(shieldSize.w, shieldSize.h, shieldSize.d)),
      crimsonMat
    );
    shield.position.y = -armLength;
    shield.castShadow = true;
    pivotGroup.add(shield);

    const stripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(shieldSize.w + 0.06, 0.24, shieldSize.d + 0.06)),
      brassMat
    );
    stripe.position.y = -armLength;
    pivotGroup.add(stripe);

    return {
      kind,
      group,
      pivotGroup,
      hubPos,
      bladeCount: 0,
      bladeLength: 0,
      bladeWidth: 0,
      bladeDepth: 0,
      shieldSize,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  if (kind === 'gate_lifter') {
    const hubPos = new THREE.Vector3(0, 0.9, -4.3);
    const gateSize = { w: 3.4, h: 1.55, d: 0.46 };

    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 6.2, 0.34)), steelMat);
      rail.position.set(sx * (gateSize.w * 0.5 + 0.16), 0.7, hubPos.z);
      rail.castShadow = true;
      group.add(rail);
    }

    const gateMesh = new THREE.Group();
    gateMesh.position.copy(hubPos);
    const plate = new THREE.Mesh(
      track(new THREE.BoxGeometry(gateSize.w, gateSize.h, gateSize.d)),
      steelMat
    );
    plate.castShadow = true;
    gateMesh.add(plate);
    const band = new THREE.Mesh(
      track(new THREE.BoxGeometry(gateSize.w + 0.06, 0.28, gateSize.d + 0.06)),
      brassMat
    );
    band.position.y = gateSize.h * 0.28;
    gateMesh.add(band);
    group.add(gateMesh);

    return {
      kind,
      group,
      gateMesh,
      hubPos,
      bladeCount: 0,
      bladeLength: 0,
      bladeWidth: 0,
      bladeDepth: 0,
      gateSize,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // crosswind_turbine
  const side = windForceX >= 0 ? -1 : 1;
  const hubPos = new THREE.Vector3(side * 5.2, 2.0, -4.3);
  const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.32, 4.4, 12)), steelMat);
  stand.position.set(hubPos.x, -0.2, hubPos.z);
  group.add(stand);

  const housing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.55, 0.9, 16)), brassMat);
  housing.rotation.z = Math.PI * 0.5;
  housing.position.copy(hubPos);
  group.add(housing);

  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(hubPos.x - side * 0.5, hubPos.y, hubPos.z);
  group.add(rotorGroup);
  const fanMat = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.35 }));
  const bladeGeo = track(new THREE.BoxGeometry(0.14, 1.85, 0.34));
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(bladeGeo, fanMat);
    b.rotation.x = (i * Math.PI) / 2;
    rotorGroup.add(b);
  }

  const windRibbons: THREE.Mesh[] = [];
  const ribbonMat = track(
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  const ribbonGeo = track(new THREE.PlaneGeometry(1.9, 0.14));
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(ribbonGeo, ribbonMat);
    m.position.set(-4 + i * 1.6, 1.0 + (i % 3) * 0.85, -3.5 - (i % 2) * 1.2);
    group.add(m);
    windRibbons.push(m);
  }

  return {
    kind,
    group,
    rotorGroup,
    windRibbons,
    hubPos,
    bladeCount: 0,
    bladeLength: 0,
    bladeWidth: 0,
    bladeDepth: 0,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
