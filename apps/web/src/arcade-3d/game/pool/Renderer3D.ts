import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  CushionChain,
  buildCushionChains,
  pointInPlayableTable,
  pointInPolygon,
} from './TableCompiler';
import { getCueSkinById } from './cues';
import {
  BALL_R,
  BALL_STYLES,
  Camera3DMode,
  DEFAULT_STUDIO_SETTINGS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  OutcomeCinematic,
  RenderSnapshot,
  StageDefinition,
  StudioVisualSettings,
  TableBaizePresetId,
  TableVisualStyle,
  resolveTableBaize,
} from './types';

const CELEB_PARTICLE_COUNT = 120;
const CELEB_WIN_COLORS = ['#00f0ff', '#ec4899', '#fbbf24', '#34d399', '#a78bfa'];
const CELEB_LOSS_COLORS = ['#f43f5e', '#fb7185', '#991b1b', '#fda4af'];

// World scale: 100 logical px = 1.0 Three.js unit (table spans ~11 x 6.8 units centered at origin)
const WORLD_SCALE = 0.01;
const HALF_W = LOGICAL_WIDTH * 0.5;
const HALF_H = LOGICAL_HEIGHT * 0.5;
const BALL_R_3D = BALL_R * WORLD_SCALE;

function toWorldX(lx: number): number {
  return (lx - HALF_W) * WORLD_SCALE;
}

function toWorldZ(ly: number): number {
  return (ly - HALF_H) * WORLD_SCALE;
}

function toLogicalX(wx: number): number {
  return wx / WORLD_SCALE + HALF_W;
}

