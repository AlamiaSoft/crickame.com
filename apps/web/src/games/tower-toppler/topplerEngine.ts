import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../arcade-pack/soundEngine';
import { splashAudio } from '../splash-buster/splashAudio';
import { PROJECTILE_SKINS, TOPPLER_LEVELS } from './topplerLevels';
import type {
  BlockColorTag,
  ProjectileSkinId,
  TopplerAimMode,
  TopplerHudSnapshot,
  TopplerLevelDef,
  TopplerPhase,
} from './topplerTypes';

export interface TopplerVictoryPayload {
  levelId: number;
  stars: number;
  score: number;
}

interface TowerBlock {
  id: number;
  lx: number;
  ly: number;
  lz: number;
  w: number;
  h: number;
  d: number;
  color: BlockColorTag;
  isWeakPoint: boolean;
  mesh: THREE.Group;
  body: CANNON.Body;
  destroyed: boolean;
}

interface ActiveShot {
  skin: ProjectileSkinId;
  mesh: THREE.Group;
  body: CANNON.Body;
  age: number;
  triggeredSpecial: boolean;
  vortexTimer: number;
}

interface DebrisParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  vrot: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

const COLOR_HEX: Record<BlockColorTag, number> = {
  crimson: 0xf43f5e,
  cyan: 0x06b6d4,
  amber: 0xf59e0b,
  violet: 0xa855f7,
  steel: 0x64748b,
};

const PEDESTAL_CENTER = new THREE.Vector3(0, 0, -7.2);
const LAUNCHER_POS = new THREE.Vector3(0, 0.85, 6.9);
const GRAVITY_Y = -16.8;
const MAX_DEBRIS = 150;

