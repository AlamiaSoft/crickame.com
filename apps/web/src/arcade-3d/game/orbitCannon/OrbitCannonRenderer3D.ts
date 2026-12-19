import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { computePortraitFov } from '../../../components/hud/responsive-stage';
import {
  getPlatformVisualSettings,
  subscribePlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../../services/platform-visual-settings';
import { CANNON_POS, WATER_Y } from './OrbitCannonEngine';
import {
  BlockPaletteKey,
  BlockState,
  BLOCK_COLORS,
  FloatingCallout,
  OrbitCameraPreset,
  OrbitRenderSnapshot,
} from './types';

export interface ProjectedCallout {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  sx: number;
  sy: number;
  opacity: number;
  scale: number;
}

const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _scale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const MAX_PARTICLES = 240;
const MAX_RIPPLES = 28;
const MAX_TRAIL_DOTS = 24;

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

function createRoundedBlockGeometry(w = 1, h = 1, d = 1, r = 0.08): THREE.BufferGeometry {
  const hw = w * 0.5 - r;
  const hh = h * 0.5 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.1, d - r * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
  });
  geo.center();
  return geo;
}

function createPedestalDeckTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Deep obsidian brushed-steel gradient
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, cx);
  grad.addColorStop(0, '#172235');
  grad.addColorStop(0.55, '#101828');
  grad.addColorStop(0.86, '#0b111d');
  grad.addColorStop(1, '#1d2b40');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle radial brushed rings
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1.5;
  for (let r = 34; r < cx - 12; r += 26) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Concentric neon cyan telemetry rings
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, cx * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 229, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, cx * 0.52, 0, Math.PI * 2);
  ctx.stroke();

  // Radial sector ticks so spin is unmistakably crisp
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(0, 240, 255, 0.55)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    const r0 = isMajor ? cx * 0.78 : cx * 0.83;
    const r1 = cx * 0.94;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createTargetBlockTexture(hex: number, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(hex);
  const bright = base.clone().offsetHSL(0, 0.05, 0.14);
  const dark = base.clone().multiplyScalar(0.55);

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, `#${bright.getHexString()}`);
  grad.addColorStop(0.55, `#${base.getHexString()}`);
  grad.addColorStop(1, `#${dark.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle architectural bevel frame & tech seam
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.strokeStyle = 'rgba(7, 10, 18, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 208, 208);

  // Crisp highlight bar across upper face
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(28, 32, 200, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createStoneTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#242b38';
  ctx.fillRect(0, 0, 256, 256);

  // Carved basalt mineral speckles
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 256;
    const py = Math.abs(y) * 256;
    const shade = i % 3 === 0 ? 'rgba(148,163,184,0.12)' : 'rgba(9,13,22,0.34)';
    ctx.fillStyle = shade;
    ctx.fillRect(px, py, 3 + (i % 5), 2 + (i % 4));
  }

  // Heavy dark iron-stone armor border & corner rivets
  ctx.strokeStyle = '#0f1420';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 216, 216);

  // Chiselled diagonal stone crack line
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(46, 54);
  ctx.lineTo(108, 92);
  ctx.lineTo(148, 86);
  ctx.lineTo(205, 134);
  ctx.stroke();

  // Metallic armor bolts in 4 corners
  const bolts = [
    [34, 34],
    [222, 34],
    [34, 222],
    [222, 222],
  ];
  for (const [bx, by] of bolts) {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export class OrbitCannonRenderer3D {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private disposed = false;
  private cameraPreset: OrbitCameraPreset = 'hero';
  private readonly baseFov = 44;
  private unsubscribeVisualSettings: (() => void) | null = null;

  // Lights
  private keyLight!: THREE.DirectionalLight;
  private rimLightCyan!: THREE.PointLight;
  private rimLightMagenta!: THREE.PointLight;
  private muzzleLight!: THREE.PointLight;

  // Composite Hero Groups
  private pedestalGroup!: THREE.Group;
  private pedestalDeckMesh!: THREE.Mesh;
  private pedestalRimRing!: THREE.Mesh;
  private pedestalTurbine!: THREE.Mesh;
  private pedestalBoundaryRing!: THREE.Mesh;
  private currentPedestalRadius = 4.0;

  private cannonRoot!: THREE.Group;
  private cannonYawGroup!: THREE.Group;
  private cannonBarrelGroup!: THREE.Group;
  private cannonRings: THREE.Mesh[] = [];
  private cannonChargeOrb!: THREE.Mesh;
  private cannonCoreMat!: THREE.MeshStandardMaterial;

  // Water shader uniform ref
  private waterUniforms = { uTime: { value: 0 } };

  // Aiming & Sighting
  private aimDotMeshes: THREE.Mesh[] = [];
  private laserPreviewMesh!: THREE.Mesh;
  private reticleGroup!: THREE.Group;
  private reticleOuterMat!: THREE.MeshBasicMaterial;
  private reticleChargeMesh!: THREE.Mesh;
  private reticleChargeMat!: THREE.MeshBasicMaterial;

  // Dynamic pools
  private blockGeo: THREE.BufferGeometry;
  private targetMats = new Map<BlockPaletteKey, THREE.MeshStandardMaterial>();
  private stoneMat!: THREE.MeshStandardMaterial;
  private coreMat!: THREE.MeshStandardMaterial;
  private hitFlashMat!: THREE.MeshStandardMaterial;
  private blockMeshes = new Map<number, THREE.Mesh>();
  private blocksGroup = new THREE.Group();

  private projectileMeshes = new Map<number, THREE.Group>();
  private projectilesGroup = new THREE.Group();
  private cannonBallGeo: THREE.SphereGeometry;
  private cannonBallMat: THREE.MeshStandardMaterial;
  private laserBallMat: THREE.MeshStandardMaterial;

  private laserBeamPool: THREE.Mesh[] = [];
  private ripplePool: THREE.Mesh[] = [];
  private particleInstanced!: THREE.InstancedMesh;

  // Camera state
  private camPos = new THREE.Vector3(0, 7.2, 22.8);
  private camLook = new THREE.Vector3(0, 2.5, 0);

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private aimCylinderMesh!: THREE.Mesh;

  // Track textures & disposables
  private disposableTextures: THREE.Texture[] = [];
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050914);
    this.scene.fog = new THREE.FogExp2(0x050914, 0.0145);

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.25, 220);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Mandatory studio environment reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposableTextures.push(envTex);
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Shared geometries & materials
    this.blockGeo = createRoundedBlockGeometry(2, 2, 2, 0.14);
    this.disposableGeos.push(this.blockGeo);

    (Object.keys(BLOCK_COLORS) as BlockPaletteKey[]).forEach((key) => {
      const hex = BLOCK_COLORS[key];
      const tex = createTargetBlockTexture(hex, maxAniso);
      this.disposableTextures.push(tex);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.18,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.24,
      });
      this.targetMats.set(key, mat);
      this.disposableMats.push(mat);
    });

    const stoneTex = createStoneTexture(maxAniso);
    this.disposableTextures.push(stoneTex);
    this.stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0xdbe3ee,
      roughness: 0.86,
      metalness: 0.22,
    });
    this.disposableMats.push(this.stoneMat);

    this.coreMat = new THREE.MeshStandardMaterial({
      color: 0xff5a26,
      emissive: new THREE.Color(0xff4411),
      emissiveIntensity: 1.55,
      roughness: 0.28,
      metalness: 0.4,
    });
    this.disposableMats.push(this.coreMat);

    this.hitFlashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x9beeff),
      emissiveIntensity: 1.85,
      roughness: 0.15,
    });
    this.disposableMats.push(this.hitFlashMat);

    this.cannonBallGeo = new THREE.SphereGeometry(1, 20, 16);
    this.disposableGeos.push(this.cannonBallGeo);
    this.cannonBallMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.86,
      roughness: 0.22,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.35,
    });
    this.laserBallMat = new THREE.MeshStandardMaterial({
      color: 0xe0fbff,
      emissive: new THREE.Color(0x00f0ff),
      emissiveIntensity: 2.35,
      roughness: 0.08,
      metalness: 0.1,
    });
    this.disposableMats.push(this.cannonBallMat, this.laserBallMat);

    this.setupLighting();
    this.setupOceanAndHorizon();
    this.setupPedestal(maxAniso);
    this.setupCompositeCannon();
    this.setupAimingVisuals();
    this.setupEffectPools();

    this.scene.add(this.blocksGroup);
    this.scene.add(this.projectilesGroup);

    // Invisible vertical aiming cylinder for smooth pointer raycasting
    const cylGeo = new THREE.CylinderGeometry(2.6, 2.6, 16, 24, 1, true);
    const cylMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    this.aimCylinderMesh = new THREE.Mesh(cylGeo, cylMat);
    this.aimCylinderMesh.position.set(0, 6, 0);
    this.scene.add(this.aimCylinderMesh);
    this.disposableGeos.push(cylGeo);
    this.disposableMats.push(cylMat);

    // Selective crisp HDR bloom on GPU (skipped on software WebGL)
    if (!this.isSoftwareGl) {
      const rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 4,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.26, 1.12);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyVisualSettings(getPlatformVisualSettings());
    this.unsubscribeVisualSettings = subscribePlatformVisualSettings((settings) => {
      this.applyVisualSettings(settings);
    });
  }

  private applyVisualSettings(settings: PlatformVisualSettings): void {
    if (this.disposed) return;
    const { neonGlow, glowBlur, lighting } = settings.studio;
    this.renderer.toneMappingExposure = 1.12 * (lighting / 1.06);
    if (this.bloomPass) {
      this.bloomPass.strength = 0.34 * (neonGlow / 0.42);
      this.bloomPass.radius = Math.max(0, Math.min(0.85, 0.26 + glowBlur * 0.42));
    }
  }

  public isSoftwareWebGL(): boolean {
    return this.isSoftwareGl;
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public setCameraPreset(preset: OrbitCameraPreset): void {
    this.cameraPreset = preset;
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x8bc8ff, 0x091326, 0.95);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff4e2, 2.2);
    this.keyLight.position.set(9, 17, 13);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 1024;
      this.keyLight.shadow.mapSize.height = 1024;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 48;
      const d = 10;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    const fill = new THREE.DirectionalLight(0x60a5fa, 0.72);
    fill.position.set(-12, 8, -9);
    this.scene.add(fill);

    this.rimLightCyan = new THREE.PointLight(0x00e5ff, 14, 34, 1.6);
    this.rimLightCyan.position.set(-8.5, 4.5, -5.5);
    this.scene.add(this.rimLightCyan);

    this.rimLightMagenta = new THREE.PointLight(0xf43f8e, 11, 32, 1.6);
    this.rimLightMagenta.position.set(8.5, 5.5, -4.5);
    this.scene.add(this.rimLightMagenta);

    this.muzzleLight = new THREE.PointLight(0x00f0ff, 0, 18, 1.8);
    this.muzzleLight.position.set(CANNON_POS.x, CANNON_POS.y + 0.5, CANNON_POS.z - 2.2);
    this.scene.add(this.muzzleLight);
  }

  private setupOceanAndHorizon(): void {
    // Vast circular bioluminescent obsidian ocean plane with animated PBR ripples
    const oceanGeo = new THREE.CircleGeometry(155, 64);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x07182c,
      roughness: 0.24,
      metalness: 0.62,
      emissive: new THREE.Color(0x03192e),
      emissiveIntensity: 0.55,
    });
    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           varying vec3 vOceanWorld;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float dist = length(transformed.xz);
           float w1 = sin(transformed.x * 0.28 + uTime * 1.35) * cos(transformed.z * 0.24 - uTime * 1.05);
           float w2 = sin(dist * 0.42 - uTime * 2.1) * 0.45;
           transformed.y += (w1 * 0.14 + w2 * 0.08) * smoothstep(2.0, 26.0, dist);
           vOceanWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           varying vec3 vOceanWorld;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float rDist = length(vOceanWorld.xz);
           float caustic = sin(vOceanWorld.x * 0.55 + uTime * 1.4) * sin(vOceanWorld.z * 0.55 - uTime * 1.15);
           float glowRing = smoothstep(14.0, 4.2, rDist) * 0.34;
           totalEmissiveRadiance += vec3(0.0, 0.38, 0.54) * (glowRing + max(0.0, caustic) * 0.14 * smoothstep(42.0, 6.0, rDist));`
        );
    };
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.y = WATER_Y;
    ocean.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ocean);
    this.disposableGeos.push(oceanGeo);
    this.disposableMats.push(oceanMat);

    // Distant floating neon horizon pylons & star field for rich outdoor spatial depth
    const pylonGeo = new THREE.CylinderGeometry(0.18, 0.36, 4.6, 8);
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.45,
      metalness: 0.78,
    });
    const beaconGeo = new THREE.SphereGeometry(0.28, 10, 8);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    this.disposableGeos.push(pylonGeo, beaconGeo);
    this.disposableMats.push(pylonMat, beaconMat);

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.15;
      const dist = 34 + (i % 3) * 9;
      const g = new THREE.Group();
      const body = new THREE.Mesh(pylonGeo, pylonMat);
      body.position.y = 2.0;
      const top = new THREE.Mesh(beaconGeo, beaconMat);
      top.position.y = 4.5;
      g.add(body, top);
      g.position.set(Math.cos(ang) * dist, WATER_Y, Math.sin(ang) * dist);
      this.scene.add(g);
    }

    // Subtle starry night sky dome points
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 95 + Math.random() * 35;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.55,
      transparent: true,
      opacity: 0.65,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));
    this.disposableGeos.push(starGeo);
    this.disposableMats.push(starMat);
  }

  private setupPedestal(maxAniso: number): void {
    this.pedestalGroup = new THREE.Group();
    this.scene.add(this.pedestalGroup);

    const deckTex = createPedestalDeckTexture(maxAniso);
    this.disposableTextures.push(deckTex);

    // 1. Main circular top deck (scaled dynamically by pedestalRadius)
    const deckGeo = new THREE.CylinderGeometry(1, 1.04, 0.52, 48);
    const deckTopMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.36,
      metalness: 0.68,
    });
    const deckSideMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.32,
      metalness: 0.84,
    });
    this.pedestalDeckMesh = new THREE.Mesh(deckGeo, [deckSideMat, deckTopMat, deckSideMat]);
    this.pedestalDeckMesh.position.y = -0.26;
    this.pedestalDeckMesh.receiveShadow = !this.isSoftwareGl;
    this.pedestalGroup.add(this.pedestalDeckMesh);
    this.disposableGeos.push(deckGeo);
    this.disposableMats.push(deckTopMat, deckSideMat);

    // 2. Machined glowing outer neon rim collar
    const rimGeo = new THREE.TorusGeometry(1.02, 0.036, 12, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x7df9ff,
      emissive: new THREE.Color(0x00e5ff),
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    this.pedestalRimRing = new THREE.Mesh(rimGeo, rimMat);
    this.pedestalRimRing.position.y = -0.05;
    this.pedestalGroup.add(this.pedestalRimRing);
    this.disposableGeos.push(rimGeo);
    this.disposableMats.push(rimMat);

    // 3. Lower turbine gear collar & 12 outer rim fin lugs
    const turbGeo = new THREE.CylinderGeometry(0.84, 0.72, 0.78, 24);
    const turbMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.55,
      metalness: 0.78,
    });
    this.pedestalTurbine = new THREE.Mesh(turbGeo, turbMat);
    this.pedestalTurbine.position.y = -0.88;
    this.pedestalGroup.add(this.pedestalTurbine);
    this.disposableGeos.push(turbGeo);
    this.disposableMats.push(turbMat);

    // 4. 12 glowing index blocks around pedestal lip to clearly signal rotation
    const lugGeo = new THREE.BoxGeometry(0.08, 0.14, 0.08);
    const lugMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x00f0ff),
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    this.disposableGeos.push(lugGeo);
    this.disposableMats.push(lugMat);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, lugMat);
      lug.position.set(Math.cos(a) * 1.03, -0.22, Math.sin(a) * 1.03);
      lug.rotation.y = -a;
      this.pedestalDeckMesh.add(lug);
    }

    // 5. Central support spire column descending into ocean
    const spireGeo = new THREE.CylinderGeometry(1.15, 1.45, 5.2, 24);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.5,
      metalness: 0.75,
    });
    const spire = new THREE.Mesh(spireGeo, spireMat);
    spire.position.y = -3.4;
    this.scene.add(spire);
    this.disposableGeos.push(spireGeo);
    this.disposableMats.push(spireMat);

    // 6. Waterline cyan collar ring around support spire
    const wlGeo = new THREE.TorusGeometry(1.68, 0.07, 10, 48);
    wlGeo.rotateX(Math.PI / 2);
    const wlMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: new THREE.Color(0x00e5ff),
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.75,
    });
    const wl = new THREE.Mesh(wlGeo, wlMat);
    wl.position.y = WATER_Y + 0.08;
    this.scene.add(wl);
    this.disposableGeos.push(wlGeo);
    this.disposableMats.push(wlMat);

    // 7. Subtle drop-edge halo ring just outside platform edge
    const boundGeo = new THREE.RingGeometry(1.06, 1.11, 64);
    boundGeo.rotateX(-Math.PI / 2);
    const boundMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.pedestalBoundaryRing = new THREE.Mesh(boundGeo, boundMat);
    this.pedestalBoundaryRing.position.y = -0.02;
    this.scene.add(this.pedestalBoundaryRing);
    this.disposableGeos.push(boundGeo);
    this.disposableMats.push(boundMat);

    this.applyPedestalRadius(4.0);
  }

  private applyPedestalRadius(radius: number): void {
    this.currentPedestalRadius = radius;
    this.pedestalDeckMesh.scale.set(radius, 1, radius);
    this.pedestalRimRing.scale.set(radius, 1, radius);
    this.pedestalTurbine.scale.set(radius, 1, radius);
    this.pedestalBoundaryRing.scale.set(radius, 1, radius);
  }

  private setupCompositeCannon(): void {
    // 9-part composite electromagnetic Orbit Rail-Cannon at fixed foreground anchor
    this.cannonRoot = new THREE.Group();
    this.cannonRoot.position.set(CANNON_POS.x, CANNON_POS.y, CANNON_POS.z);
    this.scene.add(this.cannonRoot);

    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x1c2536,
      metalness: 0.85,
      roughness: 0.28,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x0d1320,
      metalness: 0.72,
      roughness: 0.55,
    });
    const accentTrimMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.92,
      roughness: 0.18,
    });
    this.cannonCoreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x00e5ff),
      emissiveIntensity: 1.1,
      roughness: 0.16,
      metalness: 0.35,
    });
    this.disposableMats.push(armorMat, darkMetalMat, accentTrimMat, this.cannonCoreMat);

    // Part 1: Anchored pedestal turret base descending toward water
    const baseGeo = new THREE.CylinderGeometry(1.15, 1.55, 1.1, 24);
    const baseMesh = new THREE.Mesh(baseGeo, darkMetalMat);
    baseMesh.position.y = -1.2;
    this.cannonRoot.add(baseMesh);

    const colGeo = new THREE.CylinderGeometry(0.9, 1.2, 6.2, 16);
    const colMesh = new THREE.Mesh(colGeo, darkMetalMat);
    colMesh.position.y = -4.6;
    this.cannonRoot.add(colMesh);

    const baseRingGeo = new THREE.TorusGeometry(1.24, 0.055, 10, 36);
    baseRingGeo.rotateX(Math.PI / 2);
    const baseRing = new THREE.Mesh(baseRingGeo, this.cannonCoreMat);
    baseRing.position.y = -0.68;
    this.cannonRoot.add(baseRing);

    // Part 2: Yaw swivel turret yoke
    this.cannonYawGroup = new THREE.Group();
    this.cannonRoot.add(this.cannonYawGroup);

    const cradleGeo = new THREE.BoxGeometry(1.36, 0.52, 1.38);
    const cradle = new THREE.Mesh(cradleGeo, armorMat);
    cradle.position.y = -0.45;
    this.cannonYawGroup.add(cradle);

    // Twin hydraulic yoke side arms
    const cheekGeo = new THREE.BoxGeometry(0.22, 0.85, 0.95);
    const leftCheek = new THREE.Mesh(cheekGeo, accentTrimMat);
    leftCheek.position.set(-0.62, -0.05, 0.08);
    const rightCheek = new THREE.Mesh(cheekGeo, accentTrimMat);
    rightCheek.position.set(0.62, -0.05, 0.08);
    this.cannonYawGroup.add(leftCheek, rightCheek);

    // Part 3: Pitching recoil barrel carriage (points along -Z!)
    this.cannonBarrelGroup = new THREE.Group();
    this.cannonYawGroup.add(this.cannonBarrelGroup);

    // Heavy breech block
    const breechGeo = new THREE.BoxGeometry(0.96, 0.82, 1.32);
    const breech = new THREE.Mesh(breechGeo, armorMat);
    breech.position.set(0, 0.06, 0.25);
    this.cannonBarrelGroup.add(breech);

    // Twin electromagnetic railgun rails
    const railGeo = new THREE.BoxGeometry(0.2, 0.34, 2.35);
    const railL = new THREE.Mesh(railGeo, armorMat);
    railL.position.set(-0.36, 0.04, -1.05);
    const railR = new THREE.Mesh(railGeo, armorMat);
    railR.position.set(0.36, 0.04, -1.05);
    this.cannonBarrelGroup.add(railL, railR);

    // Glowing plasma core rail channel between the twin rails
    const coreGeo = new THREE.CylinderGeometry(0.19, 0.24, 2.25, 18);
    coreGeo.rotateX(Math.PI / 2);
    const coreTube = new THREE.Mesh(coreGeo, this.cannonCoreMat);
    coreTube.position.set(0, 0.04, -1.0);
    this.cannonBarrelGroup.add(coreTube);

    // Top sight rail & chrome shroud
    const topShroudGeo = new THREE.BoxGeometry(0.54, 0.14, 1.7);
    const topShroud = new THREE.Mesh(topShroudGeo, accentTrimMat);
    topShroud.position.set(0, 0.44, -0.58);
    this.cannonBarrelGroup.add(topShroud);

    // 3 concentric accelerator rings around muzzle
    const ringGeo = new THREE.TorusGeometry(0.42, 0.045, 10, 24);
    this.cannonRings = [];
    const ringZ = [-1.35, -1.78, -2.16];
    for (let i = 0; i < ringZ.length; i++) {
      const rMesh = new THREE.Mesh(ringGeo, this.cannonCoreMat);
      rMesh.position.set(0, 0.04, ringZ[i]);
      rMesh.scale.setScalar(1 - i * 0.1);
      this.cannonBarrelGroup.add(rMesh);
      this.cannonRings.push(rMesh);
    }

    // Charging plasma orb right inside the muzzle tips
    const chargeOrbGeo = new THREE.SphereGeometry(0.36, 16, 14);
    const chargeOrbMat = new THREE.MeshBasicMaterial({
      color: 0xb8f9ff,
      transparent: true,
      opacity: 0.9,
    });
    this.cannonChargeOrb = new THREE.Mesh(chargeOrbGeo, chargeOrbMat);
    this.cannonChargeOrb.position.set(0, 0.04, -2.35);
    this.cannonChargeOrb.visible = false;
    this.cannonBarrelGroup.add(this.cannonChargeOrb);

    this.disposableGeos.push(
      baseGeo,
      colGeo,
      baseRingGeo,
      cradleGeo,
      cheekGeo,
      breechGeo,
      railGeo,
      coreGeo,
      topShroudGeo,
      ringGeo,
      chargeOrbGeo
    );
    this.disposableMats.push(chargeOrbMat);
  }

  private setupAimingVisuals(): void {
    // Dotted trajectory preview beads
    const dotGeo = new THREE.SphereGeometry(0.085, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.72,
    });
    this.disposableGeos.push(dotGeo);
    this.disposableMats.push(dotMat);

    for (let i = 0; i < MAX_TRAIL_DOTS; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.visible = false;
      this.scene.add(dot);
      this.aimDotMeshes.push(dot);
    }

    // Piercing laser charge beam sight preview
    const beamGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 10);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.laserPreviewMesh = new THREE.Mesh(beamGeo, beamMat);
    this.laserPreviewMesh.visible = false;
    this.scene.add(this.laserPreviewMesh);
    this.disposableGeos.push(beamGeo);
    this.disposableMats.push(beamMat);

    // 3D Target Reticle ring facing cannon
    this.reticleGroup = new THREE.Group();
    const outerGeo = new THREE.RingGeometry(0.48, 0.57, 32);
    this.reticleOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const outer = new THREE.Mesh(outerGeo, this.reticleOuterMat);

    const centerGeo = new THREE.CircleGeometry(0.09, 16);
    const center = new THREE.Mesh(centerGeo, this.reticleOuterMat);

    const chargeGeo = new THREE.RingGeometry(0.64, 0.76, 36);
    this.reticleChargeMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    this.reticleChargeMesh = new THREE.Mesh(chargeGeo, this.reticleChargeMat);
    this.reticleChargeMesh.visible = false;

    this.reticleGroup.add(outer, center, this.reticleChargeMesh);
    this.reticleGroup.renderOrder = 25;
    this.scene.add(this.reticleGroup);

    this.disposableGeos.push(outerGeo, centerGeo, chargeGeo);
    this.disposableMats.push(this.reticleOuterMat, this.reticleChargeMat);
  }

  private setupEffectPools(): void {
    // Laser beam flash pool
    const lbGeo = new THREE.CylinderGeometry(0.24, 0.14, 1, 12);
    lbGeo.rotateX(Math.PI / 2);
    this.disposableGeos.push(lbGeo);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposableMats.push(mat);
      const m = new THREE.Mesh(lbGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.laserBeamPool.push(m);
    }

    // Water splash ripple pool
    const ripGeo = new THREE.RingGeometry(0.76, 1.0, 36);
    ripGeo.rotateX(-Math.PI / 2);
    this.disposableGeos.push(ripGeo);
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposableMats.push(mat);
      const m = new THREE.Mesh(ripGeo, mat);
      m.position.y = WATER_Y + 0.06;
      m.visible = false;
      this.scene.add(m);
      this.ripplePool.push(m);
    }

    // Zero-GC InstancedMesh for all sparks, stone shards, splashes, and celebration confetti
    const pGeo = new THREE.OctahedronGeometry(1, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    this.disposableGeos.push(pGeo);
    this.disposableMats.push(pMat);
    this.particleInstanced = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleInstanced);

    // Hide all instances initially
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, _color.setHex(0x00e5ff));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }
  }

  public raycastAim(clientX: number, clientY: number): { x: number; y: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. Try direct hit on active visible blocks for pinpoint targeting
    const blockHits = this.raycaster.intersectObjects(this.blocksGroup.children, false);
    for (let i = 0; i < blockHits.length; i++) {
      if (blockHits[i].object.visible) {
        const pt = blockHits[i].point;
        return { x: pt.x, y: pt.y, z: pt.z };
      }
    }

    // 2. Fallback to aiming cylinder at tower radius
    const cylHits = this.raycaster.intersectObject(this.aimCylinderMesh, false);
    if (cylHits.length > 0) {
      const pt = cylHits[0].point;
      return { x: pt.x, y: pt.y, z: pt.z };
    }

    // 3. Fallback to Z = 0 plane
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const out = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, out)) {
      return { x: out.x, y: out.y, z: out.z };
    }
    return null;
  }

  public projectCallouts(callouts: FloatingCallout[]): ProjectedCallout[] {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const result: ProjectedCallout[] = [];
    for (let i = 0; i < callouts.length; i++) {
      const c = callouts[i];
      _vec3.set(c.x, c.y, c.z).project(this.camera);
      if (_vec3.z > 1) continue;
      const sx = (_vec3.x * 0.5 + 0.5) * w;
      const sy = (-_vec3.y * 0.5 + 0.5) * h;
      const t = c.age / c.maxAge;
      const opacity = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.55) / 0.45);
      result.push({
        id: c.id,
        text: c.text,
        subtext: c.subtext,
        color: c.color,
        sx,
        sy,
        opacity,
        scale: c.scale * (t < 0.14 ? 0.78 + (t / 0.14) * 0.3 : 1.0),
      });
    }
    return result;
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = computePortraitFov(this.baseFov, aspect, 1.0, 68);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  }

  public render(snap: OrbitRenderSnapshot, dt: number): void {
    if (this.disposed) return;
    const clampedDt = Math.min(dt, 0.05);
    this.waterUniforms.uTime.value = snap.time;

    // 1. Sync pedestal rotation & radius
    if (Math.abs(snap.pedestalRadius - this.currentPedestalRadius) > 0.01) {
      this.applyPedestalRadius(snap.pedestalRadius);
    }
    this.pedestalGroup.rotation.y = -snap.pedestalAngle;
    this.pedestalTurbine.rotation.y = snap.time * 0.9;

    // 2. Sync composite Orbit Cannon orientation, recoil & laser charge glow
    this.cannonYawGroup.rotation.y = -snap.aimYaw;
    this.cannonBarrelGroup.rotation.x = snap.aimPitch;
    this.cannonBarrelGroup.position.z = snap.recoil * 0.58;

    // Pulse volatile Plasma Blast Cores so they glint visibly behind stone shields
    this.coreMat.emissiveIntensity = 1.3 + 0.95 * (0.5 + 0.5 * Math.sin(snap.time * 7.2));

    const chargePulse = snap.isCharging ? 0.5 + 0.5 * Math.sin(snap.time * 28) : 0;
    this.cannonCoreMat.emissiveIntensity =
      1.0 + snap.chargeRatio * 2.1 + snap.muzzleFlash * 1.8 + chargePulse * 0.35 + (snap.perfectCharge ? 1.1 : 0);
    this.cannonCoreMat.emissive.setHex(snap.perfectCharge ? 0xffd166 : 0x00e5ff);

    for (let i = 0; i < this.cannonRings.length; i++) {
      const spinRate = (1.2 + snap.chargeRatio * 12.0 + (snap.perfectCharge ? 6.0 : 0)) * (i % 2 === 0 ? 1 : -1);
      this.cannonRings[i].rotation.z += spinRate * clampedDt;
    }

    if (snap.isCharging && snap.chargeRatio > 0.12) {
      this.cannonChargeOrb.visible = true;
      const s = 0.25 + snap.chargeRatio * 1.15 + chargePulse * 0.14 + (snap.perfectCharge ? 0.28 : 0);
      this.cannonChargeOrb.scale.setScalar(s);
      (this.cannonChargeOrb.material as THREE.MeshBasicMaterial).color.setHex(
        snap.perfectCharge ? 0xffe57f : 0xb8f9ff
      );
    } else {
      this.cannonChargeOrb.visible = false;
    }

    this.muzzleLight.intensity =
      snap.muzzleFlash * 24 + (snap.isCharging ? snap.chargeRatio * (snap.perfectCharge ? 24 : 15) : 0);
    this.muzzleLight.color.setHex(
      snap.perfectCharge ? 0xffd166 : snap.laserReady || snap.chargeRatio > 0.25 ? 0x00f0ff : 0xffb020
    );

    // 3. Sync aiming dots / laser bore beam & target reticle
    this.updateAimingMeshes(snap);

    // 4. Sync tower blocks
    this.syncBlocks(snap.blocks);

    // 5. Sync active projectiles
    this.syncProjectiles(snap);

    // 6. Sync laser beam flashes, water ripples & instanced particles
    this.syncEffects(snap);

    // 7. Dynamic studio lighting mood & smooth camera choreography
    this.updateLightingAndCamera(snap, clampedDt);

    // 8. Draw frame
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private updateAimingMeshes(snap: OrbitRenderSnapshot): void {
    const showAim = snap.phase === 'playing';
    this.reticleGroup.visible = showAim;

    if (!showAim) {
      for (let i = 0; i < this.aimDotMeshes.length; i++) {
        this.aimDotMeshes[i].visible = false;
      }
      this.laserPreviewMesh.visible = false;
      return;
    }

    // Muzzle world origin
    _vec3.set(
      snap.aimTarget.x - CANNON_POS.x,
      snap.aimTarget.y - CANNON_POS.y,
      snap.aimTarget.z - CANNON_POS.z
    );
    const dist = _vec3.length() || 1;
    _vec3.divideScalar(dist);
    const sx = CANNON_POS.x + _vec3.x * 2.15;
    const sy = CANNON_POS.y + _vec3.y * 2.15;
    const sz = CANNON_POS.z + _vec3.z * 2.15;

    // Position 3D Reticle slightly in front of aimed point toward cannon
    this.reticleGroup.position.set(
      snap.aimTarget.x - _vec3.x * 0.55,
      snap.aimTarget.y - _vec3.y * 0.55,
      snap.aimTarget.z - _vec3.z * 0.55
    );
    this.reticleGroup.lookAt(this.camera.position);

    const isLaserMode = snap.laserReady;
    const isPerfect = snap.perfectCharge;
    this.reticleOuterMat.color.setHex(isPerfect ? 0xffd166 : isLaserMode ? 0x00f0ff : 0xffd166);

    if (snap.isCharging && snap.chargeRatio > 0.08) {
      this.reticleChargeMesh.visible = true;
      const sc = 1.45 - snap.chargeRatio * 0.52 + (isPerfect ? 0.12 * Math.sin(snap.time * 24) : 0);
      this.reticleChargeMesh.scale.setScalar(sc);
      this.reticleChargeMesh.rotation.z = snap.time * (isPerfect ? 9.5 : 4.5);
      this.reticleChargeMat.color.setHex(isPerfect ? 0xffd166 : isLaserMode ? 0x00f0ff : 0xfbbf24);
      this.reticleChargeMat.opacity = 0.4 + snap.chargeRatio * 0.6;
    } else {
      this.reticleChargeMesh.visible = false;
    }

    if (isLaserMode) {
      // Straight blazing piercing laser preview line
      for (let i = 0; i < this.aimDotMeshes.length; i++) {
        this.aimDotMeshes[i].visible = false;
      }
      const beamLen = dist + 4.5;
      this.laserPreviewMesh.visible = true;
      this.laserPreviewMesh.position.set(
        sx + _vec3.x * (beamLen * 0.5),
        sy + _vec3.y * (beamLen * 0.5),
        sz + _vec3.z * (beamLen * 0.5)
      );
      this.laserPreviewMesh.lookAt(
        sx + _vec3.x * beamLen,
        sy + _vec3.y * beamLen,
        sz + _vec3.z * beamLen
      );
      (this.laserPreviewMesh.material as THREE.MeshBasicMaterial).color.setHex(
        isPerfect ? 0xffd166 : 0x00f0ff
      );
      const thick = (isPerfect ? 1.55 : 0.8) + snap.chargeRatio * 1.1;
      this.laserPreviewMesh.scale.set(thick, thick, beamLen);
    } else {
      // Ballistic dotted arc for regular heavy cannonball
      this.laserPreviewMesh.visible = false;
      const speed = 31.5;
      const flightT = dist / speed;
      const effGrav = -23.5 * 0.42;
      const vy0 = _vec3.y * speed - 0.5 * effGrav * flightT;

      const dotCount = 14;
      for (let i = 0; i < this.aimDotMeshes.length; i++) {
        const dot = this.aimDotMeshes[i];
        if (i >= dotCount) {
          dot.visible = false;
          continue;
        }
        const frac = (i + 1) / (dotCount + 1);
        const t = frac * flightT;
        dot.visible = true;
        dot.position.set(
          sx + _vec3.x * speed * t,
          sy + vy0 * t + 0.5 * effGrav * t * t,
          sz + _vec3.z * speed * t
        );
        const pulse = 0.75 + 0.25 * Math.sin(snap.time * 8 - i * 0.6);
        dot.scale.setScalar((1 - frac * 0.35) * pulse);
      }
    }
  }

  private syncBlocks(blocks: BlockState[]): void {
    const activeIds = new Set<number>();

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.cleared) continue;
      activeIds.add(b.id);

      let mesh = this.blockMeshes.get(b.id);
      if (!mesh) {
        const mat =
          b.kind === 'stone'
            ? this.stoneMat
            : b.kind === 'core'
              ? this.coreMat
              : (this.targetMats.get(b.colorKey) ?? this.stoneMat);
        mesh = new THREE.Mesh(this.blockGeo, mat);
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = !this.isSoftwareGl;
        this.blocksGroup.add(mesh);
        this.blockMeshes.set(b.id, mesh);
      }

      mesh.visible = true;
      mesh.position.set(b.x, b.y, b.z);
      mesh.quaternion.set(b.qx, b.qy, b.qz, b.qw);
      mesh.scale.set(b.hx, b.hy, b.hz);

      const baseMat =
        b.kind === 'stone'
          ? this.stoneMat
          : b.kind === 'core'
            ? this.coreMat
            : (this.targetMats.get(b.colorKey) ?? this.stoneMat);
      mesh.material = b.hitFlash > 0.04 ? this.hitFlashMat : baseMat;
    }

    // Hide/remove cleared blocks cleanly
    for (const [id, mesh] of this.blockMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.blocksGroup.remove(mesh);
        this.blockMeshes.delete(id);
      }
    }
  }

  private syncProjectiles(snap: OrbitRenderSnapshot): void {
    const activeIds = new Set<number>();

    for (let i = 0; i < snap.projectiles.length; i++) {
      const p = snap.projectiles[i];
      if (!p.alive) continue;
      activeIds.add(p.id);

      let grp = this.projectileMeshes.get(p.id);
      if (!grp) {
        grp = new THREE.Group();
        const sphere = new THREE.Mesh(
          this.cannonBallGeo,
          p.kind === 'laser' ? this.laserBallMat : this.cannonBallMat
        );
        sphere.scale.setScalar(p.radius);
        grp.add(sphere);

        if (p.kind === 'laser') {
          const haloGeo = new THREE.TorusGeometry(p.radius * 1.45, p.overcharged ? 0.11 : 0.075, 8, 24);
          const haloMat = new THREE.MeshBasicMaterial({
            color: p.overcharged ? 0xffd166 : 0x00f0ff,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const halo = new THREE.Mesh(haloGeo, haloMat);
          grp.add(halo);
          this.disposableGeos.push(haloGeo);
          this.disposableMats.push(haloMat);
        }

        this.projectilesGroup.add(grp);
        this.projectileMeshes.set(p.id, grp);
      }

      grp.position.set(p.x, p.y, p.z);
      if (p.kind === 'laser') {
        grp.rotation.z += 0.25;
        grp.rotation.x += 0.14;
      } else {
        grp.rotation.x += 0.12;
      }
    }

    for (const [id, grp] of this.projectileMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.projectilesGroup.remove(grp);
        this.projectileMeshes.delete(id);
      }
    }
  }

  private syncEffects(snap: OrbitRenderSnapshot): void {
    // Laser beam flashes
    for (let i = 0; i < this.laserBeamPool.length; i++) {
      const mesh = this.laserBeamPool[i];
      const beam = snap.laserBeams[i];
      if (!beam) {
        mesh.visible = false;
        continue;
      }
      const t = beam.age / beam.maxAge;
      const fade = Math.max(0, 1 - t);
      _vec3.set(beam.ex - beam.sx, beam.ey - beam.sy, beam.ez - beam.sz);
      const len = _vec3.length() || 1;
      mesh.visible = true;
      mesh.position.set(
        (beam.sx + beam.ex) * 0.5,
        (beam.sy + beam.ey) * 0.5,
        (beam.sz + beam.ez) * 0.5
      );
      mesh.lookAt(beam.ex, beam.ey, beam.ez);
      const radiusScale = (beam.overcharged ? 1.0 : 0.5) + fade * (beam.overcharged ? 2.4 : 1.55);
      mesh.scale.set(radiusScale, radiusScale, len);
      const beamMat = mesh.material as THREE.MeshBasicMaterial;
      beamMat.color.setHex(beam.overcharged ? 0xffe57f : 0x7ef9ff);
      beamMat.opacity = fade * 0.92;
    }

    // Water splash ripple rings
    for (let i = 0; i < this.ripplePool.length; i++) {
      const mesh = this.ripplePool[i];
      const rip = snap.ripples[i];
      if (!rip) {
        mesh.visible = false;
        continue;
      }
      const t = rip.age / rip.maxAge;
      const r = 0.45 + Math.pow(t, 0.72) * rip.maxRadius;
      mesh.visible = true;
      mesh.position.set(rip.x, WATER_Y + 0.06, rip.z);
      mesh.scale.set(r, 1, r);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(rip.colorHex);
      mat.opacity = Math.max(0, (1 - t) * 0.85);
    }

    // Instanced particles
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = snap.particles[i];
      if (!p || !p.active) {
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
        dirty = true;
        continue;
      }
      const t = p.age / p.maxAge;
      const sc = p.size * (1 - t * 0.78);
      _vec3.set(p.x, p.y, p.z);
      _quat.setFromAxisAngle(_up, p.age * 7.5 + i);
      _scale.set(sc, p.kind === 'confetti' ? sc * 0.45 : sc, sc);
      _mat4.compose(_vec3, _quat, _scale);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, _color.setHex(p.colorHex));
      dirty = true;
    }
    if (dirty) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateLightingAndCamera(snap: OrbitRenderSnapshot, dt: number): void {
    const hCenter = Math.max(2.1, snap.towerHeight * 0.46);
    const cin = snap.outcomeCinematic;

    // Dynamic lighting celebration / defeat mood
    if (cin?.kind === 'victory') {
      const wave = Math.sin(cin.elapsed * 3.4);
      this.rimLightCyan.intensity = 18 + wave * 6;
      this.rimLightMagenta.intensity = 16 - wave * 6;
      this.keyLight.intensity = 2.4;
    } else if (cin?.kind === 'defeat') {
      const pulse = 0.5 + 0.5 * Math.sin(cin.elapsed * 2.5);
      this.rimLightCyan.intensity = 5;
      this.rimLightMagenta.intensity = 14 + pulse * 6;
      this.keyLight.intensity = 1.45;
    } else {
      this.rimLightCyan.intensity = 14;
      this.rimLightMagenta.intensity = 11;
      this.keyLight.intensity = 2.2;
    }

    // Target camera position & lookAt
    if (cin) {
      const t = cin.elapsed;
      if (cin.variant === 'orbit_crane') {
        const ang = t * 0.42;
        const rad = 17.5 + Math.sin(t * 0.6) * 2.2;
        _vec3B.set(Math.sin(ang) * rad, 6.8 + Math.min(4.0, t * 0.85), Math.cos(ang) * rad);
        _vec3C.set(0, 1.4, 0);
      } else if (cin.variant === 'splash_sweep') {
        const ang = -0.35 + t * 0.36;
        const rad = 16.5;
        _vec3B.set(Math.sin(ang) * rad, 3.6 + Math.sin(t * 0.8) * 1.4, Math.cos(ang) * rad);
        _vec3C.set(0, 0.2, 0);
      } else if (cin.variant === 'spiral_hero') {
        const ang = 0.3 + t * 0.48;
        const rad = Math.max(12.5, 20.5 - t * 1.1);
        _vec3B.set(Math.sin(ang) * rad, 9.2 - Math.min(3.0, t * 0.5), Math.cos(ang) * rad);
        _vec3C.set(0, 1.8, 0);
      } else if (cin.variant === 'defeat_pullback') {
        const pull = Math.min(8.5, t * 1.8);
        _vec3B.set(Math.sin(t * 0.22) * 3.0, 7.8 + pull * 0.35, 22.0 + pull);
        _vec3C.set(0, hCenter, 0);
      } else {
        // defeat_drift
        const ang = Math.sin(t * 0.35) * 0.45;
        _vec3B.set(Math.sin(ang) * 22.5, 6.2, Math.cos(ang) * 22.5);
        _vec3C.set(0, hCenter, 0);
      }
    } else {
      // Gameplay camera presets framed cleanly over the composite foreground cannon
      const hExtra = Math.max(0, snap.towerHeight - 4.8) * 0.55;
      if (this.cameraPreset === 'high') {
        _vec3B.set(0, 12.6 + hExtra * 0.9, 21.8 + hExtra * 0.6);
        _vec3C.set(0, hCenter * 0.72, 0);
      } else if (this.cameraPreset === 'low') {
        _vec3B.set(0, 5.1 + hExtra * 0.35, 20.6 + hExtra * 0.45);
        _vec3C.set(0, hCenter + 0.55, 0);
      } else {
        // 'hero'
        _vec3B.set(0, 7.4 + hExtra * 0.6, 22.4 + hExtra * 0.55);
        _vec3C.set(0, hCenter, 0);
      }

      // Subtle parallax nudge toward aim target so aiming feels alive
      _vec3B.x += snap.aimTarget.x * 0.28;
      _vec3B.y += (snap.aimTarget.y - hCenter) * 0.14;
    }

    const damp = cin ? 2.1 : 5.5;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _vec3B.x, damp, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _vec3B.y, damp, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _vec3B.z, damp, dt);

    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _vec3C.x, damp, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _vec3C.y, damp, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _vec3C.z, damp, dt);

    // Apply subtle impact camera shake
    const shakeAmp = snap.screenShake * 0.38;
    const sx = shakeAmp > 0.002 ? (Math.random() - 0.5) * shakeAmp : 0;
    const sy = shakeAmp > 0.002 ? (Math.random() - 0.5) * shakeAmp : 0;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribeVisualSettings?.();
    this.unsubscribeVisualSettings = null;

    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTextures) t.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