function toLogicalY(wz: number): number {
  return wz / WORLD_SCALE + HALF_H;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createFeltTexture(
  baseHex: string,
  weaveTint: string,
  isNeon: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle directional worsted tournament baize nap weave
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const n = ((x * 29 + y * 13 + (x ^ y) * 7) % 23) / 23;
      ctx.fillStyle =
        n > 0.56
          ? isNeon
            ? weaveTint
            : 'rgba(255,255,255,0.035)'
          : 'rgba(0,0,0,0.048)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Subtle precision woven micro-diagonal twill in GAMEPAD Neon mode
  if (isNeon) {
    ctx.strokeStyle = weaveTint;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    for (let i = -256; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 3.5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRailTexture(
  baseHex: string,
  isNeon: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  if (isNeon) {
    // Rich satin dark-walnut woodgrain matching the GAMEPAD 8-Ball Legend hero artwork
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#4c3222');
    grad.addColorStop(0.5, '#3b2418');
    grad.addColorStop(1, '#2a1911');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      const wave = Math.sin(y * 0.12) * 0.5 + Math.sin(y * 0.037) * 0.5;
      const alpha = 0.05 + Math.abs(wave) * 0.09;
      ctx.fillStyle =
        wave > 0 ? `rgba(148, 98, 62, ${alpha})` : `rgba(16, 8, 5, ${alpha * 1.45})`;
      ctx.fillRect(0, y, 512, 2);
    }
    // Fine longitudinal walnut cathedral pores
    ctx.strokeStyle = 'rgba(18, 10, 6, 0.28)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 22; k += 1) {
      const baseY = (k / 22) * 256;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        const py = baseY + Math.sin(x * 0.015 + k * 1.1) * 5.5;
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      const alpha = 0.03 + 0.04 * Math.sin(y * 0.25);
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
      ctx.fillRect(0, y, 512, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBallShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);
  // Left electric cyan under-table glow spill
  const leftGrad = ctx.createRadialGradient(148, 128, 12, 148, 128, 154);
  leftGrad.addColorStop(0, 'rgba(0, 240, 255, 0.52)');
  leftGrad.addColorStop(0.5, 'rgba(0, 200, 255, 0.20)');
  leftGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 512, 256);
  // Right vibrant magenta under-table glow spill
  const rightGrad = ctx.createRadialGradient(364, 128, 12, 364, 128, 154);
  rightGrad.addColorStop(0, 'rgba(236, 72, 153, 0.52)');
  rightGrad.addColorStop(0.5, 'rgba(192, 38, 211, 0.20)');
  rightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarburstTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 58);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.24, 'rgba(0,240,255,0.88)');
  g.addColorStop(0.6, 'rgba(0,240,255,0.22)');
  g.addColorStop(1, 'rgba(0,240,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Crisp 4-point starburst streaks
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 2; i += 1) {
    ctx.rotate((i * Math.PI) / 2);
    const bar = ctx.createLinearGradient(-56, 0, 56, 0);
    bar.addColorStop(0, 'rgba(0,240,255,0)');
    bar.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    bar.addColorStop(1, 'rgba(0,240,255,0)');
    ctx.fillStyle = bar;
    ctx.fillRect(-56, -2.5, 112, 5);
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBallTexture(num: number, maxAniso: number): THREE.CanvasTexture {
  const style = BALL_STYLES[num] ?? BALL_STYLES[1];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (style.stripe) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = style.color;
    ctx.fillRect(0, 56, 512, 144);
  } else {
    ctx.fillStyle = style.color;
    ctx.fillRect(0, 0, 512, 256);
  }

  if (num === 0) {
    // Pro cue-ball red training dots so rolling & English spin are visibly legible
    ctx.fillStyle = '#ef4444';
    for (const [sx, sy] of [
      [128, 128],
      [384, 128],
      [256, 48],
      [256, 208],
      [0, 128],
      [512, 128],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Two opposite crisp Aramith number medallions around the equator
    for (const cx of [128, 384]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, 128, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), cx, 130);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFeltCrestTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);

  // Crisp etched geometric GAMEPAD crest (sharp technical linework, zero fuzzy halo)
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.24)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, -196);
  ctx.lineTo(196, 0);
  ctx.lineTo(0, 196);
  ctx.lineTo(-196, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 138, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();

  // Inner rotated frame square
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-72, -72, 144, 144);

  // Cardinal precision circuit ticks & crosshair rays
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 94, Math.sin(a) * 94);
    ctx.lineTo(Math.cos(a) * 234, Math.sin(a) * 234);
    ctx.stroke();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPortalVortexTexture(colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.translate(128, 128);

  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 122);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, colorHex);
  grad.addColorStop(0.75, `${colorHex}55`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 122, 0, Math.PI * 2);
  ctx.fill();

  // 4 glowing plasma spiral arms
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm += 1) {
    const base = (arm * Math.PI) / 2;
    ctx.beginPath();
    for (let s = 0; s <= 18; s += 1) {
      const t = s / 18;
      const rr = 14 + t * 92;
      const aa = base + t * 2.15;
      const px = Math.cos(aa) * rr;
      const py = Math.sin(aa) * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _cyanCol = new THREE.Color('#00f0ff');
const _midCol = new THREE.Color('#38bdf8');
const _magentaCol = new THREE.Color('#ec4899');
const _tmpCol = new THREE.Color();

function sampleGamepadNeonColor(
  logicalX: number,
  minX: number,
  maxX: number
): [number, number, number] {
  const span = Math.max(1, maxX - minX);
  const t = Math.max(0, Math.min(1, (logicalX - minX) / span));
  if (t < 0.5) {
    _tmpCol.lerpColors(_cyanCol, _midCol, t * 2);
  } else {
    _tmpCol.lerpColors(_midCol, _magentaCol, (t - 0.5) * 2);
  }
  return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
}

/**
 * Builds a seamless, mitered 3D extruded ribbon along an ordered CushionChain (open or closed).
 * Uses smooth vertex normals across curved joints (turnAngle < 37 deg) and sharp normals on corners,
 * eliminating all faceted box gaps and staircase seams on circular and curved tables.
 */
function buildMiteredRibbonGeometry(
  chain: CushionChain,
  innerOffset3D: number,
  outerOffset3D: number,
  yBottom: number,
  yTop: number,
  neonBounds?: { minX: number; maxX: number }
): THREE.BufferGeometry | null {
  const verts = chain.vertices;
  const segCount = chain.segments.length;
  if (segCount === 0 || verts.length < 2) return null;

  const innerLogical = innerOffset3D / WORLD_SCALE;
  const outerLogical = outerOffset3D / WORLD_SCALE;
  const SMOOTH_LIMIT = 0.65; // ~37 deg: smooth curves, crisp corners

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] | null = neonBounds ? [] : null;
  const indices: number[] = [];

  const pushVert = (
    wx: number,
    wy: number,
    wz: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    logicalX: number
  ): number => {
    const idx = positions.length / 3;
    positions.push(wx, wy, wz);
    normals.push(nx, ny, nz);
    uvs.push(u, v);
    if (colors && neonBounds) {
      const [r, g, b] = sampleGamepadNeonColor(logicalX, neonBounds.minX, neonBounds.maxX);
      colors.push(r, g, b);
    }
    return idx;
  };

  const pushQuad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d);
  };

  let accU = 0;
  for (let i = 0; i < segCount; i += 1) {
    const seg = chain.segments[i];
    const v0 = verts[i];
    const v1 = verts[(i + 1) % verts.length];
    const u0 = accU;
    accU += seg.length * WORLD_SCALE * 0.5;
    const u1 = accU;

    const in0Lx = v0.x + v0.ox * innerLogical;
    const in0Ly = v0.y + v0.oy * innerLogical;
    const out0Lx = v0.x + v0.ox * outerLogical;
    const out0Ly = v0.y + v0.oy * outerLogical;

    const in1Lx = v1.x + v1.ox * innerLogical;
    const in1Ly = v1.y + v1.oy * innerLogical;
    const out1Lx = v1.x + v1.ox * outerLogical;
    const out1Ly = v1.y + v1.oy * outerLogical;

    const in0X = toWorldX(in0Lx);
    const in0Z = toWorldZ(in0Ly);
    const out0X = toWorldX(out0Lx);
    const out0Z = toWorldZ(out0Ly);

    const in1X = toWorldX(in1Lx);
    const in1Z = toWorldZ(in1Ly);
    const out1X = toWorldX(out1Lx);
    const out1Z = toWorldZ(out1Ly);

    // 1. Top face (+Y)
    const tIn0 = pushVert(in0X, yTop, in0Z, 0, 1, 0, u0, 0, in0Lx);
    const tIn1 = pushVert(in1X, yTop, in1Z, 0, 1, 0, u1, 0, in1Lx);
    const tOut1 = pushVert(out1X, yTop, out1Z, 0, 1, 0, u1, 1, out1Lx);
    const tOut0 = pushVert(out0X, yTop, out0Z, 0, 1, 0, u0, 1, out0Lx);
    pushQuad(tIn0, tIn1, tOut1, tOut0);

    // Smooth curved side normals vs crisp corner normals
    const nIn0x = v0.turnAngle < SMOOTH_LIMIT ? -v0.nxOut : seg.nx;
    const nIn0z = v0.turnAngle < SMOOTH_LIMIT ? -v0.nyOut : seg.ny;
    const nIn1x = v1.turnAngle < SMOOTH_LIMIT ? -v1.nxOut : seg.nx;
    const nIn1z = v1.turnAngle < SMOOTH_LIMIT ? -v1.nyOut : seg.ny;

    // 2. Inner wall (facing playable felt)
    const iB0 = pushVert(in0X, yBottom, in0Z, nIn0x, 0, nIn0z, u0, 0, in0Lx);
    const iB1 = pushVert(in1X, yBottom, in1Z, nIn1x, 0, nIn1z, u1, 0, in1Lx);
    const iT1 = pushVert(in1X, yTop, in1Z, nIn1x, 0, nIn1z, u1, 1, in1Lx);
    const iT0 = pushVert(in0X, yTop, in0Z, nIn0x, 0, nIn0z, u0, 1, in0Lx);
    pushQuad(iB0, iB1, iT1, iT0);

    // 3. Outer wall (facing outward)
    const oB1 = pushVert(out1X, yBottom, out1Z, -nIn1x, 0, -nIn1z, u1, 0, out1Lx);
    const oB0 = pushVert(out0X, yBottom, out0Z, -nIn0x, 0, -nIn0z, u0, 0, out0Lx);
    const oT0 = pushVert(out0X, yTop, out0Z, -nIn0x, 0, -nIn0z, u0, 1, out0Lx);
    const oT1 = pushVert(out1X, yTop, out1Z, -nIn1x, 0, -nIn1z, u1, 1, out1Lx);
    pushQuad(oB1, oB0, oT0, oT1);

    // 4. Open chain endcaps (pocket mouths)
    if (!chain.closed && i === 0) {
      const len = Math.max(1e-4, seg.length);
      const tx = -(seg.x2 - seg.x1) / len;
      const tz = -(seg.y2 - seg.y1) / len;
      const c0 = pushVert(out0X, yBottom, out0Z, tx, 0, tz, 0, 0, out0Lx);
      const c1 = pushVert(in0X, yBottom, in0Z, tx, 0, tz, 1, 0, in0Lx);
      const c2 = pushVert(in0X, yTop, in0Z, tx, 0, tz, 1, 1, in0Lx);
      const c3 = pushVert(out0X, yTop, out0Z, tx, 0, tz, 0, 1, out0Lx);
      pushQuad(c0, c1, c2, c3);
    }
    if (!chain.closed && i === segCount - 1) {
      const len = Math.max(1e-4, seg.length);
      const tx = (seg.x2 - seg.x1) / len;
      const tz = (seg.y2 - seg.y1) / len;
      const c0 = pushVert(in1X, yBottom, in1Z, tx, 0, tz, 0, 0, in1Lx);
      const c1 = pushVert(out1X, yBottom, out1Z, tx, 0, tz, 1, 0, out1Lx);
      const c2 = pushVert(out1X, yTop, out1Z, tx, 0, tz, 1, 1, out1Lx);
      const c3 = pushVert(in1X, yTop, in1Z, tx, 0, tz, 0, 1, in1Lx);
      pushQuad(c0, c1, c2, c3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

interface BuiltBumper3D {
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
}

interface BuiltBreakable3D {
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
}

interface BuiltPortal3D {
  group: THREE.Group;
  ring: THREE.Mesh;
  disc: THREE.Mesh;
}

export class Renderer3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private composerRT: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private envRT: THREE.WebGLRenderTarget;

  private keyLight: THREE.DirectionalLight;
  private tableLamp: THREE.PointLight;
  private cyanRimLight: THREE.DirectionalLight;
  private magentaRimLight: THREE.DirectionalLight;
  private floorGlowMesh: THREE.Mesh;

  private visualSettings: StudioVisualSettings = { ...DEFAULT_STUDIO_SETTINGS };
  private activeNeonLedMat: THREE.MeshBasicMaterial | null = null;
  private activeLegStripMats: Array<{ mat: THREE.MeshBasicMaterial; baseHex: string }> = [];
  private activeWorldNeonMats: THREE.MeshBasicMaterial[] = [];

  private tableGroup = new THREE.Group();
  private worldPropsGroup = new THREE.Group();
  private ballsGroup = new THREE.Group();
  private cueGroup = new THREE.Group();
  private aimGroup = new THREE.Group();
  private ghostBallMesh: THREE.Mesh;
  private ghostRingMesh: THREE.Mesh;
  private ballInHandRing: THREE.Mesh;
  private aimFlareGroup: THREE.Group;
  private astrolabeRings: THREE.Mesh[] = [];
  private targetFlagGroup: THREE.Group | null = null;
  private targetCupLogical: { x: number; y: number } | null = null;
  private flagLiftT = 0;

  private ballMeshes = new Map<number, THREE.Mesh>();
  private ballShadowMeshes = new Map<number, THREE.Mesh>();
  private ballTextures = new Map<number, THREE.CanvasTexture>();
  private ballGeo: THREE.SphereGeometry;
  private ballShadowGeo: THREE.PlaneGeometry;
  private ballShadowMat: THREE.MeshBasicMaterial;
  private aimBeamGeo: THREE.CylinderGeometry;

  private bumper3Ds: BuiltBumper3D[] = [];
  private portal3Ds: BuiltPortal3D[] = [];
  private breakable3Ds: BuiltBreakable3D[] = [];
  private mover3Ds: THREE.Mesh[] = [];
  private gate3Ds: THREE.Mesh[] = [];
  private aimMeshes: THREE.Mesh[] = [];

  // 3D Win/Loss Celebration Fireworks (zero-GC InstancedMesh + Shockwave Ring)
  private celebInstanced: THREE.InstancedMesh;
  private celebPos = new Float32Array(CELEB_PARTICLE_COUNT * 3);
  private celebVel = new Float32Array(CELEB_PARTICLE_COUNT * 3);
  private celebRot = new Float32Array(CELEB_PARTICLE_COUNT * 3);
  private celebLife = new Float32Array(CELEB_PARTICLE_COUNT);
  private celebMaxLife = new Float32Array(CELEB_PARTICLE_COUNT);
  private celebCursor = 0;
  private celebShockwaveMesh: THREE.Mesh;
  private lastCinematicSig = '';
  private celebWavesLeft = 0;
  private celebWaveTimer = 0;
  private celebDummy = new THREE.Object3D();
  private celebColor = new THREE.Color();
  private rimBaseCyan = new THREE.Color('#00f0ff');
  private rimBaseMagenta = new THREE.Color('#ec4899');
  private rimLossCrimson = new THREE.Color('#f43f5e');

  private builtStageKey = '';
  private builtWorldKey = '';
  private builtCueSkinId = '';
  private cameraMode: Camera3DMode = 'overhead';

  // Reusable math helpers (zero GC in render loop)
  private curCamPos = new THREE.Vector3(0, 10.5, 5.2);
  private curCamTarget = new THREE.Vector3(0, 0, 0);
  private curCamUp = new THREE.Vector3(0, 1, 0);
  private desiredCamPos = new THREE.Vector3();
  private desiredCamTarget = new THREE.Vector3();
  private desiredCamUp = new THREE.Vector3(0, 1, 0);
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private feltPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_R_3D);
  private hitVec = new THREE.Vector3();
  private tempQuat = new THREE.Quaternion();
  private beamUp = new THREE.Vector3(0, 1, 0);
  private beamDir = new THREE.Vector3();

  private disposed = false;
  private renderBusy = false;
  private syncTimerId = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = this.renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(dom);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050712');
    this.scene.fog = new THREE.FogExp2('#050712', 0.017);

    // Mandatory studio environment reflections via RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.58;
    pmrem.dispose();

    // Crisp GAMEPAD Studio Rig: neutral tournament key + balanced fill + restrained cyan/magenta edge glints
    const hemi = new THREE.HemisphereLight('#d6e6ff', '#16111e', 0.52);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight('#fff7eb', 1.65);
    this.keyLight.position.set(-2.2, 11.8, 3.6);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 26;
      this.keyLight.shadow.camera.left = -7.5;
      this.keyLight.shadow.camera.right = 7.5;
      this.keyLight.shadow.camera.top = 5.5;
      this.keyLight.shadow.camera.bottom = -5.5;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    // Tunable electric cyan (left) & magenta (right) specular accents
    this.cyanRimLight = new THREE.DirectionalLight('#00f0ff', 0.62);
    this.cyanRimLight.position.set(-8.5, 4.8, 3.0);
    this.scene.add(this.cyanRimLight);

    this.magentaRimLight = new THREE.DirectionalLight('#ec4899', 0.62);
    this.magentaRimLight.position.set(8.5, 4.8, -3.0);
    this.scene.add(this.magentaRimLight);

    // Crisp overhead specular fill for pool balls & brushed brass plates
    this.tableLamp = new THREE.PointLight('#f8fafc', 0.88, 16, 1.8);
    this.tableLamp.position.set(0, 4.8, 0);
    this.scene.add(this.tableLamp);

    // Dark satin arcade hall floor + additive under-table cyan/magenta sheen
    const floorGeo = new THREE.PlaneGeometry(46, 46);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#060913',
      roughness: 0.36,
      metalness: 0.42,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.y = -1.65;
    floor.receiveShadow = !this.isSoftwareGl;
    this.scene.add(floor);

    this.floorGlowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 8.8),
      new THREE.MeshBasicMaterial({
        map: createFloorGlowTexture(),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.floorGlowMesh.rotation.x = -Math.PI * 0.5;
    this.floorGlowMesh.position.y = -1.635;
    this.scene.add(this.floorGlowMesh);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 80);
    this.camera.position.copy(this.curCamPos);
    this.camera.lookAt(this.curCamTarget);
    this.renderer.setSize(w, h, false);

    // Crisp 4x MSAA HalfFloat HDR Bloom Composer (GPU only; bypassed when neonGlow === 0 or software GL)
    if (!this.isSoftwareGl) {
      const samples = this.renderer.capabilities.isWebGL2 ? 4 : 0;
      this.composerRT = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples,
      });
      this.composer = new EffectComposer(this.renderer, this.composerRT);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.16, 1.12);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.scene.add(this.worldPropsGroup);
    this.scene.add(this.tableGroup);
    this.scene.add(this.ballsGroup);
    this.scene.add(this.aimGroup);
    this.scene.add(this.cueGroup);

    this.ballGeo = new THREE.SphereGeometry(BALL_R_3D, 28, 20);
    this.ballShadowGeo = new THREE.PlaneGeometry(BALL_R_3D * 2.55, BALL_R_3D * 2.55);
    this.ballShadowMat = new THREE.MeshBasicMaterial({
      map: createBallShadowTexture(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.aimBeamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);

    // Ghost ball preview mesh + crisp equatorial contact reticle ring
    this.ghostBallMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R_3D * 0.98, 20, 14),
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    );
    this.ghostBallMesh.visible = false;
    this.scene.add(this.ghostBallMesh);

    this.ghostRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R_3D * 0.96, BALL_R_3D * 1.12, 32),
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ghostRingMesh.rotation.x = -Math.PI * 0.5;
    this.ghostRingMesh.visible = false;
    this.scene.add(this.ghostRingMesh);

    // Ball-in-hand indicator ring
    this.ballInHandRing = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R_3D * 1.15, BALL_R_3D * 1.48, 32),
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.ballInHandRing.rotation.x = -Math.PI * 0.5;
    this.ballInHandRing.position.y = 0.02;
    this.ballInHandRing.visible = false;
    this.scene.add(this.ballInHandRing);

    // Crisp cyan bounce point star spark (selectively blooms when Neon Glow > 0)
    this.aimFlareGroup = new THREE.Group();
    const flareCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', toneMapped: false })
    );
    const flareStar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.24),
      new THREE.MeshBasicMaterial({
        map: createStarburstTexture(),
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    flareStar.rotation.x = -Math.PI * 0.5;
    this.aimFlareGroup.add(flareCore, flareStar);
    this.aimFlareGroup.visible = false;
    this.scene.add(this.aimFlareGroup);

    // 3D Instanced Celebration Confetti / Sparks & Expanding Neon Shockwave Ring
    const celebGeo = new THREE.OctahedronGeometry(0.065, 0);
    celebGeo.scale(1.25, 0.45, 0.85);
    const celebMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      toneMapped: false,
    });
    this.celebInstanced = new THREE.InstancedMesh(celebGeo, celebMat, CELEB_PARTICLE_COUNT);
    this.celebInstanced.frustumCulled = false;
    this.celebDummy.scale.setScalar(0);
    this.celebDummy.updateMatrix();
    for (let i = 0; i < CELEB_PARTICLE_COUNT; i += 1) {
      this.celebInstanced.setMatrixAt(i, this.celebDummy.matrix);
      this.celebInstanced.setColorAt(i, this.celebColor.set('#00f0ff'));
    }
    this.celebInstanced.instanceMatrix.needsUpdate = true;
    if (this.celebInstanced.instanceColor) {
      this.celebInstanced.instanceColor.needsUpdate = true;
    }
    this.celebInstanced.visible = false;
    this.scene.add(this.celebInstanced);

    this.celebShockwaveMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.34, 48),
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    this.celebShockwaveMesh.rotation.x = -Math.PI * 0.5;
    this.celebShockwaveMesh.position.y = 0.035;
    this.celebShockwaveMesh.visible = false;
    this.scene.add(this.celebShockwaveMesh);

    this.buildCueStick3D('gamepad_pulse');
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setCameraMode(mode: Camera3DMode): void {
    this.cameraMode = mode;
  }

  public getCameraMode(): Camera3DMode {
    return this.cameraMode;
  }

  public setVisualSettings(settings: StudioVisualSettings): void {
    this.visualSettings = { ...settings };
  }

  private applyVisualSettings(isNeon: boolean, oc: OutcomeCinematic | null): void {
    const s = this.visualSettings;
    let exposureMult = 1;
    let ledPulseMult = 1;
    let cyanRimMult = 1;
    let magentaRimMult = 1;

    if (oc) {
      const fadeIn = Math.min(1, oc.elapsed / 0.55);
      if (oc.kind === 'win') {
        // Joyful celebratory shimmer across neon rails and alternating rim spotlights
        const wave = 0.5 + 0.5 * Math.sin(oc.elapsed * 5.2);
        exposureMult = 1 + 0.07 * fadeIn;
        ledPulseMult = 1 + (0.14 + wave * 0.22) * fadeIn;
        cyanRimMult = 1 + 0.45 * fadeIn * (0.5 + 0.5 * Math.sin(oc.elapsed * 4.4));
        magentaRimMult = 1 + 0.45 * fadeIn * (0.5 + 0.5 * Math.cos(oc.elapsed * 4.4));
        this.cyanRimLight.color.copy(this.rimBaseCyan);
        this.magentaRimLight.color.copy(this.rimBaseMagenta);
      } else {
        // Dramatic dimmed crimson atmosphere on defeat / foul
        const heartbeat = 0.5 + 0.5 * Math.sin(oc.elapsed * 3.4);
        exposureMult = 1 - 0.26 * fadeIn;
        ledPulseMult = 1 - 0.25 * fadeIn + 0.08 * heartbeat * fadeIn;
        cyanRimMult = 0.75 + 0.35 * heartbeat;
        magentaRimMult = 0.75 + 0.35 * heartbeat;
        this.cyanRimLight.color.lerpColors(this.rimBaseCyan, this.rimLossCrimson, fadeIn * 0.9);
        this.magentaRimLight.color.lerpColors(
          this.rimBaseMagenta,
          this.rimLossCrimson,
          fadeIn * 0.9
        );
      }
    } else {
      this.cyanRimLight.color.copy(this.rimBaseCyan);
      this.magentaRimLight.color.copy(this.rimBaseMagenta);
    }

    this.renderer.toneMappingExposure = s.lighting * exposureMult;
    this.keyLight.intensity = 1.55 * (0.62 + s.lighting * 0.38) * exposureMult;
    this.tableLamp.intensity = 0.88 * (0.55 + s.lighting * 0.45) * exposureMult;
    this.cyanRimLight.intensity = (isNeon ? s.neonRim * 1.15 : 0.14) * cyanRimMult;
    this.magentaRimLight.intensity = (isNeon ? s.neonRim * 1.15 : 0.14) * magentaRimMult;

    this.floorGlowMesh.visible = isNeon && s.neonRim > 0.01;
    (this.floorGlowMesh.material as THREE.MeshBasicMaterial).opacity = isNeon
      ? Math.min(1, s.neonRim * 0.85 * (oc?.kind === 'win' ? 1.18 : oc?.kind === 'loss' ? 0.55 : 1))
      : 0;

    if (this.bloomPass) {
      this.bloomPass.strength = isNeon ? s.neonGlow * 0.72 * ledPulseMult : 0;
      this.bloomPass.radius = 0.04 + s.glowBlur * 0.56;
      this.bloomPass.threshold = 1.12;
    }

    // Drive HDR luminance only on neon LEDs so balls, felt, brass & wood stay razor sharp
    const ledBoost = (isNeon ? 1.0 + s.neonGlow * 0.85 : 1.0) * ledPulseMult;
    if (this.activeNeonLedMat) {
      if (oc?.kind === 'loss') {
        const lossBlend = Math.min(1, oc.elapsed / 0.5) * 0.55;
        this.activeNeonLedMat.color
          .setRGB(1, 1 - lossBlend * 0.72, 1 - lossBlend * 0.68)
          .multiplyScalar(ledBoost);
      } else {
        this.activeNeonLedMat.color.setScalar(ledBoost);
      }
    }
    for (let i = 0; i < this.activeLegStripMats.length; i += 1) {
      const entry = this.activeLegStripMats[i];
      entry.mat.color.set(entry.baseHex).multiplyScalar(ledBoost);
    }
    const worldOpacity = 0.16 + s.neonRim * 0.36;
    for (let i = 0; i < this.activeWorldNeonMats.length; i += 1) {
      this.activeWorldNeonMats[i].opacity = worldOpacity;
    }
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  }

  public screenToLogical(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.feltPlane, this.hitVec);
    if (!hit) return null;
    return { x: toLogicalX(hit.x), y: toLogicalY(hit.z) };
  }

  private buildCueStick3D(skinId: string): void {
    if (this.builtCueSkinId === skinId && this.cueGroup.children.length > 0) return;
    this.clearGroup(this.cueGroup);
    this.builtCueSkinId = skinId;
    const skin = getCueSkinById(skinId);

    // Composite 5-part turned Pro Cue aligned along -X (tip near origin)
    const tipGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.04, 14);
    tipGeo.rotateZ(Math.PI * 0.5);
    const tipMat = new THREE.MeshStandardMaterial({ color: skin.tipColor, roughness: 0.78 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.x = -0.02;

    const ferruleGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.07, 14);
    ferruleGeo.rotateZ(Math.PI * 0.5);
    const ferruleMat = new THREE.MeshStandardMaterial({ color: skin.ferruleColor, roughness: 0.22 });
    const ferrule = new THREE.Mesh(ferruleGeo, ferruleMat);
    ferrule.position.x = -0.075;

    const shaftGeo = new THREE.CylinderGeometry(0.026, 0.044, 1.55, 16);
    shaftGeo.rotateZ(Math.PI * 0.5);
    const shaftMat = new THREE.MeshStandardMaterial({
      color: skin.shaftLight,
      roughness: skinId === 'glacier_crystal' ? 0.14 : 0.28,
      metalness: skinId === 'carbon_pro' ? 0.45 : skinId === 'legend_gold' ? 0.65 : 0.08,
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.x = -0.88;
    shaft.castShadow = !this.isSoftwareGl;

    const collarGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.065, 16);
    collarGeo.rotateZ(Math.PI * 0.5);
    const collarMat = new THREE.MeshStandardMaterial({
      color: skin.collarColor,
      roughness: 0.18,
      metalness: 0.9,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.x = -1.68;

    const buttGeo = new THREE.CylinderGeometry(0.046, 0.062, 1.25, 16);
    buttGeo.rotateZ(Math.PI * 0.5);
    const buttMat = new THREE.MeshStandardMaterial({
      color: skin.buttPrimary,
      roughness: 0.24,
      metalness: 0.35,
    });
    const butt = new THREE.Mesh(buttGeo, buttMat);
    butt.position.x = -2.33;
    butt.castShadow = !this.isSoftwareGl;

    // Craft metallic inlay rings along butt
    const isNeonCue = skinId === 'neon_prism' || skinId === 'gamepad_pulse';
    const inlayMat = new THREE.MeshStandardMaterial({
      color: skin.inlayColor,
      emissive: isNeonCue ? skin.inlayColor : '#000000',
      emissiveIntensity: isNeonCue ? 1.1 : 0,
      roughness: 0.2,
      metalness: 0.85,
    });
    for (const ix of [-1.98, -2.32, -2.66]) {
      const ringGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.025, 16);
      ringGeo.rotateZ(Math.PI * 0.5);
      const ring = new THREE.Mesh(ringGeo, inlayMat);
      ring.position.x = ix;
      this.cueGroup.add(ring);
    }

    // Twin glowing cyan neon trace strips along shaft for the signature GAMEPAD Pulse cue
    if (skinId === 'gamepad_pulse') {
      const traceMat = new THREE.MeshStandardMaterial({
        color: '#00f0ff',
        emissive: '#00f0ff',
        emissiveIntensity: 1.5,
        roughness: 0.12,
        metalness: 0.4,
      });
      for (const tz of [-0.036, 0.036]) {
        const trace = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.012, 0.012), traceMat);
        trace.position.set(-0.92, 0.015, tz);
        this.cueGroup.add(trace);
      }
      const jointRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.008, 8, 20),
        traceMat
      );
      jointRing.rotation.y = Math.PI * 0.5;
      jointRing.position.x = -1.68;
      this.cueGroup.add(jointRing);
    }

    this.cueGroup.add(tip, ferrule, shaft, collar, butt);
  }

  private rebuildWorldEnvironment(world: string, isNeon: boolean): void {
    const baseKey = world.includes('Portal')
      ? 'portal'
      : world.includes('Bumper')
        ? 'bumper'
        : world.includes('Moving')
          ? 'moving'
          : 'classic';
    const key = `${baseKey}|${isNeon ? 'neon' : 'classic'}`;
    if (this.builtWorldKey === key) return;
    this.builtWorldKey = key;
    this.clearGroup(this.worldPropsGroup);
    this.astrolabeRings = [];
    this.activeWorldNeonMats = [];

    if (baseKey === 'portal') {
      this.scene.background = new THREE.Color('#060818');
      this.scene.fog = new THREE.FogExp2('#060818', 0.02);
      // Rotating dimensional observatory rings surrounding table
      for (const [r, col] of [
        [7.6, '#00f0ff'],
        [8.9, '#ec4899'],
      ] as Array<[number, string]>) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.028, 10, 72),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3 })
        );
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = -0.68;
        this.worldPropsGroup.add(ring);
        this.astrolabeRings.push(ring);
      }
    } else if (baseKey === 'bumper') {
      this.scene.background = new THREE.Color('#090614');
      this.scene.fog = new THREE.FogExp2('#090614', 0.02);
      const grid = new THREE.GridHelper(32, 32, '#ec4899', '#1e1638');
      grid.position.y = -1.62;
      this.worldPropsGroup.add(grid);
    } else if (baseKey === 'moving') {
      this.scene.background = new THREE.Color('#090a10');
      this.scene.fog = new THREE.FogExp2('#090a10', 0.02);
      const grid = new THREE.GridHelper(30, 24, '#f59e0b', '#1c2434');
      grid.position.y = -1.62;
      this.worldPropsGroup.add(grid);
    } else if (isNeon) {
      // GAMEPAD Neon Arcade Hall: dark architectural arena perimeter with cyan/magenta light bars
      this.scene.background = new THREE.Color('#050712');
      this.scene.fog = new THREE.FogExp2('#050712', 0.018);

      const trussMat = new THREE.MeshStandardMaterial({
        color: '#0e1322',
        roughness: 0.55,
        metalness: 0.65,
      });
      const cyanBarMat = new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        transparent: true,
        opacity: 0.36,
      });
      const magentaBarMat = new THREE.MeshBasicMaterial({
        color: '#ec4899',
        transparent: true,
        opacity: 0.36,
      });
      this.activeWorldNeonMats.push(cyanBarMat, magentaBarMat);

      // Floor perimeter light rails flanking the table
      const leftFloorRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.025, 11.5), cyanBarMat);
      leftFloorRail.position.set(-7.6, -1.62, 0);
      const rightFloorRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.025, 11.5),
        magentaBarMat
      );
      rightFloorRail.position.set(7.6, -1.62, 0);
      this.worldPropsGroup.add(leftFloorRail, rightFloorRail);

      // Subtle architectural neon columns & arcade horizon strip behind the table (desktop only)
      for (const side of [-1, 1] as const) {
        const colMat = side < 0 ? cyanBarMat : magentaBarMat;
        for (const zPos of [-5.8, -2.2, 2.2]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.28), trussMat);
          pillar.position.set(side * 9.8, 0.55, zPos);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.6, 0.04), colMat);
          strip.position.set(side * 9.64, 0.45, zPos);
          this.worldPropsGroup.add(pillar, strip);
        }
      }
      const backHeaderLeft = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.05, 0.05), cyanBarMat);
      backHeaderLeft.position.set(-4.2, 2.2, -7.2);
      const backHeaderRight = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.05, 0.05),
        magentaBarMat
      );
      backHeaderRight.position.set(4.2, 2.2, -7.2);
      this.worldPropsGroup.add(backHeaderLeft, backHeaderRight);
    } else {
      // Classic Championship Billiard Lounge: subtle warm brass floor inlay border
      this.scene.background = new THREE.Color('#0a090b');
      this.scene.fog = new THREE.FogExp2('#0a090b', 0.021);
      const borderMat = new THREE.MeshStandardMaterial({
        color: '#b45309',
        roughness: 0.35,
        metalness: 0.78,
      });
      const frame = new THREE.Mesh(new THREE.RingGeometry(7.6, 7.68, 4), borderMat);
      frame.rotation.x = -Math.PI * 0.5;
      frame.rotation.z = Math.PI * 0.25;
      frame.position.y = -1.62;
      this.worldPropsGroup.add(frame);
    }
  }

  private clearGroup(group: THREE.Group): void {
    const disposedMats = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (
          mesh.geometry &&
          mesh.geometry !== this.ballGeo &&
          mesh.geometry !== this.ballShadowGeo &&
          mesh.geometry !== this.aimBeamGeo
        ) {
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (disposedMats.has(m)) return;
            disposedMats.add(m);
            const sm = m as THREE.MeshStandardMaterial;
            if (sm.map && !disposedTex.has(sm.map)) {
              disposedTex.add(sm.map);
              sm.map.dispose();
            }
            m.dispose();
          });
        }
      });
    }
  }

  private stageSignature(
    stage: StageDefinition,
    visualStyle: TableVisualStyle,
    baizeId: TableBaizePresetId
  ): string {
    return `${stage.stageId}|${stage.title}|${stage.mode}|${visualStyle}|${baizeId}|${stage.golfMeta?.seed ?? ''}|${stage.golfMeta?.letter ?? ''}|${stage.theme.felt}|${stage.theme.rail}|${stage.playablePolygons.length}|${stage.pockets.length}|${stage.mechanics.length}`;
  }

  private rebuildTableGeometry(snap: RenderSnapshot): void {
    const { stage, compiled } = snap;
    const isNeon = snap.tableVisualStyle !== 'classic_club';
    const baize = resolveTableBaize(snap.tableBaizeId, stage.theme.felt);
    this.clearGroup(this.tableGroup);
    this.activeNeonLedMat = null;
    this.activeLegStripMats = [];
    this.bumper3Ds = [];
    this.portal3Ds = [];
    this.breakable3Ds = [];
    this.mover3Ds = [];
    this.gate3Ds = [];
    this.targetFlagGroup = null;
    this.targetCupLogical = null;
    this.flagLiftT = 0;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const feltTex = createFeltTexture(baize.felt, baize.weaveTint, isNeon, maxAniso);
    const railTex = createRailTexture(isNeon ? '#3d271c' : stage.theme.rail, isNeon, maxAniso);

    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      roughness: 0.86,
      metalness: 0.03,
    });

    const railMat = new THREE.MeshStandardMaterial({
      map: railTex,
      roughness: isNeon ? 0.26 : 0.36,
      metalness: isNeon ? 0.14 : 0.18,
    });

    const carbonTrackMat = new THREE.MeshStandardMaterial({
      color: '#111622',
      roughness: 0.22,
      metalness: 0.72,
    });

    const cushionMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(baize.felt).multiplyScalar(1.24),
      roughness: 0.72,
      metalness: 0.04,
    });

    const accentMetalMat = new THREE.MeshStandardMaterial({
      color: isNeon ? '#e2b866' : stage.theme.accent,
      roughness: 0.18,
      metalness: 0.94,
    });

    const neonLedMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    });
    this.activeNeonLedMat = neonLedMat;

    const cabinetMat = new THREE.MeshStandardMaterial({
      color: isNeon ? '#1a1210' : '#121624',
      roughness: 0.44,
      metalness: 0.28,
    });

    // 1. Extrude Playable Felt Surfaces (supports arbitrary non-convex polygons & CW holes!)
    for (const outer of compiled.outerPolygons) {
      if (outer.length < 3) continue;
      // Note: When rotating shape by +PI/2 around X, shape (x, y) maps to world (x, 0, -y),
      // so we pass (toWorldX(vx), -toWorldZ(vy)) to match world (x, z) identically!
      const shape = new THREE.Shape();
      outer.forEach(([vx, vy], i) => {
        const sx = toWorldX(vx);
        const sy = -toWorldZ(vy);
        if (i === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      // Attach any interior CW island holes that lie inside this outer polygon
      for (const hole of compiled.holePolygons) {
        if (hole.length < 3) continue;
        if (!pointInPolygon(hole[0][0], hole[0][1], outer)) continue;
        const path = new THREE.Path();
        hole.forEach(([hx, hy], i) => {
          const sx = toWorldX(hx);
          const sy = -toWorldZ(hy);
          if (i === 0) path.moveTo(sx, sy);
          else path.lineTo(sx, sy);
        });
        path.closePath();
        shape.holes.push(path);
      }

      const feltGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.16,
        bevelEnabled: false,
      });
      feltGeo.rotateX(-Math.PI * 0.5);
      const feltMesh = new THREE.Mesh(feltGeo, feltMat);
      feltMesh.position.y = -0.16;
      feltMesh.receiveShadow = !this.isSoftwareGl;
      this.tableGroup.add(feltMesh);

      // Under-table dark slate cabinet skirt
      const skirtGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.52,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.12,
        bevelSegments: 2,
      });
      skirtGeo.rotateX(-Math.PI * 0.5);
      const skirtMesh = new THREE.Mesh(skirtGeo, cabinetMat);
      skirtMesh.position.y = -0.72;
      this.tableGroup.add(skirtMesh);
    }

    // 2. Interior CW Island Raised Blocks (inset cleanly behind smooth curved cushions & neon LEDs)
    for (const hole of compiled.holePolygons) {
      if (hole.length < 3) continue;
      let hMinX = Infinity;
      let hMaxX = -Infinity;
      let hMinY = Infinity;
      let hMaxY = -Infinity;
      for (const [hx, hy] of hole) {
        if (hx < hMinX) hMinX = hx;
        if (hx > hMaxX) hMaxX = hx;
        if (hy < hMinY) hMinY = hy;
        if (hy > hMaxY) hMaxY = hy;
      }
      const minSpanLogical = Math.min(hMaxX - hMinX, hMaxY - hMinY);
      const insetLogical = Math.min(0.064 / WORLD_SCALE, Math.max(0, minSpanLogical * 0.22));
      const hn = hole.length;
      const hShape = new THREE.Shape();
      for (let i = 0; i < hn; i += 1) {
        const prev = hole[(i - 1 + hn) % hn];
        const curr = hole[i];
        const next = hole[(i + 1) % hn];
        const e1x = curr[0] - prev[0];
        const e1y = curr[1] - prev[1];
        const l1 = Math.max(1e-4, Math.hypot(e1x, e1y));
        const e2x = next[0] - curr[0];
        const e2y = next[1] - curr[1];
        const l2 = Math.max(1e-4, Math.hypot(e2x, e2y));
        // Outward-into-island unit normals for CW hole polygon: (dy/l, -dx/l)
        const n1x = e1y / l1;
        const n1y = -e1x / l1;
        const n2x = e2y / l2;
        const n2y = -e2x / l2;
        let mx = n1x + n2x;
        let my = n1y + n2y;
        const ml = Math.hypot(mx, my);
        let ox = n2x;
        let oy = n2y;
        if (ml > 1e-4) {
          mx /= ml;
          my /= ml;
          const denom = Math.max(0.55, mx * n2x + my * n2y);
          const scale = Math.min(1.65, 1 / denom);
          ox = mx * scale;
          oy = my * scale;
        }
        const px = curr[0] + ox * insetLogical;
        const py = curr[1] + oy * insetLogical;
        const sx = toWorldX(px);
        const sy = -toWorldZ(py);
        if (i === 0) hShape.moveTo(sx, sy);
        else hShape.lineTo(sx, sy);
      }
      hShape.closePath();
      const islandGeo = new THREE.ExtrudeGeometry(hShape, {
        depth: 0.265,
        bevelEnabled: false,
      });
      islandGeo.rotateX(-Math.PI * 0.5);
      const islandMesh = new THREE.Mesh(islandGeo, railMat);
      islandMesh.position.y = 0.0;
      islandMesh.castShadow = !this.isSoftwareGl;
      islandMesh.receiveShadow = !this.isSoftwareGl;
      this.tableGroup.add(islandMesh);
    }

    // 2b. GAMEPAD Neon Etched Felt Crest & Pocket Golf Tee Marker
    const boundsCenterX = (compiled.bounds.minX + compiled.bounds.maxX) * 0.5;
    const boundsCenterY = (compiled.bounds.minY + compiled.bounds.maxY) * 0.5;
    if (isNeon && pointInPlayableTable(boundsCenterX, boundsCenterY, compiled)) {
      const span = Math.min(
        compiled.bounds.maxX - compiled.bounds.minX,
        compiled.bounds.maxY - compiled.bounds.minY
      );
      const crestSize = Math.max(1.1, Math.min(2.6, span * WORLD_SCALE * 0.48));
      const crestMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(crestSize, crestSize),
        new THREE.MeshBasicMaterial({
          map: createFeltCrestTexture(),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      crestMesh.rotation.x = -Math.PI * 0.5;
      crestMesh.position.set(toWorldX(boundsCenterX), 0.005, toWorldZ(boundsCenterY));
      this.tableGroup.add(crestMesh);
    }

    if (stage.mode === 'pocket_golf') {
      const tee = stage.balls.find((b) => b.num === 0);
      if (tee) {
        const teeRing = new THREE.Mesh(
          new THREE.RingGeometry(BALL_R_3D * 1.15, BALL_R_3D * 1.45, 28),
          new THREE.MeshBasicMaterial({
            color: '#00f0ff',
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
          })
        );
        teeRing.rotation.x = -Math.PI * 0.5;
        teeRing.position.set(toWorldX(tee.x), 0.008, toWorldZ(tee.y));
        this.tableGroup.add(teeRing);
      }
    }

    // 3. Seamless Continuous Extruded Curved/Mitered Rails, Cushions & Neon LED Strips
    const railThickness = 0.28;
    const railHeight = 0.27;
    const chains = buildCushionChains(compiled.segments);
    const neonBounds = { minX: compiled.bounds.minX, maxX: compiled.bounds.maxX };

    for (const chain of chains) {
      // 3a. Continuous smooth rubber cushion nose flush against felt
      const cushGeo = buildMiteredRibbonGeometry(chain, 0.0, 0.072, 0.0, 0.175);
      if (cushGeo) {
        const cushMesh = new THREE.Mesh(cushGeo, cushionMat);
        cushMesh.castShadow = !this.isSoftwareGl;
        cushMesh.receiveShadow = !this.isSoftwareGl;
        this.tableGroup.add(cushMesh);
      }

      // 3b. Sleek crisp GAMEPAD Neon inner cushion LED inlay (clean thin embedded line)
      if (isNeon) {
        const innerLedGeo = buildMiteredRibbonGeometry(
          chain,
          0.010,
          0.036,
          0.175,
          0.198,
          neonBounds
        );
        if (innerLedGeo) {
          this.tableGroup.add(new THREE.Mesh(innerLedGeo, neonLedMat));
        }
      }

      if (!chain.isIsland) {
        // 3c. Continuous mitered outer walnut rail casing (zero gaps on circular arcs!)
        const casingGeo = buildMiteredRibbonGeometry(
          chain,
          0.068,
          0.068 + railThickness,
          -0.02,
          railHeight
        );
        if (casingGeo) {
          const casingMesh = new THREE.Mesh(casingGeo, railMat);
          casingMesh.castShadow = !this.isSoftwareGl;
          casingMesh.receiveShadow = !this.isSoftwareGl;
          this.tableGroup.add(casingMesh);
        }

        // 3c-track. Recessed dark anodized carbon-slate rail channel (signature GAMEPAD Neon trim)
        if (isNeon) {
          const trackGeo = buildMiteredRibbonGeometry(
            chain,
            0.068 + railThickness * 0.16,
            0.068 + railThickness * 0.48,
            railHeight - 0.002,
            railHeight + 0.014
          );
          if (trackGeo) {
            this.tableGroup.add(new THREE.Mesh(trackGeo, carbonTrackMat));
          }
        }

        // 3d. Continuous brushed champagne-gold / accent metallic top rail inlay ribbon
        const trimGeo = buildMiteredRibbonGeometry(
          chain,
          0.068 + railThickness * 0.56,
          0.068 + railThickness * 0.78,
          railHeight - 0.002,
          railHeight + 0.022
        );
        if (trimGeo) {
          this.tableGroup.add(new THREE.Mesh(trimGeo, accentMetalMat));
        }

        // 3e. Sleek continuous GAMEPAD Neon outer rail apron LED line
        if (isNeon) {
          const outerLedGeo = buildMiteredRibbonGeometry(
            chain,
            0.068 + railThickness - 0.002,
            0.068 + railThickness + 0.024,
            0.10,
            0.145,
            neonBounds
          );
          if (outerLedGeo) {
            this.tableGroup.add(new THREE.Mesh(outerLedGeo, neonLedMat));
          }
        }
      } else {
        // 3c-island. Continuous brushed-gold accent rim around top of island cap
        const islandTrimGeo = buildMiteredRibbonGeometry(
          chain,
          0.068,
          0.112,
          0.262,
          0.282
        );
        if (islandTrimGeo) {
          this.tableGroup.add(new THREE.Mesh(islandTrimGeo, accentMetalMat));
        }
      }

      // 3f. Recessed Pearl/Cyan Diamond Rail Sights on long straight outer segments
      if (!chain.isIsland) {
        for (const seg of chain.segments) {
          if (seg.length <= 135) continue;
          const count = seg.length > 340 ? 3 : 2;
          const angle = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
          const ox = -seg.nx;
          const oz = -seg.ny;
          const segMidLogicalX = (seg.x1 + seg.x2) * 0.5;
          const sightGeo = new THREE.BoxGeometry(0.052, 0.018, 0.052);
          const sightMat = isNeon
            ? new THREE.MeshStandardMaterial({
                color: '#fef3c7',
                emissive: segMidLogicalX < boundsCenterX ? '#00f0ff' : '#ec4899',
                emissiveIntensity: 0.35,
                roughness: 0.2,
                metalness: 0.5,
              })
            : new THREE.MeshStandardMaterial({
                color: '#fef3c7',
                roughness: 0.22,
                metalness: 0.35,
              });
          for (let d = 1; d <= count; d += 1) {
            const t = d / (count + 1);
            const sx = toWorldX(seg.x1 + (seg.x2 - seg.x1) * t);
            const sz = toWorldZ(seg.y1 + (seg.y2 - seg.y1) * t);
            const sight = new THREE.Mesh(sightGeo, sightMat);
            sight.position.set(
              sx + ox * (railThickness * 0.32 + 0.068),
              railHeight + 0.015,
              sz + oz * (railThickness * 0.32 + 0.068)
            );
            sight.rotation.y = -angle + Math.PI * 0.25;
            this.tableGroup.add(sight);
          }
        }
      }
    }

    // 3g. Sculpted Walnut & Brushed-Brass Pedestal Table Legs with Vertical Neon Strips
    const legMarginX = Math.max(0.75, (compiled.bounds.maxX - compiled.bounds.minX) * WORLD_SCALE * 0.34);
    const legMarginZ = Math.max(0.65, (compiled.bounds.maxY - compiled.bounds.minY) * WORLD_SCALE * 0.32);
    const centerWX = toWorldX(boundsCenterX);
    const centerWZ = toWorldZ(boundsCenterY);
    const legGeo = new THREE.BoxGeometry(0.42, 0.96, 0.42);
    const legCollarGeo = new THREE.BoxGeometry(0.50, 0.10, 0.50);
    const legStripGeo = new THREE.BoxGeometry(0.032, 0.64, 0.032);
    const cyanLegStripMat = new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false });
    const magentaLegStripMat = new THREE.MeshBasicMaterial({ color: '#ec4899', toneMapped: false });
    this.activeLegStripMats.push(
      { mat: cyanLegStripMat, baseHex: '#00f0ff' },
      { mat: magentaLegStripMat, baseHex: '#ec4899' }
    );
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const lx = centerWX + sx * legMarginX;
        const lz = centerWZ + sz * legMarginZ;
        const leg = new THREE.Mesh(legGeo, railMat);
        leg.position.set(lx, -1.16, lz);
        const topCollar = new THREE.Mesh(legCollarGeo, accentMetalMat);
        topCollar.position.set(lx, -0.72, lz);
        const footCollar = new THREE.Mesh(legCollarGeo, accentMetalMat);
        footCollar.position.set(lx, -1.59, lz);
        this.tableGroup.add(leg, topCollar, footCollar);
        if (isNeon) {
          const strip = new THREE.Mesh(
            legStripGeo,
            sx < 0 ? cyanLegStripMat : magentaLegStripMat
          );
          strip.position.set(lx + sx * 0.20, -1.16, lz + sz * 0.20);
          this.tableGroup.add(strip);
        }
      }
    }

    // 4. 3D Pockets (recessed wells + brushed-gold pocket castings + Pocket Golf Target Cup flagstick)
    for (const p of compiled.pockets) {
      const r3 = p.r * WORLD_SCALE;
      const px = toWorldX(p.x);
      const pz = toWorldZ(p.y);
      const isGolfCup = stage.mode === 'pocket_golf' && p.type === 'standard';

      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(r3 * 0.98, r3 * 0.85, 0.22, 24),
        new THREE.MeshStandardMaterial({
          color: p.type === 'hazard' ? '#2c070b' : '#03050b',
          roughness: 0.95,
        })
      );
      well.position.set(px, -0.095, pz);
      this.tableGroup.add(well);

      // Brushed brass corner pocket casting in GAMEPAD Neon
      if (isNeon && p.type === 'standard') {
        const plate = new THREE.Mesh(
          new THREE.TorusGeometry(r3 * 1.18, 0.062, 10, 28),
          new THREE.MeshStandardMaterial({
            color: '#d9a441',
            roughness: 0.24,
            metalness: 0.9,
          })
        );
        plate.rotation.x = Math.PI * 0.5;
        plate.position.set(px, 0.024, pz);
        this.tableGroup.add(plate);
      }

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(r3 * 1.04, isGolfCup ? 0.052 : 0.045, 12, 28),
        new THREE.MeshStandardMaterial({
          color: p.type === 'hazard' ? '#f43f5e' : isGolfCup ? '#34d399' : '#eab308',
          emissive: p.type === 'hazard' ? '#be123c' : isGolfCup ? '#10b981' : '#000000',
          emissiveIntensity: p.type === 'hazard' ? 0.75 : isGolfCup ? 1.15 : 0,
          roughness: 0.22,
          metalness: 0.85,
        })
      );
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(px, 0.038, pz);
      this.tableGroup.add(collar);

      // Pocket Golf Target Cup: glowing halo + sleek animated 3D flagstick & golden pennant
      if (isGolfCup) {
        this.targetCupLogical = { x: p.x, y: p.y };
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(r3 * 1.15, r3 * 1.55, 32),
          new THREE.MeshBasicMaterial({
            color: '#34d399',
            transparent: true,
            opacity: 0.52,
            side: THREE.DoubleSide,
          })
        );
        halo.rotation.x = -Math.PI * 0.5;
        halo.position.set(px, 0.012, pz);
        this.tableGroup.add(halo);

        const flagGroup = new THREE.Group();
        flagGroup.position.set(px, 0.0, pz);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.018, 1.05, 10),
          new THREE.MeshStandardMaterial({
            color: '#f8fafc',
            metalness: 0.75,
            roughness: 0.2,
          })
        );
        pole.position.y = 0.52;

        const finial = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 12, 10),
          new THREE.MeshStandardMaterial({
            color: '#fbbf24',
            emissive: '#d97706',
            emissiveIntensity: 0.5,
            metalness: 0.9,
            roughness: 0.2,
          })
        );
        finial.position.y = 1.06;

        // Triangular pennant mesh extending along +X
        const pennantShape = new THREE.Shape();
        pennantShape.moveTo(0, 0);
        pennantShape.lineTo(0.46, -0.11);
        pennantShape.lineTo(0, -0.24);
        pennantShape.closePath();
        const pennantGeo = new THREE.ShapeGeometry(pennantShape);
        const pennantMat = new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          emissive: '#f59e0b',
          emissiveIntensity: 0.55,
          roughness: 0.3,
          side: THREE.DoubleSide,
        });
        const pennant = new THREE.Mesh(pennantGeo, pennantMat);
        pennant.position.set(0.016, 1.02, 0);

        flagGroup.add(pole, finial, pennant);
        this.tableGroup.add(flagGroup);
        this.targetFlagGroup = flagGroup;
      }
    }

    // 5. Composite 3D Interactive Mechanics
    // 5a. Boost Pads
    for (const m of stage.mechanics) {
      if (m.type !== 'boost') continue;
      const bw = m.w * WORLD_SCALE;
      const bh = m.h * WORLD_SCALE;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(bw, 0.025, bh),
        new THREE.MeshStandardMaterial({
          color: '#f59e0b',
          emissive: '#d97706',
          emissiveIntensity: 0.55,
          roughness: 0.3,
          metalness: 0.4,
        })
      );
      pad.position.set(toWorldX(m.x + m.w * 0.5), 0.014, toWorldZ(m.y + m.h * 0.5));
      this.tableGroup.add(pad);

      // Directional arrow wedge on pad
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(Math.min(bw, bh) * 0.32, Math.min(bw, bh) * 0.55, 3),
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#fbbf24',
          emissiveIntensity: 0.7,
          roughness: 0.2,
        })
      );
      arrow.position.set(toWorldX(m.x + m.w * 0.5), 0.045, toWorldZ(m.y + m.h * 0.5));
      const a = Math.atan2(m.vy, m.vx);
      arrow.rotation.z = -Math.PI * 0.5;
      arrow.rotation.y = -a;
      this.tableGroup.add(arrow);
    }

    // 5b. Pinball Bumpers (3-part composite: chrome base collar, glowing LED ring, lit arcade dome)
    snap.bumpers.forEach((bmp, idx) => {
      const r3 = bmp.def.r * WORLD_SCALE;
      const group = new THREE.Group();
      group.position.set(toWorldX(bmp.def.x), 0, toWorldZ(bmp.def.y));
      const isCyanBumper = isNeon && idx % 2 === 1;
      const ledColor = isCyanBumper ? '#00f0ff' : '#f43f5e';
      const ledEmissive = isCyanBumper ? '#0284c7' : '#e11d48';

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(r3 * 0.98, r3 * 1.08, 0.16, 24),
        new THREE.MeshStandardMaterial({
          color: isNeon ? '#cbd5e1' : '#1e293b',
          roughness: isNeon ? 0.18 : 0.35,
          metalness: isNeon ? 0.92 : 0.75,
        })
      );
      base.position.y = 0.08;
      base.castShadow = !this.isSoftwareGl;

      const ringMat = new THREE.MeshStandardMaterial({
        color: ledColor,
        emissive: ledEmissive,
        emissiveIntensity: isNeon ? 1.25 : 0.8,
        roughness: 0.18,
        metalness: 0.3,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r3 * 0.95, 0.042, 12, 24), ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.16;

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(r3 * 0.74, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({
          color: isNeon ? ledColor : '#fbbf24',
          emissive: isNeon ? ledEmissive : '#000000',
          emissiveIntensity: isNeon ? 0.65 : 0,
          roughness: 0.16,
          metalness: isNeon ? 0.35 : 0.88,
        })
      );
      cap.position.y = 0.15;
      cap.castShadow = !this.isSoftwareGl;

      group.add(base, ring, cap);
      this.tableGroup.add(group);
      this.bumper3Ds.push({ group, ringMat });
    });

    // 5c. Portals (swirling plasma vortex disc + felt spill halo + levitating spinning torus)
    for (const m of stage.mechanics) {
      if (m.type !== 'portal') continue;
      const r3 = m.r * WORLD_SCALE;
      const group = new THREE.Group();
      group.position.set(toWorldX(m.x), 0.02, toWorldZ(m.y));

      const spill = new THREE.Mesh(
        new THREE.RingGeometry(r3 * 0.95, r3 * 1.65, 32),
        new THREE.MeshBasicMaterial({
          color: m.color,
          transparent: true,
          opacity: isNeon ? 0.24 : 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      spill.rotation.x = -Math.PI * 0.5;
      spill.position.y = -0.01;

      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(r3 * 0.96, 28),
        new THREE.MeshBasicMaterial({
          map: createPortalVortexTexture(m.color),
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        })
      );
      disc.rotation.x = -Math.PI * 0.5;

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r3 * 0.98, 0.038, 12, 32),
        new THREE.MeshStandardMaterial({
          color: m.color,
          emissive: m.color,
          emissiveIntensity: isNeon ? 1.45 : 1.1,
          roughness: 0.14,
          metalness: 0.6,
        })
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.04;

      group.add(spill, disc, ring);
      this.tableGroup.add(group);
      this.portal3Ds.push({ group, ring, disc });
    }

    // 5d. Breakable Ice / Crystal Blocks
    for (const br of snap.breakables) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: '#7dd3fc',
        emissive: '#0284c7',
        emissiveIntensity: 0.25,
        roughness: 0.15,
        metalness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.84,
      });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(br.def.w * WORLD_SCALE, 0.28, br.def.h * WORLD_SCALE),
        mat
      );
      mesh.position.set(toWorldX(br.def.x), 0.14, toWorldZ(br.def.y));
      mesh.castShadow = !this.isSoftwareGl;
      this.tableGroup.add(mesh);
      this.breakable3Ds.push({ mesh, mat });
    }

    // 5e. One-Way Laser Gates (twin posts + translucent laser sheet)
    for (const g of snap.gates) {
      const len = Math.hypot(g.def.x2 - g.def.x1, g.def.y2 - g.def.y1) * WORLD_SCALE;
      const angle = Math.atan2(g.def.y2 - g.def.y1, g.def.x2 - g.def.x1);
      const mx = toWorldX((g.def.x1 + g.def.x2) * 0.5);
      const mz = toWorldZ((g.def.y1 + g.def.y2) * 0.5);

      const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.28, 12);
      const postMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.25 });
      for (const [px, py] of [
        [g.def.x1, g.def.y1],
        [g.def.x2, g.def.y2],
      ]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(toWorldX(px), 0.14, toWorldZ(py));
        this.tableGroup.add(post);
      }

      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(len, 0.18, 0.024),
        new THREE.MeshStandardMaterial({
          color: '#10b981',
          emissive: '#10b981',
          emissiveIntensity: 1.1,
          transparent: true,
          opacity: 0.55,
          roughness: 0.1,
        })
      );
      beam.position.set(mx, 0.13, mz);
      beam.rotation.y = -angle;
      this.tableGroup.add(beam);
      this.gate3Ds.push(beam);
    }

    // 5f. Moving Pistons
    for (const mv of snap.movers) {
      const len = Math.hypot(mv.def.x2 - mv.def.x1, mv.def.y2 - mv.def.y1) * WORLD_SCALE;
      const angle = Math.atan2(mv.def.y2 - mv.def.y1, mv.def.x2 - mv.def.x1);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(len + 0.12, 0.22, 0.14),
        new THREE.MeshStandardMaterial({
          color: '#fb7185',
          emissive: '#9f1239',
          emissiveIntensity: 0.35,
          roughness: 0.28,
          metalness: 0.65,
        })
      );
      mesh.rotation.y = -angle;
      mesh.castShadow = !this.isSoftwareGl;
      this.tableGroup.add(mesh);
      this.mover3Ds.push(mesh);
    }

    this.builtStageKey = this.stageSignature(stage, snap.tableVisualStyle, snap.tableBaizeId);
  }

  private syncBalls(snap: RenderSnapshot): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const seen = new Set<number>();

    for (const b of snap.balls) {
      seen.add(b.num);
      let mesh = this.ballMeshes.get(b.num);
      let shadowMesh = this.ballShadowMeshes.get(b.num);
      if (!mesh) {
        let tex = this.ballTextures.get(b.num);
        if (!tex) {
          tex = createBallTexture(b.num, maxAniso);
          this.ballTextures.set(b.num, tex);
        }
        const mat = new THREE.MeshPhysicalMaterial({
          map: tex,
          roughness: 0.12,
          metalness: 0.04,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        });
        mesh = new THREE.Mesh(this.ballGeo, mat);
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = !this.isSoftwareGl;
        this.ballsGroup.add(mesh);
        this.ballMeshes.set(b.num, mesh);

        shadowMesh = new THREE.Mesh(this.ballShadowGeo, this.ballShadowMat);
        shadowMesh.rotation.x = -Math.PI * 0.5;
        shadowMesh.position.y = 0.004;
        this.ballsGroup.add(shadowMesh);
        this.ballShadowMeshes.set(b.num, shadowMesh);
      }

      if (b.pocketed && b.fallingT >= 0.99) {
        mesh.visible = false;
        if (shadowMesh) shadowMesh.visible = false;
        continue;
      }

      mesh.visible = true;
      const wx = toWorldX(b.x);
      const wz = toWorldZ(b.y);
      const dropY = b.pocketed ? BALL_R_3D - b.fallingT * 0.32 : BALL_R_3D;
      mesh.position.set(wx, dropY, wz);
      this.tempQuat.set(b.quat[0], b.quat[1], b.quat[2], b.quat[3]);
      mesh.quaternion.copy(this.tempQuat);

      if (shadowMesh) {
        shadowMesh.visible = !b.pocketed;
        shadowMesh.position.set(wx + 0.018, 0.004, wz + 0.018);
      }
    }

    for (const [num, mesh] of this.ballMeshes.entries()) {
      if (!seen.has(num)) {
        mesh.visible = false;
        const sm = this.ballShadowMeshes.get(num);
        if (sm) sm.visible = false;
      }
    }
  }

  private syncAimAndCue(snap: RenderSnapshot): void {
    // Clear previous volumetric aim beams (shared aimBeamGeo is retained)
    for (const m of this.aimMeshes) {
      this.aimGroup.remove(m);
      (m.material as THREE.Material).dispose();
    }
    this.aimMeshes = [];

    this.buildCueStick3D(snap.cueSkinId);

    const cue = snap.balls.find((b) => b.num === 0 && !b.pocketed);
    const showAim = Boolean(cue && (snap.phase === 'aiming' || snap.phase === 'ai_thinking'));
    const showStrike = !showAim && snap.strikeAnimT > 0 && Boolean(snap.strikeCuePos);

    this.cueGroup.visible = showAim || showStrike;
    if (showAim && cue) {
      const pullback = BALL_R_3D + 0.1 + snap.aimPower * 0.78;
      const cx = toWorldX(cue.x);
      const cz = toWorldZ(cue.y);
      const dirX = Math.cos(snap.aimAngle);
      const dirZ = Math.sin(snap.aimAngle);
      this.cueGroup.position.set(cx - dirX * pullback, BALL_R_3D + 0.03, cz - dirZ * pullback);
      // Cue mesh extends along -X; rotating Y by -aimAngle points +X along (cos(a), sin(a))!
      this.cueGroup.rotation.set(0, -snap.aimAngle, -0.075);
    } else if (showStrike && snap.strikeCuePos) {
      const lunge = Math.max(BALL_R_3D - 0.08, BALL_R_3D + snap.strikeAnimT * 0.26);
      const cx = toWorldX(snap.strikeCuePos.x);
      const cz = toWorldZ(snap.strikeCuePos.y);
      const dirX = Math.cos(snap.strikeAngle);
      const dirZ = Math.sin(snap.strikeAngle);
      this.cueGroup.position.set(cx - dirX * lunge, BALL_R_3D + 0.03, cz - dirZ * lunge);
      this.cueGroup.rotation.set(0, -snap.strikeAngle, -0.075);
    }

    const isNeon = snap.tableVisualStyle !== 'classic_club';
    this.aimFlareGroup.visible = false;

    if (showAim && snap.aimPreview) {
      const addLaserBeam = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        color: string,
        opacity: number,
        radius = 0.013,
        addHalo = true
      ) => {
        const wx1 = toWorldX(x1);
        const wz1 = toWorldZ(y1);
        const wx2 = toWorldX(x2);
        const wz2 = toWorldZ(y2);
        const dx = wx2 - wx1;
        const dz = wz2 - wz1;
        const len = Math.hypot(dx, dz);
        if (len < 0.015) return;

        const yPos = BALL_R_3D * 0.88;
        this.beamDir.set(dx / len, 0, dz / len);
        this.tempQuat.setFromUnitVectors(this.beamUp, this.beamDir);

        // Crisp HDR-driven neon laser beam (selectively blooms without softening balls or felt)
        const beamBoost = isNeon ? 1.0 + this.visualSettings.neonGlow * 0.72 : 1.0;
        const coreCol = new THREE.Color(color)
          .lerp(new THREE.Color('#ffffff'), isNeon ? 0.25 : 0.12)
          .multiplyScalar(beamBoost);
        const coreMat = new THREE.MeshBasicMaterial({
          color: coreCol,
          transparent: opacity < 0.99,
          opacity,
          toneMapped: !isNeon,
        });
        const coreMesh = new THREE.Mesh(this.aimBeamGeo, coreMat);
        coreMesh.position.set((wx1 + wx2) * 0.5, yPos, (wz1 + wz2) * 0.5);
        coreMesh.quaternion.copy(this.tempQuat);
        coreMesh.scale.set(radius, len, radius);
        this.aimGroup.add(coreMesh);
        this.aimMeshes.push(coreMesh);

        // Tight additive rim sheath scaled by user Glow Blur preference
        if (isNeon && addHalo && this.visualSettings.glowBlur > 0.02) {
          const haloMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: opacity * (0.1 + this.visualSettings.glowBlur * 0.26),
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          });
          const haloScale = 1.45 + this.visualSettings.glowBlur * 1.35;
          const haloMesh = new THREE.Mesh(this.aimBeamGeo, haloMat);
          haloMesh.position.copy(coreMesh.position);
          haloMesh.quaternion.copy(this.tempQuat);
          haloMesh.scale.set(radius * haloScale, len, radius * haloScale);
          this.aimGroup.add(haloMesh);
          this.aimMeshes.push(haloMesh);
        }
      };

      for (const seg of snap.aimPreview.segments) {
        const col =
          seg.kind === 'primary'
            ? isNeon
              ? '#00f0ff'
              : '#ffffff'
            : seg.kind === 'portal_out'
              ? '#38bdf8'
              : seg.kind === 'bounce1'
                ? isNeon
                  ? '#38bdf8'
                  : '#fbbf24'
                : '#a78bfa';
        addLaserBeam(
          seg.x1,
          seg.y1,
          seg.x2,
          seg.y2,
          col,
          seg.kind === 'primary' ? 0.95 : 0.78,
          seg.kind === 'primary' ? 0.0095 : 0.0075,
          true
        );
        if (isNeon && seg.kind === 'bounce1') {
          this.aimFlareGroup.visible = true;
          this.aimFlareGroup.position.set(toWorldX(seg.x1), BALL_R_3D * 0.92, toWorldZ(seg.y1));
          const baseScale = 0.8 + this.visualSettings.neonGlow * 0.42;
          const pulse = baseScale + 0.08 * Math.sin(snap.elapsed * 7);
          this.aimFlareGroup.scale.setScalar(pulse);
        }
      }

      if (snap.aimPreview.targetDeflect) {
        const td = snap.aimPreview.targetDeflect;
        const tCol =
          td.alignQuality === 'pocket'
            ? '#34d399'
            : td.alignQuality === 'hazard'
              ? '#f43f5e'
              : isNeon
                ? '#00f0ff'
                : '#38bdf8';
        addLaserBeam(td.x1, td.y1, td.x2, td.y2, tCol, 0.95, 0.0095, true);
      }
      if (snap.aimPreview.cueDeflect) {
        const cd = snap.aimPreview.cueDeflect;
        addLaserBeam(cd.x1, cd.y1, cd.x2, cd.y2, '#e2e8f0', 0.48, 0.0065, false);
      }

      if (snap.aimPreview.ghostBall) {
        const gx = toWorldX(snap.aimPreview.ghostBall.x);
        const gz = toWorldZ(snap.aimPreview.ghostBall.y);
        this.ghostBallMesh.visible = true;
        (this.ghostBallMesh.material as THREE.MeshBasicMaterial).color.set(
          isNeon ? '#00f0ff' : '#ffffff'
        );
        this.ghostBallMesh.position.set(gx, BALL_R_3D, gz);

        this.ghostRingMesh.visible = true;
        (this.ghostRingMesh.material as THREE.MeshBasicMaterial).color.set(
          isNeon ? '#00f0ff' : '#ffffff'
        );
        this.ghostRingMesh.position.set(gx, 0.022, gz);
      } else {
        this.ghostBallMesh.visible = false;
        this.ghostRingMesh.visible = false;
      }
    } else {
      this.ghostBallMesh.visible = false;
      this.ghostRingMesh.visible = false;
    }

    // Ball-in-hand indicator
    if (snap.phase === 'ball_in_hand' && snap.ballInHandPos) {
      this.ballInHandRing.visible = true;
      this.ballInHandRing.position.set(
        toWorldX(snap.ballInHandPos.x),
        0.025,
        toWorldZ(snap.ballInHandPos.y)
      );
      (this.ballInHandRing.material as THREE.MeshBasicMaterial).color.set(
        snap.ballInHandPos.valid ? '#34d399' : '#f43f5e'
      );
    } else {
      this.ballInHandRing.visible = false;
    }
  }

  private spawnCelebrationBurst3D(
    wx: number,
    wz: number,
    kind: 'win' | 'loss',
    count: number
  ): void {
    const palette = kind === 'win' ? CELEB_WIN_COLORS : CELEB_LOSS_COLORS;
    const hdrBoost = kind === 'win' ? 1.55 : 1.15;
    for (let i = 0; i < count; i += 1) {
      const idx = this.celebCursor;
      this.celebCursor = (this.celebCursor + 1) % CELEB_PARTICLE_COUNT;
      const i3 = idx * 3;
      const angle = Math.random() * Math.PI * 2;
      const radialSpeed =
        kind === 'win' ? 0.9 + Math.random() * 2.6 : 0.4 + Math.random() * 1.4;
      const upSpeed =
        kind === 'win' ? 2.6 + Math.random() * 3.1 : 0.9 + Math.random() * 1.6;
      this.celebPos[i3] = wx + (Math.random() - 0.5) * 0.25;
      this.celebPos[i3 + 1] = 0.12 + Math.random() * 0.12;
      this.celebPos[i3 + 2] = wz + (Math.random() - 0.5) * 0.25;
      this.celebVel[i3] = Math.cos(angle) * radialSpeed;
      this.celebVel[i3 + 1] = upSpeed;
      this.celebVel[i3 + 2] = Math.sin(angle) * radialSpeed;
      this.celebRot[i3] = Math.random() * Math.PI * 2;
      this.celebRot[i3 + 1] = Math.random() * Math.PI * 2;
      this.celebRot[i3 + 2] = Math.random() * Math.PI * 2;
      const maxLife = kind === 'win' ? 1.65 + Math.random() * 0.95 : 1.15 + Math.random() * 0.65;
      this.celebLife[idx] = maxLife;
      this.celebMaxLife[idx] = maxLife;
      const hex = palette[idx % palette.length];
      this.celebColor.set(hex).multiplyScalar(hdrBoost);
      this.celebInstanced.setColorAt(idx, this.celebColor);
    }
    if (this.celebInstanced.instanceColor) {
      this.celebInstanced.instanceColor.needsUpdate = true;
    }
    this.celebInstanced.visible = true;
  }

  private updateCelebrationFX(snap: RenderSnapshot, dt: number): void {
    const oc = snap.outcomeCinematic;
    const sig = oc ? `${oc.kind}|${oc.variant}|${oc.focusX.toFixed(0)}|${oc.focusY.toFixed(0)}` : '';
    if (sig !== this.lastCinematicSig) {
      this.lastCinematicSig = sig;
      if (oc) {
        const fx = toWorldX(oc.focusX);
        const fz = toWorldZ(oc.focusY);
        this.spawnCelebrationBurst3D(fx, fz, oc.kind, oc.kind === 'win' ? 52 : 42);
        this.celebWavesLeft = oc.kind === 'win' ? 4 : 0;
        this.celebWaveTimer = 0.38;
        this.celebShockwaveMesh.position.set(fx, 0.038, fz);
        (this.celebShockwaveMesh.material as THREE.MeshBasicMaterial).color
          .set(oc.kind === 'win' ? oc.accentColor : '#f43f5e')
          .multiplyScalar(1.45);
        this.celebShockwaveMesh.visible = true;
      } else {
        this.celebWavesLeft = 0;
        this.celebShockwaveMesh.visible = false;
      }
    }

    if (oc && this.celebWavesLeft > 0) {
      this.celebWaveTimer -= dt;
      if (this.celebWaveTimer <= 0) {
        this.celebWavesLeft -= 1;
        this.celebWaveTimer = 0.45;
        const b = snap.compiled.bounds;
        const rx = toWorldX(b.minX + 100 + Math.random() * Math.max(120, b.maxX - b.minX - 200));
        const rz = toWorldZ(b.minY + 80 + Math.random() * Math.max(100, b.maxY - b.minY - 160));
        this.spawnCelebrationBurst3D(rx, rz, 'win', 28);
      }
    }

    // Animate expanding neon shockwave ring
    if (oc && oc.elapsed < 1.85) {
      const p = oc.elapsed / 1.85;
      const eased = 1 - (1 - p) * (1 - p) * (1 - p);
      this.celebShockwaveMesh.visible = true;
      this.celebShockwaveMesh.scale.setScalar(1 + eased * (oc.kind === 'win' ? 14 : 9));
      (this.celebShockwaveMesh.material as THREE.MeshBasicMaterial).opacity =
        (1 - p) * (oc.kind === 'win' ? 0.72 : 0.55);
    } else {
      this.celebShockwaveMesh.visible = false;
    }

    // Update active 3D confetti / ember instances (zero GC)
    let anyAlive = false;
    const gravity = oc?.kind === 'loss' ? -1.4 : -3.9;
    const drag = Math.exp(-0.75 * dt);
    for (let i = 0; i < CELEB_PARTICLE_COUNT; i += 1) {
      const life = this.celebLife[i];
      if (life <= 0) continue;
      const nextLife = life - dt;
      this.celebLife[i] = nextLife;
      const i3 = i * 3;
      if (nextLife <= 0) {
        this.celebDummy.scale.setScalar(0);
        this.celebDummy.updateMatrix();
        this.celebInstanced.setMatrixAt(i, this.celebDummy.matrix);
        continue;
      }
      anyAlive = true;
      this.celebVel[i3] *= drag;
      this.celebVel[i3 + 2] *= drag;
      this.celebVel[i3 + 1] += gravity * dt;
      this.celebPos[i3] += this.celebVel[i3] * dt;
      this.celebPos[i3 + 1] = Math.max(0.03, this.celebPos[i3 + 1] + this.celebVel[i3 + 1] * dt);
      this.celebPos[i3 + 2] += this.celebVel[i3 + 2] * dt;
      if (this.celebPos[i3 + 1] <= 0.035 && this.celebVel[i3 + 1] < 0) {
        this.celebVel[i3 + 1] *= -0.35;
        this.celebVel[i3] *= 0.72;
        this.celebVel[i3 + 2] *= 0.72;
      }
      this.celebRot[i3] += 5.2 * dt;
      this.celebRot[i3 + 1] += 4.1 * dt;
      const frac = Math.min(1, nextLife / Math.max(0.01, this.celebMaxLife[i]));
      const sc = frac < 0.25 ? frac / 0.25 : 1;
      this.celebDummy.position.set(this.celebPos[i3], this.celebPos[i3 + 1], this.celebPos[i3 + 2]);
      this.celebDummy.rotation.set(this.celebRot[i3], this.celebRot[i3 + 1], this.celebRot[i3 + 2]);
      this.celebDummy.scale.setScalar(sc);
      this.celebDummy.updateMatrix();
      this.celebInstanced.setMatrixAt(i, this.celebDummy.matrix);
    }
    if (anyAlive || this.celebInstanced.visible) {
      this.celebInstanced.instanceMatrix.needsUpdate = true;
      if (!anyAlive) this.celebInstanced.visible = false;
    }
  }

  private updateCamera(snap: RenderSnapshot, dt: number): void {
    // Tighten framing on mobile/tablet so stage area dominates the viewport
    const compactScale = snap.compactViewport ? 0.87 : 1.0;
    const aspectScale = Math.max(1, 1.48 / Math.max(0.65, this.camera.aspect)) * compactScale;
    const oc = snap.outcomeCinematic;

    this.desiredCamUp.set(0, 1, 0);
    let dampLambda = 5.4;

    if (oc) {
      const t = oc.elapsed;
      const fx = toWorldX(oc.focusX);
      const fz = toWorldZ(oc.focusY);
      dampLambda = 2.15;

      if (oc.kind === 'win') {
        if (oc.variant === 'hero_orbit') {
          const angle = 0.55 + t * 0.42;
          const rad = (5.4 + Math.min(1.6, t * 0.42)) * aspectScale;
          const lift = Math.sin(Math.min(Math.PI * 0.5, t * 0.52));
          this.desiredCamPos.set(
            Math.cos(angle) * rad,
            (2.85 + lift * 1.95) * aspectScale,
            Math.sin(angle) * rad
          );
          const blendCenter = Math.min(1, t / 3.0);
          this.desiredCamTarget.set(
            fx * (0.48 * (1 - blendCenter)),
            0.1,
            fz * (0.48 * (1 - blendCenter))
          );
        } else if (oc.variant === 'sky_crane') {
          const ease = 1 - Math.pow(1 - Math.min(1, t / 3.4), 3);
          const angle = -0.75 + t * 0.28;
          const rad = (3.4 + ease * 4.4) * aspectScale;
          this.desiredCamPos.set(
            fx * (1 - ease * 0.75) + Math.cos(angle) * rad,
            (2.1 + ease * 6.1) * aspectScale,
            fz * (1 - ease * 0.75) + Math.sin(angle) * rad
          );
          this.desiredCamTarget.set(fx * (0.55 * (1 - ease)), 0.08, fz * (0.55 * (1 - ease)));
        } else if (oc.variant === 'dolly_pan') {
          const pan = Math.sin(t * 0.46 - 0.85);
          this.desiredCamPos.set(
            pan * 6.2 * aspectScale,
            (3.75 + Math.cos(t * 0.35) * 0.65) * aspectScale,
            6.1 * aspectScale
          );
          this.desiredCamTarget.set(fx * 0.28 + pan * 0.9, 0.1, fz * 0.25);
        } else {
          // pocket_spiral: starts intimately near the winning pocket and spirals upward
          const ease = 1 - Math.pow(1 - Math.min(1, t / 3.6), 3);
          const angle = -0.35 + t * 0.56;
          const rad = (2.15 + ease * 4.65) * aspectScale;
          this.desiredCamPos.set(
            fx * (1 - ease * 0.65) + Math.cos(angle) * rad,
            (2.4 + ease * 4.1) * aspectScale,
            fz * (1 - ease * 0.65) + Math.sin(angle) * rad
          );
          this.desiredCamTarget.set(fx * (0.72 * (1 - ease * 0.75)), 0.12, fz * (0.72 * (1 - ease * 0.75)));
        }
      } else {
        // Distinct somber camera moves for Defeat / Foul states
        if (oc.variant === 'slow_pullback') {
          const ease = 1 - Math.pow(1 - Math.min(1, t / 3.2), 2);
          this.desiredCamPos.set(
            fx * 0.25,
            (6.8 + ease * 4.8) * aspectScale,
            (4.2 + ease * 4.6) * aspectScale
          );
          this.desiredCamTarget.set(fx * 0.35, 0, fz * 0.35);
        } else if (oc.variant === 'dutch_drop') {
          const ease = 1 - Math.pow(1 - Math.min(1, t / 2.2), 3);
          const roll = ease * 0.11;
          this.desiredCamUp.set(Math.sin(roll), Math.cos(roll), 0);
          this.desiredCamPos.set(
            fx * 0.55 - 1.6 * ease,
            (4.6 - ease * 1.15) * aspectScale,
            (5.4 + ease * 1.1) * aspectScale
          );
          this.desiredCamTarget.set(fx * 0.65, 0.05, fz * 0.65);
        } else {
          // table_drift
          const drift = Math.sin(Math.min(Math.PI * 0.5, t * 0.42));
          this.desiredCamPos.set(
            (-2.4 + drift * 4.8) * aspectScale,
            5.1 * aspectScale,
            6.9 * aspectScale
          );
          this.desiredCamTarget.set(fx * 0.25, 0, fz * 0.25);
        }
      }
    } else if (this.cameraMode === 'cue') {
      const cue = snap.balls.find((b) => b.num === 0 && !b.pocketed);
      if (cue && (snap.phase === 'aiming' || snap.phase === 'ai_thinking')) {
        const cx = toWorldX(cue.x);
        const cz = toWorldZ(cue.y);
        const dx = Math.cos(snap.aimAngle);
        const dz = Math.sin(snap.aimAngle);
        this.desiredCamPos.set(cx - dx * 3.85, 2.35, cz - dz * 3.85);
        this.desiredCamTarget.set(cx + dx * 2.2, 0.1, cz + dz * 2.2);
      } else {
        // Pull smoothly up to overhead during ball motion so the full table is readable
        this.desiredCamPos.set(0, 9.6 * aspectScale, 4.8 * aspectScale);
        this.desiredCamTarget.set(0, 0, 0);
      }
    } else if (this.cameraMode === 'iso') {
      this.desiredCamPos.set(0, 7.2 * aspectScale, 7.4 * aspectScale);
      this.desiredCamTarget.set(0, -0.1, 0.25);
    } else {
      // Overhead 3D strategic view
      this.desiredCamPos.set(0, 11.4 * aspectScale, 2.1 * aspectScale);
      this.desiredCamTarget.set(0, 0, 0.1);
    }

    // Slow-Mo Legend Cam dramatic focus blend (unhurried glide)
    if (!oc && snap.slowMoFocus && snap.slowMoFocus.intensity > 0.02) {
      dampLambda = 3.1;
      const k = snap.slowMoFocus.intensity * 0.38;
      const fx = toWorldX(snap.slowMoFocus.x);
      const fz = toWorldZ(snap.slowMoFocus.y);
      this.desiredCamTarget.x += (fx - this.desiredCamTarget.x) * k;
      this.desiredCamTarget.z += (fz - this.desiredCamTarget.z) * k;
      this.desiredCamPos.multiplyScalar(1 - k * 0.24);
      this.desiredCamPos.x += fx * k * 0.42;
      this.desiredCamPos.z += fz * k * 0.42;
    }

    const alpha = 1 - Math.exp(-dampLambda * Math.min(0.05, dt));
    this.curCamPos.lerp(this.desiredCamPos, alpha);
    this.curCamTarget.lerp(this.desiredCamTarget, alpha);
    this.curCamUp.lerp(this.desiredCamUp, alpha).normalize();

    // Micro camera shake on powerful breaks & bumper hits
    const shakeAmt = snap.cameraShake * 0.018;
    const jx = shakeAmt > 0.001 ? Math.sin(snap.elapsed * 92) * shakeAmt : 0;
    const jz = shakeAmt > 0.001 ? Math.cos(snap.elapsed * 114) * shakeAmt : 0;
    this.camera.up.copy(this.curCamUp);
    this.camera.position.set(this.curCamPos.x + jx, this.curCamPos.y, this.curCamPos.z + jz);
    this.camera.lookAt(this.curCamTarget);
  }

  public render(snap: RenderSnapshot, dt: number): void {
    if (this.disposed) return;
    const isNeon = snap.tableVisualStyle !== 'classic_club';

    if (
      this.stageSignature(snap.stage, snap.tableVisualStyle, snap.tableBaizeId) !==
      this.builtStageKey
    ) {
      this.rebuildTableGeometry(snap);
    }

    this.rebuildWorldEnvironment(snap.stage.world || '', isNeon);
    this.applyVisualSettings(isNeon, snap.outcomeCinematic);
    this.updateCelebrationFX(snap, dt);
    // Hide desktop world props on compact mobile/tablet viewports for maximum stage focus
    this.worldPropsGroup.visible = !snap.compactViewport;
    if (this.worldPropsGroup.visible && this.astrolabeRings.length > 0) {
      this.astrolabeRings.forEach((ring, idx) => {
        ring.rotation.z = snap.elapsed * (idx % 2 === 0 ? 0.08 : -0.06);
      });
    }

    // Pocket Golf Target Cup animated flagstick (smoothly lifts when ball approaches cup!)
    if (this.targetFlagGroup && this.targetCupLogical) {
      let nearest = 9999;
      for (const b of snap.balls) {
        if (b.pocketed) continue;
        const d = Math.hypot(b.x - this.targetCupLogical.x, b.y - this.targetCupLogical.y);
        if (d < nearest) nearest = d;
      }
      const wantLift = nearest < 145 ? 1 : 0;
      const k = 1 - Math.exp(-8 * Math.min(0.05, dt));
      this.flagLiftT += (wantLift - this.flagLiftT) * k;
      this.targetFlagGroup.position.y = this.flagLiftT * 0.95;
      this.targetFlagGroup.rotation.y = Math.sin(snap.elapsed * 2.2) * 0.16;
    }

    // Update dynamic mechanics
    snap.bumpers.forEach((bmp, i) => {
      const b3 = this.bumper3Ds[i];
      if (!b3) return;
      const sc = 1 + bmp.flash * 0.16;
      b3.group.scale.set(sc, 1 + bmp.flash * 0.1, sc);
      b3.ringMat.emissiveIntensity = (isNeon ? 1.2 : 0.7) + bmp.flash * 1.6;
    });

    this.portal3Ds.forEach((p3) => {
      p3.ring.rotation.z = snap.elapsed * 2.4;
      p3.disc.rotation.z = -snap.elapsed * 2.6;
      p3.ring.position.y = 0.05 + 0.018 * Math.sin(snap.elapsed * 3.5);
    });

    snap.breakables.forEach((br, i) => {
      const br3 = this.breakable3Ds[i];
      if (!br3) return;
      if (br.hp <= 0) {
        br3.mesh.visible = false;
      } else {
        br3.mesh.visible = true;
        br3.mat.opacity = 0.45 + 0.42 * (br.hp / Math.max(1, br.maxHp));
        br3.mat.emissiveIntensity = 0.25 + br.hitFlash * 1.4;
      }
    });

    snap.movers.forEach((mv, i) => {
      const m3 = this.mover3Ds[i];
      if (!m3) return;
      m3.position.set(
        toWorldX((mv.x1 + mv.x2) * 0.5),
        0.11,
        toWorldZ((mv.y1 + mv.y2) * 0.5)
      );
    });

    snap.gates.forEach((g, i) => {
      const g3 = this.gate3Ds[i];
      if (!g3) return;
      const mat = g3.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.42 + g.pulse * 0.45;
    });

    this.syncBalls(snap);
    this.syncAimAndCue(snap);
    this.updateCamera(snap, dt);

    // On software WebGL, prevent queuing another frame before the previous CPU draw completes
    if (this.isSoftwareGl && this.renderBusy) return;
    const useBloom = Boolean(
      this.composer &&
        this.bloomPass &&
        !this.isSoftwareGl &&
        isNeon &&
        this.visualSettings.neonGlow > 0.01
    );
    if (useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.renderBusy = true;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            this.syncTimerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.syncTimerId = window.setTimeout(() => {
              this.renderBusy = false;
            }, 60);
          }
        };
        this.syncTimerId = window.setTimeout(poll, 5);
      } else {
        this.syncTimerId = window.setTimeout(() => {
          this.renderBusy = false;
        }, 70);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.clearTimeout(this.syncTimerId);
    this.clearGroup(this.worldPropsGroup);
    this.clearGroup(this.tableGroup);
    this.clearGroup(this.cueGroup);
    this.clearGroup(this.aimGroup);
    this.clearGroup(this.aimFlareGroup);
    for (const mesh of this.ballMeshes.values()) {
      (mesh.material as THREE.Material).dispose();
    }
    for (const tex of this.ballTextures.values()) {
      tex.dispose();
    }
    this.ballGeo.dispose();
    this.ballShadowGeo.dispose();
    this.ballShadowMat.map?.dispose();
    this.ballShadowMat.dispose();
    this.aimBeamGeo.dispose();
    this.ghostBallMesh.geometry.dispose();
    (this.ghostBallMesh.material as THREE.Material).dispose();
    this.ghostRingMesh.geometry.dispose();
    (this.ghostRingMesh.material as THREE.Material).dispose();
    this.ballInHandRing.geometry.dispose();
    (this.ballInHandRing.material as THREE.Material).dispose();
    this.floorGlowMesh.geometry.dispose();
    const fgMat = this.floorGlowMesh.material as THREE.MeshBasicMaterial;
    fgMat.map?.dispose();
    fgMat.dispose();
    this.celebInstanced.geometry.dispose();
    (this.celebInstanced.material as THREE.Material).dispose();
    this.celebShockwaveMesh.geometry.dispose();
    (this.celebShockwaveMesh.material as THREE.Material).dispose();
    this.activeNeonLedMat = null;
    this.activeLegStripMats = [];
    this.activeWorldNeonMats = [];
    this.composer?.dispose();
    this.composerRT?.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