// Reusable module-scope math objects (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _rayHit = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _targetPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 7.2);
const _cImpulse = new CANNON.Vec3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TowerTopplerEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: TopplerHudSnapshot) => void;
  private onLevelClear: (payload: TopplerVictoryPayload) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private envRT: THREE.WebGLRenderTarget;

  // Scene elements
  private turntableMesh: THREE.Group;
  private targetLineGroup: THREE.Group;
  private launcherGroup: THREE.Group;
  private trajMesh: THREE.InstancedMesh;
  private debrisMesh: THREE.InstancedMesh;
  private debrisPool: DebrisParticle[] = [];
  private debrisCursor = 0;
  private shockRings: ShockRing[] = [];
  private shockGeo = new THREE.RingGeometry(0.45, 0.62, 28);

  // Physics world
  private world!: CANNON.World;
  private matDefault!: CANNON.Material;
  private matBall!: CANNON.Material;
  private turntableBody!: CANNON.Body;

  // Game state
  private phase: TopplerPhase = 'LEVEL_SELECT';
  private level: TopplerLevelDef = TOPPLER_LEVELS[0];
  private aimMode: TopplerAimMode = 'tap';
  private selectedSkin: ProjectileSkinId = 'iron';
  private blocks: TowerBlock[] = [];
  private shots: ActiveShot[] = [];
  private nextBlockId = 1;

  private towerDynamic = false;
  private turntableAngle = 0;
  private turntableY = 0;
  private spinDir = 1;
  private spinFlipTimer = 0;
  private ammoLeft = 5;
  private score = 0;
  private chainBonusCount = 0;
  private earnedStars = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Aiming
  private aimWorld = new THREE.Vector3(0, 1.8, -7.2);
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private slingshotYaw = 0;
  private slingshotPitch = 0.24;
  private slingshotPower = 0.85;
  private recoil = 0;
  private shakeTimer = 0;

  // Timers & queues
  private timeSinceShot = 99;
  private settleTimer = 0;
  private pendingExplosions: Array<{
    pos: THREE.Vector3;
    radius: number;
    strength: number;
    colorHex: number;
    matchColor?: BlockColorTag;
  }> = [];

  private frameId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private destroyed = false;
  private lastTime = 0;
  private elapsed = 0;

  constructor(
    container: HTMLElement,
    initialSkin: ProjectileSkinId,
    initialAimMode: TopplerAimMode,
    onHudUpdate: (snap: TopplerHudSnapshot) => void,
    onLevelClear: (payload: TopplerVictoryPayload) => void
  ) {
    this.container = container;
    this.selectedSkin = initialSkin;
    this.aimMode = initialAimMode;
    this.onHudUpdate = onHudUpdate;
    this.onLevelClear = onLevelClear;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.FogExp2(0x0f172a, 0.022);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, w / Math.max(1, h), 0.2, 120);
    this.camera.position.set(0, 5.4, 13.4);
    this.camera.lookAt(0, 1.8, -7.2);

    // 3-point warm/cool lighting rig
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e1b4b, 0.9);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
    key.position.set(7, 15, 8);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -10;
      key.shadow.camera.right = 10;
      key.shadow.camera.top = 10;
      key.shadow.camera.bottom = -10;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-8, 8, -12);
    this.scene.add(rim);

    // Build outdoor industrial arena floor & distant sky rings
    this.buildArenaBackdrop();

    // Composite rotating turntable pedestal
    this.turntableMesh = this.buildTurntableMesh();
    this.turntableMesh.position.copy(PEDESTAL_CENTER);
    this.scene.add(this.turntableMesh);

    // Glowing Target Line indicator ring
    this.targetLineGroup = this.buildTargetLineMesh();
    this.targetLineGroup.position.set(PEDESTAL_CENTER.x, 1.05, PEDESTAL_CENTER.z);
    this.scene.add(this.targetLineGroup);

    // Composite launcher cannon on firing pier
    this.launcherGroup = this.buildLauncherMesh();
    this.launcherGroup.position.copy(LAUNCHER_POS);
    this.scene.add(this.launcherGroup);

    // Trajectory preview dots (InstancedMesh)
    const trajGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const trajMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
    });
    this.trajMesh = new THREE.InstancedMesh(trajGeo, trajMat, 20);
    this.trajMesh.frustumCulled = false;
    this.scene.add(this.trajMesh);

    // Debris InstancedMesh pool
    const debGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const debMat = new THREE.MeshStandardMaterial({
      roughness: 0.4,
      metalness: 0.2,
    });
    this.debrisMesh = new THREE.InstancedMesh(debGeo, debMat, MAX_DEBRIS);
    this.debrisMesh.frustumCulled = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisPool.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        vrot: new THREE.Vector3(),
        scale: 0,
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0xffffff),
      });
    }
    this.scene.add(this.debrisMesh);

    this.loadLevel(TOPPLER_LEVELS[0], false);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.tick();
  }

  private buildArenaBackdrop() {
    // Extended ground plane below pedestal so blocks fall dramatically below the target line
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 42, 0.4, 36),
      new THREE.MeshStandardMaterial({
        color: 0x162033,
        roughness: 0.85,
        metalness: 0.15,
      })
    );
    floor.position.set(0, -3.2, -4);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle concentric arena ring decals on floor
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.55, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(PEDESTAL_CENTER.x, -2.96, PEDESTAL_CENTER.z);
    this.scene.add(ring);

    // Firing pier platform under launcher
    const pier = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.5, 3.6, 20),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.65,
        metalness: 0.35,
      })
    );
    pier.position.set(0, -1.65, 7.1);
    pier.receiveShadow = true;
    this.scene.add(pier);
  }

  private buildTurntableMesh(): THREE.Group {
    const group = new THREE.Group();
    // Base column grounded to floor (-3.0 to -0.3)
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.2, 2.7, 24),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.55,
        metalness: 0.45,
      })
    );
    column.position.y = -1.65;
    column.receiveShadow = true;
    group.add(column);

    // Motorized rotating deck top (flush at Y = 0)
    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 2.95, 0.36, 36),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.38,
        metalness: 0.65,
      })
    );
    platter.position.y = -0.18;
    platter.receiveShadow = true;
    group.add(platter);

    // Glowing rotation chevrons / trim ring so spin speed is visually unmistakable
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.06, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.8,
      })
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = -0.04;
    group.add(trim);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.08, 0.72),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          roughness: 0.35,
          metalness: 0.6,
        })
      );
      lug.position.set(Math.cos(a) * 2.45, -0.01, Math.sin(a) * 2.45);
      lug.rotation.y = -a + Math.PI / 2;
      group.add(lug);
    }

    return group;
  }

  private buildTargetLineMesh(): THREE.Group {
    const group = new THREE.Group();
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.04, 8, 64), lineMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    // 4 slim holographic corner indicator ticks
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.38, 0.14),
        lineMat
      );
      tick.position.set(Math.cos(a) * 3.45, 0, Math.sin(a) * 3.45);
      group.add(tick);
    }
    return group;
  }

  private buildLauncherMesh(): THREE.Group {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.78, 0.45, 16),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.7,
      })
    );
    base.position.y = -0.35;
    group.add(base);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 1.55, 18),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.3,
        metalness: 0.85,
      })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.1, -0.45);
    group.add(barrel);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.06, 10, 20),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.5,
        roughness: 0.25,
        metalness: 0.75,
      })
    );
    collar.position.set(0, 0.1, -1.18);
    group.add(collar);
    return group;
  }

  private createBlockVisual(
    w: number,
    h: number,
    d: number,
    color: BlockColorTag,
    isWeakPoint: boolean
  ): THREE.Group {
    const group = new THREE.Group();
    const hex = COLOR_HEX[color];

    // Main block hull
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: color === 'steel' ? 0.32 : 0.42,
        metalness: color === 'steel' ? 0.8 : 0.18,
        emissive: isWeakPoint ? hex : 0x000000,
        emissiveIntensity: isWeakPoint ? 0.55 : 0,
      })
    );
    body.castShadow = !this.isSoftwareGl;
    body.receiveShadow = true;
    group.add(body);

    // Beveled edge trim strip for crisp 3D read
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.02, h * 0.16, d * 1.02),
      new THREE.MeshStandardMaterial({
        color: isWeakPoint ? 0xffffff : 0x0f172a,
        roughness: 0.25,
        metalness: 0.5,
        emissive: isWeakPoint ? 0xfef08a : 0x000000,
        emissiveIntensity: isWeakPoint ? 0.7 : 0,
      })
    );
    group.add(trim);

    if (isWeakPoint) {
      // Glowing weak-point target diamond core protruding slightly on faces
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(Math.min(w, h, d) * 0.42, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          emissive: hex,
          emissiveIntensity: 1.1,
          roughness: 0.15,
          metalness: 0.2,
        })
      );
      core.position.z = d * 0.34;
      group.add(core);
    }

    return group;
  }

  private createProjectileVisual(skin: ProjectileSkinId): THREE.Group {
    const def =
      PROJECTILE_SKINS.find((s) => s.id === skin) ?? PROJECTILE_SKINS[0];
    const r = def.radius;
    const group = new THREE.Group();

    if (skin === 'iron') {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(r, 20, 16),
        new THREE.MeshStandardMaterial({
          color: 0x475569,
          roughness: 0.25,
          metalness: 0.9,
        })
      );
      group.add(ball);
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.98, 0.05, 8, 24),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          roughness: 0.3,
          metalness: 0.7,
        })
      );
      group.add(band);
    } else if (skin === 'bowling') {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(r, 24, 18),
        new THREE.MeshStandardMaterial({
          color: 0x0c4a6e,
          roughness: 0.12,
          metalness: 0.4,
        })
      );
      group.add(ball);
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.99, 0.045, 8, 28),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.5,
          roughness: 0.2,
          metalness: 0.6,
        })
      );
      group.add(stripe);
      // 3 bowling finger holes
      const holeMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
      const offsets = [
        [0, 0.12, r * 0.92],
        [-0.1, -0.05, r * 0.94],
        [0.1, -0.05, r * 0.94],
      ];
      for (const [ox, oy, oz] of offsets) {
        const hole = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), holeMat);
        hole.position.set(ox, oy, oz);
        group.add(hole);
      }
    } else if (skin === 'tnt_crate') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(r * 1.75, r * 1.75, r * 1.75),
        new THREE.MeshStandardMaterial({
          color: 0xb91c1c,
          roughness: 0.55,
          metalness: 0.15,
        })
      );
      group.add(box);
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(r * 1.82, r * 0.45, r * 1.82),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.65,
          roughness: 0.3,
        })
      );
      group.add(band);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.22, 10),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xfacc15,
          emissiveIntensity: 1.0,
        })
      );
      cap.position.y = r * 0.95;
      group.add(cap);
    } else {
      // Singularity Black Hole!
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.82, 20, 16),
        new THREE.MeshBasicMaterial({ color: 0x020617 })
      );
      group.add(core);
      const disk = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.35, 0.085, 10, 32),
        new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.92,
        })
      );
      disk.rotation.x = Math.PI * 0.42;
      group.add(disk);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.02, 0.045, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      halo.rotation.y = Math.PI * 0.3;
      group.add(halo);
    }

    return group;
  }

  private clearDynamicObjects() {
    for (const b of this.blocks) {
      this.scene.remove(b.mesh);
    }
    this.blocks = [];
    for (const s of this.shots) {
      this.scene.remove(s.mesh);
    }
    this.shots = [];
    for (const ring of this.shockRings) {
      this.scene.remove(ring.mesh);
    }
    this.shockRings = [];
  }

  private initPhysicsWorld() {
    this.world = new CANNON.World();
    this.world.gravity.set(0, GRAVITY_Y, 0);
    this.world.allowSleep = true;

    this.matDefault = new CANNON.Material('default');
    this.matBall = new CANNON.Material('ball');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matDefault, this.matDefault, {
        friction: 0.42,
        restitution: 0.14,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matBall, this.matDefault, {
        friction: 0.25,
        restitution: 0.35,
      })
    );

    // Ground floor body at Y = -3.0
    const floorBody = new CANNON.Body({
      mass: 0,
      material: this.matDefault,
      shape: new CANNON.Box(new CANNON.Vec3(35, 0.5, 35)),
    });
    floorBody.position.set(0, -3.5, -4);
    this.world.addBody(floorBody);

    // Kinematic turntable pedestal cylinder body (top flush at Y = turntableY)
    this.turntableBody = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      material: this.matDefault,
      shape: new CANNON.Cylinder(2.85, 2.95, 3.0, 20),
    });
    this.turntableBody.position.set(PEDESTAL_CENTER.x, -1.5, PEDESTAL_CENTER.z);
    this.world.addBody(this.turntableBody);
  }

  private loadLevel(def: TopplerLevelDef, enterPlay: boolean) {
    this.clearDynamicObjects();
    this.initPhysicsWorld();

    this.level = def;
    this.towerDynamic = false;
    this.turntableAngle = 0;
    this.turntableY = 0;
    this.spinDir = def.tableMotion === 'ccw' ? -1 : 1;
    this.spinFlipTimer = def.reverseSpinInterval ?? 0;
    this.turntableMesh.position.set(PEDESTAL_CENTER.x, 0, PEDESTAL_CENTER.z);
    this.turntableMesh.rotation.y = 0;
    this.ammoLeft = def.ammo;
    this.score = 0;
    this.chainBonusCount = 0;
    this.earnedStars = 0;
    this.timeSinceShot = 99;
    this.settleTimer = 0;
    this.pendingExplosions = [];

    this.targetLineGroup.position.set(
      PEDESTAL_CENTER.x,
      def.targetLineY,
      PEDESTAL_CENTER.z
    );

    for (const spec of def.blocks) {
      const mesh = this.createBlockVisual(
        spec.w,
        spec.h,
        spec.d,
        spec.color,
        Boolean(spec.isWeakPoint)
      );
      const wy = spec.ly + spec.h * 0.5;
      mesh.position.set(
        PEDESTAL_CENTER.x + spec.lx,
        wy,
        PEDESTAL_CENTER.z + spec.lz
      );
      this.scene.add(mesh);

      const mass = spec.color === 'steel' ? 4.4 : 2.1;
      const body = new CANNON.Body({
        mass,
        material: this.matDefault,
        shape: new CANNON.Box(
          new CANNON.Vec3(spec.w * 0.5, spec.h * 0.5, spec.d * 0.5)
        ),
        linearDamping: 0.08,
        angularDamping: 0.14,
      });
      body.position.set(
        PEDESTAL_CENTER.x + spec.lx,
        wy,
        PEDESTAL_CENTER.z + spec.lz
      );
      body.type = CANNON.Body.KINEMATIC;
      body.updateMassProperties();
      this.world.addBody(body);

      const blockObj: TowerBlock = {
        id: this.nextBlockId++,
        lx: spec.lx,
        ly: wy,
        lz: spec.lz,
        w: spec.w,
        h: spec.h,
        d: spec.d,
        color: spec.color,
        isWeakPoint: Boolean(spec.isWeakPoint),
        mesh,
        body,
        destroyed: false,
      };
      this.blocks.push(blockObj);
    }

    this.phase = enterPlay ? 'PLAYING' : 'LEVEL_SELECT';
    if (enterPlay) {
      this.bannerText = `Stage ${def.id}: ${def.name} · Drop all blocks below the cyan line!`;
      this.bannerTimer = 2.4;
    } else {
      this.bannerText = null;
    }
    this.emitHud();
  }

  private wakeEntireTower() {
    if (this.towerDynamic) return;
    this.towerDynamic = true;
    const omega = this.level.spinSpeed * this.spinDir;
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      b.body.type = CANNON.Body.DYNAMIC;
      b.body.mass = b.color === 'steel' ? 4.4 : 2.1;
      b.body.updateMassProperties();
      b.body.wakeUp();
      // Give each block its true tangential velocity from the rotating turntable!
      const rx = b.body.position.x - PEDESTAL_CENTER.x;
      const rz = b.body.position.z - PEDESTAL_CENTER.z;
      b.body.velocity.set(omega * rz * 0.45, 0, -omega * rx * 0.45);
    }
  }

  public previewLevel(levelId: number) {
    const def =
      TOPPLER_LEVELS.find((l) => l.id === levelId) ?? TOPPLER_LEVELS[0];
    this.loadLevel(def, false);
  }

  public startLevel(levelId: number) {
    soundEngine.unlock();
    soundEngine.startMusic();
    const def =
      TOPPLER_LEVELS.find((l) => l.id === levelId) ?? TOPPLER_LEVELS[0];
    this.loadLevel(def, true);
  }

  public setSkin(skin: ProjectileSkinId) {
    this.selectedSkin = skin;
    this.emitHud();
  }

  public setAimMode(mode: TopplerAimMode) {
    this.aimMode = mode;
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnLevelSelect() {
    this.loadLevel(this.level, false);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (this.phase === 'PLAYING' || this.phase === 'OUT_OF_AMMO') {
        this.startLevel(this.level.id);
      }
    }
  };

  private raycastAimPoint(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc, this.camera);

    // First try intersecting live tower meshes for pinpoint tap accuracy
    const meshes = this.blocks.filter((b) => !b.destroyed).map((b) => b.mesh);
    const hits = this.raycaster.intersectObjects(meshes, true);
    if (hits.length > 0) {
      this.aimWorld.copy(hits[0].point);
      return;
    }
    if (this.raycaster.ray.intersectPlane(_targetPlane, _rayHit)) {
      this.aimWorld.set(
        THREE.MathUtils.clamp(_rayHit.x, -4.5, 4.5),
        THREE.MathUtils.clamp(_rayHit.y, 0.2, 5.5),
        -7.2
      );
    }
  }

  private computeLaunchVelocity(out: THREE.Vector3): THREE.Vector3 {
    const origin = _v1.set(LAUNCHER_POS.x, LAUNCHER_POS.y + 0.1, LAUNCHER_POS.z - 1.2);
    if (this.aimMode === 'tap') {
      const dx = this.aimWorld.x - origin.x;
      const dy = this.aimWorld.y - origin.y;
      const dz = this.aimWorld.z - origin.z;
      const tFlight = 0.56; // crisp direct heavy-ball flight arc
      return out.set(
        dx / tFlight,
        (dy - 0.5 * GRAVITY_Y * tFlight * tFlight) / tFlight,
        dz / tFlight
      );
    } else {
      const speed = 20 + this.slingshotPower * 12;
      const cosP = Math.cos(this.slingshotPitch);
      return out.set(
        Math.sin(this.slingshotYaw) * cosP * speed,
        Math.sin(this.slingshotPitch) * speed,
        -Math.cos(this.slingshotYaw) * cosP * speed
      );
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING' || this.ammoLeft <= 0) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    soundEngine.unlock();

    if (this.aimMode === 'tap') {
      this.raycastAimPoint(e.clientX, e.clientY);
      this.fireProjectile();
    } else {
      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (this.aimMode === 'tap') {
      this.raycastAimPoint(e.clientX, e.clientY);
    } else if (this.isDragging) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      this.slingshotYaw = THREE.MathUtils.clamp(-dx * 0.0045, -0.55, 0.55);
      this.slingshotPitch = THREE.MathUtils.clamp(0.18 + dy * 0.0032, 0.05, 0.58);
      this.slingshotPower = THREE.MathUtils.clamp(
        0.45 + Math.hypot(dx, dy) / 260,
        0.45,
        1.15
      );
    }
  };

  private handlePointerUp = () => {
    if (!this.isDragging || this.phase !== 'PLAYING') return;
    this.isDragging = false;
    this.fireProjectile();
  };

  private fireProjectile() {
    if (this.ammoLeft <= 0) return;
    this.ammoLeft -= 1;
    this.timeSinceShot = 0;
    this.settleTimer = 0;
    this.recoil = 1;
    this.shakeTimer = 0.1;

    const skinDef =
      PROJECTILE_SKINS.find((s) => s.id === this.selectedSkin) ??
      PROJECTILE_SKINS[0];
    const mesh = this.createProjectileVisual(skinDef.id);
    const spawnPos = new THREE.Vector3(
      LAUNCHER_POS.x,
      LAUNCHER_POS.y + 0.1,
      LAUNCHER_POS.z - 1.2
    );
    mesh.position.copy(spawnPos);
    this.scene.add(mesh);

    const body = new CANNON.Body({
      mass: skinDef.mass,
      material: this.matBall,
      shape: new CANNON.Sphere(skinDef.radius),
      linearDamping: 0.02,
      angularDamping: 0.06,
    });
    body.position.set(spawnPos.x, spawnPos.y, spawnPos.z);

    const vel = this.computeLaunchVelocity(_v2);
    body.velocity.set(vel.x, vel.y, vel.z);

    const shot: ActiveShot = {
      skin: skinDef.id,
      mesh,
      body,
      age: 0,
      triggeredSpecial: false,
      vortexTimer: 0,
    };

    body.addEventListener('collide', (ev: { body: CANNON.Body }) => {
      const hitBlock = this.blocks.find(
        (b) => !b.destroyed && b.body === ev.body
      );
      if (hitBlock) {
        this.wakeEntireTower();
        splashAudio.playWoodKnock(0.85);

        if (hitBlock.isWeakPoint) {
          this.pendingExplosions.push({
            pos: new THREE.Vector3(
              hitBlock.body.position.x,
              hitBlock.body.position.y,
              hitBlock.body.position.z
            ),
            radius: 4.9,
            strength: 22,
            colorHex: COLOR_HEX[hitBlock.color],
            matchColor: hitBlock.color,
          });
        }

        if (!shot.triggeredSpecial && shot.skin === 'tnt_crate') {
          shot.triggeredSpecial = true;
          this.pendingExplosions.push({
            pos: new THREE.Vector3(
              body.position.x,
              body.position.y,
              body.position.z
            ),
            radius: 5.5,
            strength: 28,
            colorHex: 0xf97316,
          });
        } else if (!shot.triggeredSpecial && shot.skin === 'black_hole') {
          shot.triggeredSpecial = true;
          shot.vortexTimer = 0.85;
          body.velocity.scale(0.15, body.velocity);
          soundEngine.playMelaBell();
        }
      }
    });

    this.world.addBody(body);
    this.shots.push(shot);
    splashAudio.playCannonFire(0.85, skinDef.id === 'tnt_crate');
    this.emitHud();
  }

  private triggerExplosion(
    pos: THREE.Vector3,
    radius: number,
    strength: number,
    colorHex: number,
    matchColor?: BlockColorTag
  ) {
    this.wakeEntireTower();
    this.shakeTimer = 0.22;
    splashAudio.playTntBoom();

    // Spawn shockwave ring
    const ring = new THREE.Mesh(
      this.shockGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    ring.position.copy(pos);
    ring.lookAt(this.camera.position);
    this.scene.add(ring);
    this.shockRings.push({ mesh: ring, life: 0.45, maxLife: 0.45, maxScale: radius * 1.4 });

    let chainHits = 0;
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      const bp = _v1.set(b.body.position.x, b.body.position.y, b.body.position.z);
      const dist = bp.distanceTo(pos);

      // Color-matched blocks shatter immediately in a glorious chain reaction!
      if (matchColor && b.color === matchColor && dist < radius * 1.35) {
        b.destroyed = true;
        this.scene.remove(b.mesh);
        this.world.removeBody(b.body);
        this.spawnDebris(bp, COLOR_HEX[b.color], 14);
        chainHits += 1;
        this.score += 180;
        continue;
      }

      if (dist < radius) {
        const dir = bp.sub(pos).normalize();
        const mag = (1 - dist / radius) * strength * b.body.mass;
        _cImpulse.set(dir.x * mag, (dir.y + 0.55) * mag, dir.z * mag);
        b.body.applyImpulse(_cImpulse);
      }
    }

    if (chainHits > 0) {
      this.chainBonusCount += chainHits;
      this.bannerText = `COLOR CHAIN ×${chainHits}!`;
      this.bannerTimer = 1.6;
      this.emitHud();
    }
  }

  private spawnDebris(origin: THREE.Vector3, hex: number, count: number) {
    for (let i = 0; i < count; i++) {
      const slot = this.debrisPool[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
      slot.active = true;
      slot.pos.copy(origin);
      slot.vel.set(
        (Math.random() - 0.5) * 11,
        3 + Math.random() * 8,
        (Math.random() - 0.5) * 11
      );
      slot.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      slot.vrot.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );
      slot.scale = 0.5 + Math.random() * 0.7;
      slot.life = 1.1 + Math.random() * 0.6;
      slot.maxLife = slot.life;
      slot.color.setHex(hex);
    }
  }

  private countBlocksAboveLine(): number {
    let count = 0;
    const lineY = this.level.targetLineY + this.turntableY;
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      if (b.body.position.y >= lineY) {
        count += 1;
      }
    }
    return count;
  }

  private step(dt: number) {
    this.elapsed += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Table Motion System: cw | ccw | still | vertical_bob | reverse_spin | bob_and_spin
    const motion = this.level.tableMotion;
    if (motion === 'reverse_spin' || this.level.reverseSpinInterval) {
      const interval = this.level.reverseSpinInterval ?? 3.5;
      this.spinFlipTimer -= dt;
      if (this.spinFlipTimer <= 0) {
        this.spinDir *= -1;
        this.spinFlipTimer = interval;
      }
    }

    const canSpin = motion !== 'still' && motion !== 'vertical_bob';
    const omega = canSpin ? this.level.spinSpeed * this.spinDir : 0;
    const dTheta = omega * dt;
    this.turntableAngle += dTheta;

    const canBob = motion === 'vertical_bob' || motion === 'bob_and_spin';
    const nextY = canBob
      ? Math.sin(this.elapsed * (this.level.bobSpeed ?? 1.45)) *
        (this.level.bobAmplitude ?? 0.65)
      : 0;
    const dY = nextY - this.turntableY;
    this.turntableY = nextY;

    // Sync visual turntable, target ring & kinematic physics cylinder
    this.turntableMesh.rotation.y = this.turntableAngle;
    this.turntableMesh.position.y = this.turntableY;
    this.targetLineGroup.position.y = this.level.targetLineY + this.turntableY;

    this.turntableBody.position.set(
      PEDESTAL_CENTER.x,
      -1.5 + this.turntableY,
      PEDESTAL_CENTER.z
    );
    this.turntableBody.quaternion.setFromAxisAngle(
      new CANNON.Vec3(0, 1, 0),
      this.turntableAngle
    );
    this.turntableBody.angularVelocity.set(0, omega, 0);
    this.turntableBody.velocity.set(0, dt > 0 ? dY / dt : 0, 0);

    // Move blocks WITH the turntable BOTH before AND after impacts while they remain on the table!
    if (!this.towerDynamic) {
      const cosA = Math.cos(this.turntableAngle);
      const sinA = Math.sin(this.turntableAngle);
      for (const b of this.blocks) {
        if (b.destroyed) continue;
        const rx = b.lx * cosA + b.lz * sinA;
        const rz = -b.lx * sinA + b.lz * cosA;
        b.body.position.set(
          PEDESTAL_CENTER.x + rx,
          b.ly + this.turntableY,
          PEDESTAL_CENTER.z + rz
        );
        b.body.quaternion.setFromAxisAngle(
          new CANNON.Vec3(0, 1, 0),
          this.turntableAngle
        );
      }
    } else if (Math.abs(dTheta) > 1e-6 || Math.abs(dY) > 1e-6) {
      const cosD = Math.cos(dTheta);
      const sinD = Math.sin(dTheta);
      const qSpin = new CANNON.Quaternion();
      qSpin.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), dTheta);

      for (const b of this.blocks) {
        if (b.destroyed) continue;
        const rx = b.body.position.x - PEDESTAL_CENTER.x;
        const rz = b.body.position.z - PEDESTAL_CENTER.z;
        const distXZ = Math.hypot(rx, rz);

        // Only blocks still supported over the turntable ride its spin & vertical lift;
        // knocked-off blocks outside the rim fall freely!
        if (distXZ <= 3.15 && b.body.position.y >= this.turntableY - 0.12) {
          b.body.wakeUp();
          if (Math.abs(dTheta) > 1e-6) {
            const nrx = rx * cosD + rz * sinD;
            const nrz = -rx * sinD + rz * cosD;
            b.body.position.x = PEDESTAL_CENTER.x + nrx;
            b.body.position.z = PEDESTAL_CENTER.z + nrz;
            qSpin.mult(b.body.quaternion, b.body.quaternion);

            const vx = b.body.velocity.x;
            const vz = b.body.velocity.z;
            b.body.velocity.x = vx * cosD + vz * sinD;
            b.body.velocity.z = -vx * sinD + vz * cosD;
          }
          if (Math.abs(dY) > 1e-6) {
            b.body.position.y += dY;
          }
        }
      }
    }

    // Black Hole gravitational vortex pull + fling!
    for (const s of this.shots) {
      s.age += dt;
      if (s.skin === 'black_hole' && s.vortexTimer > 0) {
        s.vortexTimer = Math.max(0, s.vortexTimer - dt);
        this.wakeEntireTower();
        const center = _v1.set(s.body.position.x, s.body.position.y, s.body.position.z);
        for (const b of this.blocks) {
          if (b.destroyed) continue;
          const dir = _v2
            .set(
              center.x - b.body.position.x,
              center.y - b.body.position.y,
              center.z - b.body.position.z
            );
          const dist = Math.max(0.6, dir.length());
          if (dist < 6.5) {
            dir.normalize();
            const pull = (32 / dist) * b.body.mass * dt;
            _cImpulse.set(dir.x * pull, (dir.y + 0.25) * pull, dir.z * pull);
            b.body.applyImpulse(_cImpulse);
          }
        }
        if (s.vortexTimer === 0) {
          this.pendingExplosions.push({
            pos: center.clone(),
            radius: 6.2,
            strength: 26,
            colorHex: 0xc084fc,
          });
        }
      }
    }

    // Step physics world
    this.world.step(1 / 60, dt, 3);

    // Process deferred explosions safely outside cannon-es collide callback
    while (this.pendingExplosions.length > 0) {
      const ex = this.pendingExplosions.shift()!;
      this.triggerExplosion(ex.pos, ex.radius, ex.strength, ex.colorHex, ex.matchColor);
    }

    // Sync meshes from physics bodies
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      b.mesh.position.set(b.body.position.x, b.body.position.y, b.body.position.z);
      b.mesh.quaternion.set(
        b.body.quaternion.x,
        b.body.quaternion.y,
        b.body.quaternion.z,
        b.body.quaternion.w
      );
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.mesh.position.set(s.body.position.x, s.body.position.y, s.body.position.z);
      s.mesh.quaternion.set(
        s.body.quaternion.x,
        s.body.quaternion.y,
        s.body.quaternion.z,
        s.body.quaternion.w
      );
      if (s.age > 5.5 || s.body.position.y < -8) {
        this.scene.remove(s.mesh);
        this.world.removeBody(s.body);
        this.shots.splice(i, 1);
      }
    }

    // Update launcher orientation & trajectory preview
    const vel = this.computeLaunchVelocity(_v2);
    this.launcherGroup.lookAt(
      LAUNCHER_POS.x + vel.x,
      LAUNCHER_POS.y + vel.y * 0.4,
      LAUNCHER_POS.z + vel.z
    );
    this.launcherGroup.position.z = LAUNCHER_POS.z + this.recoil * 0.35;

    const showTraj = this.phase === 'PLAYING' && this.ammoLeft > 0;
    this.trajMesh.visible = showTraj;
    if (showTraj) {
      const ox = LAUNCHER_POS.x;
      const oy = LAUNCHER_POS.y + 0.1;
      const oz = LAUNCHER_POS.z - 1.2;
      for (let i = 0; i < 20; i++) {
        const t = (i + 1) * 0.032;
        const px = ox + vel.x * t;
        const py = oy + vel.y * t + 0.5 * GRAVITY_Y * t * t;
        const pz = oz + vel.z * t;
        const sc = 1 - i * 0.032;
        _scale.set(sc, sc, sc);
        _quat.identity();
        _mat4.compose(_v1.set(px, py, pz), _quat, _scale);
        this.trajMesh.setMatrixAt(i, _mat4);
      }
      this.trajMesh.instanceMatrix.needsUpdate = true;
    }

    // Update debris instanced mesh
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const p = this.debrisPool[i];
      if (!p.active) {
        _mat4.makeScale(0, 0, 0);
        this.debrisMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.debrisMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y += GRAVITY_Y * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.vrot.x * dt;
      p.rot.y += p.vrot.y * dt;
      p.rot.z += p.vrot.z * dt;
      const sc = p.scale * Math.min(1, p.life / (p.maxLife * 0.4));
      _quat.setFromEuler(p.rot);
      _scale.set(sc, sc, sc);
      _mat4.compose(p.pos, _quat, _scale);
      this.debrisMesh.setMatrixAt(i, _mat4);
      this.debrisMesh.setColorAt(i, p.color);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) {
      this.debrisMesh.instanceColor.needsUpdate = true;
    }

    // Update shockwave rings
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.shockRings.splice(i, 1);
      } else {
        const prog = 1 - r.life / r.maxLife;
        const sc = 0.6 + prog * r.maxScale;
        r.mesh.scale.set(sc, sc, sc);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
      }
    }

    // Subtle camera orbit on menu, steady aim view during play
    const targetCamX =
      this.phase === 'LEVEL_SELECT' ? Math.sin(this.elapsed * 0.4) * 3.8 : 0;
    const targetCamY = this.phase === 'LEVEL_SELECT' ? 4.8 : 5.4;
    const targetCamZ = this.phase === 'LEVEL_SELECT' ? 11.2 : 13.4;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 4, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 4, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 4, dt);
    if (this.shakeTimer > 0) {
      this.camera.position.x += (Math.random() - 0.5) * 0.25;
      this.camera.position.y += (Math.random() - 0.5) * 0.25;
    }
    this.camera.lookAt(0, 1.85, -7.2);

    // Check victory / out-of-ammo conditions during active play
    if (this.phase === 'PLAYING') {
      this.timeSinceShot += dt;
      const above = this.countBlocksAboveLine();
      if (above === 0) {
        this.settleTimer += dt;
        if (this.settleTimer >= 0.65) {
          this.phase = 'STAGE_CLEAR';
          const ratio = this.ammoLeft / Math.max(1, this.level.ammo);
          this.earnedStars = ratio >= 0.4 ? 3 : ratio >= 0.15 ? 2 : 1;
          this.score += 1000 + this.ammoLeft * 250;
          soundEngine.playWaveClear();
          this.onLevelClear({
            levelId: this.level.id,
            stars: this.earnedStars,
            score: this.score,
          });
          this.emitHud();
        }
      } else if (this.ammoLeft === 0 && this.timeSinceShot > 2.8) {
        this.phase = 'OUT_OF_AMMO';
        this.emitHud();
      }
    }
  }

  private emitHud() {
    const above = this.countBlocksAboveLine();
    const weakLeft = this.blocks.filter(
      (b) =>
        !b.destroyed &&
        b.isWeakPoint &&
        b.body.position.y >= this.level.targetLineY + this.turntableY
    ).length;

    this.onHudUpdate({
      phase: this.phase,
      levelId: this.level.id,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      tableMotion: this.level.tableMotion,
      tableMotionLabel: this.level.tableMotionLabel,
      hint: this.level.hint,
      aimMode: this.aimMode,
      selectedSkin: this.selectedSkin,
      ammoLeft: this.ammoLeft,
      ammoMax: this.level.ammo,
      blocksAboveLine: above,
      blocksTotal: this.blocks.length,
      weakPointsLeft: weakLeft,
      score: this.score,
      chainBonusCount: this.chainBonusCount,
      earnedStars: this.earnedStars,
      hasNextLevel: this.level.id < TOPPLER_LEVELS.length,
      bannerText: this.bannerText,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase !== 'PAUSED') {
      this.step(dt);
    }
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };
}
