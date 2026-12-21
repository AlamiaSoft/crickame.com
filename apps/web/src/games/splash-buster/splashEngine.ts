import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../arcade-pack/soundEngine';
import { BIOME_META, SPLASH_LEVELS, TOTAL_SPLASH_STAGES, getSplashStage } from './levelDefs';
import {
  THEME_PALETTES,
  createArenaEnvironment,
  createBlockMesh,
  createCannonRig,
  createMaterialLibrary,
  createPuzzleTable,
  markBlockCracked,
  type BuiltPuzzleTable,
  type CannonRig,
  type SplashMaterialLibrary,
} from './proceduralAssets';
import { splashAudio } from './splashAudio';
import type {
  AmmoKind,
  BlockKind,
  BlockShape,
  CameraPreset,
  SplashAimMode,
  SplashHudSnapshot,
  SplashLevelDef,
  SplashPhase,
  SplashTheme,
} from './types';

export interface SplashVictoryPayload {
  levelId: number;
  stars: number;
  score: number;
}

interface DynamicBlock {
  id: number;
  kind: BlockKind;
  isTarget: boolean;
  mesh: THREE.Object3D;
  body: CANNON.Body;
  w: number;
  h: number;
  d: number;
  hp: number;
  destroyed: boolean;
  queuedDestroy: boolean;
}

interface ActiveProjectile {
  kind: AmmoKind;
  mesh: THREE.Object3D;
  body: CANNON.Body;
  age: number;
  lowSpeedTime: number;
  prevVel: THREE.Vector3;
  detonated: boolean;
}

interface DebrisSlot {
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

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

// Module-scope reusable math helpers (zero per-frame GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _dotPos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3(0, 1.4, -7.6);
const _upVec = new THREE.Vector3(0, 1, 0);
const _ndc = new THREE.Vector2();
const _rayHit = new THREE.Vector3();
const _targetPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 7.6); // plane z = -7.6
const _cannonImpulse = new CANNON.Vec3();

const GRAVITY_Y = -16.5;
const CANNON_POS = new THREE.Vector3(0, 0.0, 7.2);
const TRAJECTORY_DOTS = 24;
const MAX_DEBRIS = 180;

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

export class SplashBusterEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: SplashHudSnapshot) => void;
  private onLevelClear: (payload: SplashVictoryPayload) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private envRT: THREE.WebGLRenderTarget;
  private mats: SplashMaterialLibrary;
  private cannonRig: CannonRig;

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;

  // Arena environment & active 3D Table
  private arenaGroup: THREE.Group | null = null;
  private arenaWater: THREE.Mesh | null = null;
  private arenaDispose: (() => void) | null = null;
  private currentTheme: SplashTheme | null = null;
  private activeTable: BuiltPuzzleTable | null = null;

  // Trajectory arc preview (InstancedMesh) & 3D Tap Aim Reticle
  private trajMesh: THREE.InstancedMesh;
  private trajGeo: THREE.SphereGeometry;
  private trajMat: THREE.MeshBasicMaterial;
  private reticleGroup: THREE.Group;
  private reticleOuterMat: THREE.MeshBasicMaterial;

  // Debris pool (InstancedMesh)
  private debrisMesh: THREE.InstancedMesh;
  private debrisGeo: THREE.BoxGeometry;
  private debrisMat: THREE.MeshStandardMaterial;
  private debrisPool: DebrisSlot[] = [];
  private debrisCursor = 0;

  // Shockwaves
  private shockwaves: ShockwaveRing[] = [];
  private shockGeo: THREE.SphereGeometry;

  // Physics world
  private world!: CANNON.World;
  private matDefault!: CANNON.Material;
  private matIce!: CANNON.Material;
  private matRubber!: CANNON.Material;
  private matSteel!: CANNON.Material;
  private matBall!: CANNON.Material;
  private tableBodies: CANNON.Body[] = [];
  private dynamicTableBody: CANNON.Body | null = null;
  private dynamicTime = 0;
  private lastSliderX = 0;
  private lastTurntableYaw = 0;
  private seesawAngle = 0;
  private shotFiredInLevel = false;
  private resizeObserver: ResizeObserver | null = null;

  // Gameplay state
  private phase: SplashPhase = 'LEVEL_SELECT';
  private level: SplashLevelDef = SPLASH_LEVELS[0];
  private aimMode: SplashAimMode = 'tap';
  private blocks: DynamicBlock[] = [];
  private projectiles: ActiveProjectile[] = [];
  private nextBlockId = 1;

  private score = 0;
  private targetsTotal = 0;
  private targetsRemaining = 0;
  private ammoRemaining = 5;
  private bombAmmoRemaining = 1;
  private selectedAmmo: AmmoKind = 'iron';
  private chainCount = 0;
  private earnedStars = 0;
  private extraAmmoUsed = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Aiming state
  private yaw = 0;
  private pitch = 0.24;
  private power = 0.8;
  private launchSpeed = 24.5;
  private aimWorldPoint = new THREE.Vector3(0, 1.5, -7.6);
  private reticleVisible = false;
  private recoil = 0;
  private cameraPreset: CameraPreset = 'aim';
  private cameraShake = 0;

  // Pointer drag state
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private startYaw = 0;
  private startPitch = 0;
  private startPower = 0;

  // Shot settle tracking
  private timeSinceLastShot = 99;
  private settleCheckTimer = 0;
  private victoryDelayTimer = -1;
  private elapsed = 0;

  // Deferred physics queues (NEVER mutate cannon-es bodies inside collide callback!)
  private pendingDestroyBlocks: Array<{ block: DynamicBlock; fromChain: boolean }> = [];
  private pendingExplosions: Array<{
    pos: THREE.Vector3;
    radius: number;
    strength: number;
    color: number;
  }> = [];

  // Loop & lifecycle
  private frameId = 0;
  private destroyed = false;
  private lastTime = 0;
  private lastHudEmit = 0;

  constructor(
    container: HTMLElement,
    initialAimMode: SplashAimMode,
    onHudUpdate: (snap: SplashHudSnapshot) => void,
    onLevelClear: (payload: SplashVictoryPayload) => void
  ) {
    this.container = container;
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'crosshair';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const aspect = width / height;
    const baseFov = aspect < 0.78 ? 58 : 46;
    this.camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.2, 180);
    this.camera.position.set(0, 6.0, 15.2);
    this.camera.lookAt(_camLookCurrent);

    // Balanced 3-point warm/cool outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xd9b382, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 2.0);
    this.sunLight.position.set(11, 20, 10);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 48;
    const d = 13;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    rimLight.position.set(-12, 10, -16);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createMaterialLibrary(this.isSoftwareGl, maxAniso);

    // Hero Cannon Launcher
    this.cannonRig = createCannonRig(this.mats);
    this.cannonRig.root.position.copy(CANNON_POS);
    this.scene.add(this.cannonRig.root);

    // Trajectory arc InstancedMesh
    this.trajGeo = new THREE.SphereGeometry(0.12, 10, 10);
    this.trajMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });
    this.trajMesh = new THREE.InstancedMesh(
      this.trajGeo,
      this.trajMat,
      TRAJECTORY_DOTS
    );
    this.trajMesh.frustumCulled = false;
    this.scene.add(this.trajMesh);

    // 3D Tap-to-Shoot Reticle Ring
    this.reticleGroup = new THREE.Group();
    this.reticleOuterMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 28),
      this.reticleOuterMat
    );
    const dotMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 16),
      this.reticleOuterMat
    );
    this.reticleGroup.add(ringMesh, dotMesh);
    this.reticleGroup.renderOrder = 20;
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);

    // Debris InstancedMesh pool
    this.debrisGeo = new THREE.BoxGeometry(1, 1, 1);
    this.debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.08,
    });
    this.debrisMesh = new THREE.InstancedMesh(
      this.debrisGeo,
      this.debrisMat,
      MAX_DEBRIS
    );
    this.debrisMesh.frustumCulled = false;
    this.scene.add(this.debrisMesh);

    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisPool.push({
        active: false,
        pos: new THREE.Vector3(0, -50, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        vrot: new THREE.Vector3(),
        scale: 0.0001,
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0.0001, 0.0001, 0.0001);
      this.debrisMesh.setMatrixAt(i, _mat4);
      this.debrisMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    this.shockGeo = new THREE.SphereGeometry(1, 18, 14);

    // Initial showcase level
    this.buildLevel(SPLASH_LEVELS[0], true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud(true);

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  public setAimMode(mode: SplashAimMode) {
    this.aimMode = mode;
    if (mode === 'slingshot') {
      this.reticleVisible = false;
      this.launchSpeed = 14.0 + this.power * 14.0;
    }
    this.emitHud(true);
  }

  public startLevel(levelId: number) {
    const def = getSplashStage(levelId);
    splashAudio.unlock();
    soundEngine.unlock();
    soundEngine.startMusic();
    this.phase = 'PLAYING';
    this.buildLevel(def, false);
    this.bannerText = `Stage ${def.id} · ${def.tableName}`;
    this.bannerTimer = 2.3;
    this.emitHud(true);
  }

  public restartLevel() {
    this.startLevel(this.level.id);
  }

  public returnToLevelSelect() {
    this.phase = 'LEVEL_SELECT';
    this.reticleVisible = false;
    this.buildLevel(this.level, true);
    this.emitHud(true);
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTime = performance.now();
      this.emitHud(true);
    }
  }

  public setSelectedAmmo(kind: AmmoKind) {
    if (kind === 'bomb' && this.bombAmmoRemaining <= 0) return;
    this.selectedAmmo = kind;
    this.emitHud(true);
  }

  public cycleCameraPreset() {
    const order: CameraPreset[] = ['aim', 'side', 'overview'];
    const idx = order.indexOf(this.cameraPreset);
    this.cameraPreset = order[(idx + 1) % order.length];
    this.emitHud(true);
  }

  public grantExtraAmmo(extraCount = 2) {
    if (this.phase !== 'OUT_OF_AMMO') return;
    this.extraAmmoUsed = true;
    this.ammoRemaining += extraCount;
    this.bombAmmoRemaining += 1;
    this.selectedAmmo = 'bomb';
    this.phase = 'PLAYING';
    this.bannerText = '+2 Cannonballs & 1 Splash Bomb!';
    this.bannerTimer = 2.2;
    this.emitHud(true);
  }

  /**
   * Solves exact ballistic yaw, pitch, and launch speed to strike targetPoint from cannon muzzle.
   */
  private aimAtWorldPoint(targetPoint: THREE.Vector3) {
    this.aimWorldPoint.copy(targetPoint);
    this.updateCannonTransforms(1);

    // Pivot origin at cannon trunnion approximate muzzle start
    const mx = CANNON_POS.x;
    const my = CANNON_POS.y + 1.05;
    const mz = CANNON_POS.z - 1.35;

    const dx = targetPoint.x - mx;
    const dy = targetPoint.y - my;
    const dz = Math.min(-4.0, targetPoint.z - mz);
    const horizDist = Math.hypot(dx, dz);

    // Snappy ballistic flight time (high enough to feel juicy, fast enough for crisp impacts)
    const flightTime = THREE.MathUtils.clamp(horizDist / 26.5, 0.36, 0.78);
    const vx = dx / flightTime;
    const vz = dz / flightTime;
    const vy = (dy - 0.5 * GRAVITY_Y * flightTime * flightTime) / flightTime;

    const horizSpeed = Math.hypot(vx, vz);
    this.yaw = THREE.MathUtils.clamp(Math.atan2(-vx, -vz), -0.66, 0.66);
    this.pitch = THREE.MathUtils.clamp(Math.atan2(vy, horizSpeed), 0.02, 0.92);
    this.launchSpeed = THREE.MathUtils.clamp(
      Math.hypot(horizSpeed, vy),
      15.5,
      36.0
    );
    this.power = THREE.MathUtils.clamp((this.launchSpeed - 14.0) / 16.0, 0.5, 1.0);
  }

  private raycastTargetFromPointer(clientX: number, clientY: number): THREE.Vector3 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.set(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    this.raycaster.setFromCamera(_ndc, this.camera);

    // Raycast against all live tower block meshes first
    const liveMeshes: THREE.Object3D[] = [];
    for (const b of this.blocks) {
      if (!b.destroyed) liveMeshes.push(b.mesh);
    }
    const hits = this.raycaster.intersectObjects(liveMeshes, true);
    if (hits.length > 0) {
      _rayHit.copy(hits[0].point);
      return _rayHit;
    }

    // Fallback: intersect vertical plane passing through table center (z = -7.6)
    const planeHit = this.raycaster.ray.intersectPlane(_targetPlane, _rayHit);
    if (planeHit) {
      _rayHit.x = THREE.MathUtils.clamp(_rayHit.x, -5.5, 5.5);
      _rayHit.y = THREE.MathUtils.clamp(_rayHit.y, 0.15, 7.2);
      return _rayHit;
    }

    return _rayHit.set(0, 1.6, -7.6);
  }

  public fireCannon() {
    if (this.phase !== 'PLAYING') return;
    if (this.ammoRemaining <= 0) return;
    if (this.timeSinceLastShot < 0.32) return;

    const useBomb =
      this.selectedAmmo === 'bomb' && this.bombAmmoRemaining > 0;
    const ammoKind: AmmoKind = useBomb ? 'bomb' : 'iron';

    this.ammoRemaining -= 1;
    if (useBomb) {
      this.bombAmmoRemaining -= 1;
      if (this.bombAmmoRemaining <= 0) {
        this.selectedAmmo = 'iron';
      }
    }

    this.timeSinceLastShot = 0;
    this.settleCheckTimer = 0;
    this.chainCount = 0;
    this.recoil = 0.46;
    this.cameraShake = Math.max(this.cameraShake, useBomb ? 0.25 : 0.14);

    // Sync cannon transforms and read exact muzzle position & launch velocity
    this.updateCannonTransforms(1);
    this.cannonRig.muzzlePoint.getWorldPosition(_v1);
    this.computeLaunchVelocity(_v2);

    const radius = useBomb ? 0.42 : 0.38;
    const meshGroup = new THREE.Group();
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 16, 14),
      useBomb ? this.mats.bombBall : this.mats.ironBall
    );
    coreMesh.castShadow = true;
    meshGroup.add(coreMesh);

    if (useBomb) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.96, 0.06, 8, 18),
        this.mats.bombGlow
      );
      meshGroup.add(band);
    }

    meshGroup.position.copy(_v1);
    this.scene.add(meshGroup);

    const body = new CANNON.Body({
      mass: useBomb ? 5.5 : 8.5, // Heavy punch so iron cannonballs plow through stacks!
      shape: new CANNON.Sphere(radius),
      material: this.matBall,
      position: new CANNON.Vec3(_v1.x, _v1.y, _v1.z),
      velocity: new CANNON.Vec3(_v2.x, _v2.y, _v2.z),
      linearDamping: 0.01,
      angularDamping: 0.06,
    });
    body.allowSleep = false;

    const proj: ActiveProjectile = {
      kind: ammoKind,
      mesh: meshGroup,
      body,
      age: 0,
      lowSpeedTime: 0,
      prevVel: _v2.clone(),
      detonated: false,
    };

    body.addEventListener('collide', (e: { contact: CANNON.ContactEquation; body: CANNON.Body }) => {
      if (proj.kind === 'bomb' && !proj.detonated && proj.age > 0.04) {
        proj.detonated = true;
        this.pendingExplosions.push({
          pos: new THREE.Vector3(body.position.x, body.position.y, body.position.z),
          radius: 4.3,
          strength: 32,
          color: 0xff6b2b,
        });
      } else {
        const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (impact > 3.5) {
          splashAudio.playStoneThud(Math.min(1, impact / 18));
        }
      }
    });

    this.shotFiredInLevel = true;
    this.world.addBody(body);
    this.projectiles.push(proj);

    this.spawnDebrisBurst(_v1, 8, useBomb ? 0xff7b29 : 0xe2e8f0, 0.14, 4.5);
    splashAudio.playCannonFire(this.power, useBomb);
    this.emitHud(true);
  }

  private buildLevel(def: SplashLevelDef, showcaseMode: boolean) {
    this.level = def;
    this.clearDynamicEntities();

    if (this.currentTheme !== def.theme) {
      this.applyTheme(def.theme);
    }

    // Build this stage's progressively unlocked 3D Table
    if (this.activeTable) {
      this.scene.remove(this.activeTable.group);
      this.activeTable.dispose();
      this.activeTable = null;
    }
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.activeTable = createPuzzleTable(def.tableStyle, this.isSoftwareGl, maxAniso);
    this.scene.add(this.activeTable.group);

    // Re-create clean physics world
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, GRAVITY_Y, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    (this.world.solver as CANNON.GSSolver).iterations = 10;

    this.matDefault = new CANNON.Material('default');
    this.matIce = new CANNON.Material('ice');
    this.matRubber = new CANNON.Material('rubber');
    this.matSteel = new CANNON.Material('steel');
    this.matBall = new CANNON.Material('ball');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matDefault, this.matDefault, {
        friction: 0.45,
        restitution: 0.14,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matIce, this.matDefault, {
        friction: 0.04,
        restitution: 0.08,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matIce, this.matIce, {
        friction: 0.03,
        restitution: 0.08,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matRubber, this.matDefault, {
        friction: 0.55,
        restitution: 0.85,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matBall, this.matRubber, {
        friction: 0.25,
        restitution: 0.94,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matBall, this.matSteel, {
        friction: 0.35,
        restitution: 0.28,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matBall, this.matDefault, {
        friction: 0.18,
        restitution: 0.32,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.matBall, this.matIce, {
        friction: 0.08,
        restitution: 0.25,
      })
    );

    // Tabletop physics bodies (static, twin_pier subBoxes, or kinematic dynamic deck)
    this.tableBodies = [];
    this.dynamicTableBody = null;
    this.dynamicTime = 0;
    this.lastSliderX = 0;
    this.lastTurntableYaw = 0;
    this.seesawAngle = 0;
    this.shotFiredInLevel = false;
    const tp = this.activeTable.physics;
    const isDynamic = (def.dynamicKind ?? 'static') !== 'static';
    if (tp.subBoxes && tp.subBoxes.length > 0) {
      for (const sb of tp.subBoxes) {
        const b = new CANNON.Body({
          type: CANNON.Body.STATIC,
          material: this.matDefault,
          shape: new CANNON.Box(new CANNON.Vec3(sb.halfX, tp.topThickness * 0.5, sb.halfZ)),
          position: new CANNON.Vec3(sb.offsetX, -tp.topThickness * 0.5, tp.centerZ + sb.offsetZ),
        });
        this.world.addBody(b);
        this.tableBodies.push(b);
      }
    } else {
      const tableShape =
        tp.shape === 'cylinder'
          ? new CANNON.Cylinder(tp.radius, tp.radius, tp.topThickness, 20)
          : new CANNON.Box(
              new CANNON.Vec3(tp.halfX, tp.topThickness * 0.5, tp.halfZ)
            );
      const tableBody = new CANNON.Body({
        type: isDynamic ? CANNON.Body.KINEMATIC : CANNON.Body.STATIC,
        material: this.matDefault,
        shape: tableShape,
        position: new CANNON.Vec3(0, -tp.topThickness * 0.5, tp.centerZ),
      });
      this.world.addBody(tableBody);
      this.tableBodies.push(tableBody);
      if (isDynamic) this.dynamicTableBody = tableBody;
    }

    // Lower Courtyard Floor Deck below the table (top at Y = -2.4) so tumbled pieces bounce off floor
    const floorBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.matDefault,
      shape: new CANNON.Box(new CANNON.Vec3(7.8, 0.7, 6.3)),
      position: new CANNON.Vec3(0, -3.1, tp.centerZ),
    });
    this.world.addBody(floorBody);

    // Spawn all stacked material blocks & hero targets on top of the table (Y >= 0)
    let targetCount = 0;
    for (const bp of def.blocks) {
      const isTarget = bp.kind === 'duck' || bp.kind === 'jar_target';
      if (isTarget) targetCount++;

      const shapeKind: BlockShape = bp.shape ?? 'box';
      const mesh = createBlockMesh(bp.kind, bp.w, bp.h, bp.d, this.mats, shapeKind);
      const centerY = bp.y + bp.h * 0.5;
      mesh.position.set(bp.x, centerY, bp.z);
      if (bp.rotY) mesh.rotation.y = bp.rotY;
      this.scene.add(mesh);

      const physShape =
        shapeKind === 'cylinder'
          ? new CANNON.Cylinder(Math.min(bp.w, bp.d) * 0.5, Math.min(bp.w, bp.d) * 0.5, bp.h, 12)
          : shapeKind === 'sphere'
            ? new CANNON.Sphere(Math.min(bp.w, bp.h, bp.d) * 0.5)
            : new CANNON.Box(new CANNON.Vec3(bp.w * 0.5, bp.h * 0.5, bp.d * 0.5));

      const blockMat =
        bp.kind === 'ice'
          ? this.matIce
          : bp.kind === 'rubber'
            ? this.matRubber
            : bp.kind === 'steel'
              ? this.matSteel
              : this.matDefault;

      const mass = this.getBlockMass(bp.kind, bp.w * bp.h * bp.d);
      const body = new CANNON.Body({
        mass,
        material: blockMat,
        shape: physShape,
        position: new CANNON.Vec3(bp.x, centerY, bp.z),
        linearDamping: 0.05,
        angularDamping: shapeKind === 'sphere' ? 0.04 : 0.1,
        sleepSpeedLimit: 0.18,
        sleepTimeLimit: 0.45,
      });
      if (bp.rotY) {
        body.quaternion.setFromEuler(0, bp.rotY, 0);
      }
      body.sleep();

      const block: DynamicBlock = {
        id: this.nextBlockId++,
        kind: bp.kind,
        isTarget,
        mesh,
        body,
        w: bp.w,
        h: bp.h,
        d: bp.d,
        hp: this.getBlockHp(bp.kind),
        destroyed: false,
        queuedDestroy: false,
      };

      // Queue impacts safely — compute contact lever arm for weak-point toppling torque!
      body.addEventListener('collide', (e: { contact: CANNON.ContactEquation; body: CANNON.Body }) => {
        if (block.destroyed || block.queuedDestroy || this.phase !== 'PLAYING') return;
        const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
        const rel = e.contact.bi === body ? e.contact.ri : e.contact.rj;
        this.handleBlockImpact(block, impact, e.body, rel);
      });

      this.world.addBody(body);
      this.blocks.push(block);
    }

    this.score = 0;
    this.targetsTotal = targetCount;
    this.targetsRemaining = targetCount;
    this.ammoRemaining = def.ammo;
    this.bombAmmoRemaining = def.bombAmmo;
    this.selectedAmmo = 'iron';
    this.chainCount = 0;
    this.earnedStars = 0;
    this.extraAmmoUsed = false;
    this.timeSinceLastShot = 99;
    this.settleCheckTimer = 0;
    this.victoryDelayTimer = -1;
    this.pendingDestroyBlocks = [];
    this.pendingExplosions = [];

    this.yaw = 0;
    this.pitch = def.id === 5 ? 0.46 : 0.24;
    this.power = 0.8;
    this.launchSpeed = 14.0 + this.power * 14.0;
    this.aimWorldPoint.set(0, 1.8, -7.6);
    this.reticleVisible = false;
    if (!showcaseMode) {
      this.cameraPreset = 'aim';
    }
  }

  private getBlockMass(kind: BlockKind, volume: number): number {
    const vol = Math.max(0.32, volume);
    switch (kind) {
      case 'balsa':
        return vol * 0.45;
      case 'steel':
        return vol * 6.0;
      case 'stone':
        return vol * 3.8;
      case 'brick':
        return vol * 2.1;
      case 'rubber':
        return vol * 1.4;
      case 'wood':
        return vol * 1.2;
      case 'fruit':
        return vol * 0.85;
      case 'ice':
        return vol * 1.05;
      case 'glass':
        return vol * 0.65;
      case 'tnt':
        return 1.2;
      case 'duck':
        return 0.68;
      case 'jar_target':
        return 0.72;
    }
  }

  private getBlockHp(kind: BlockKind): number {
    switch (kind) {
      case 'balsa':
        return 1.6;
      case 'glass':
        return 2.0;
      case 'jar_target':
        return 2.2;
      case 'tnt':
        return 2.2;
      case 'duck':
        return 2.8;
      case 'fruit':
        return 2.8;
      case 'ice':
        return 3.0;
      case 'wood':
        return 8.5;
      case 'brick':
        return 12.5;
      case 'stone':
        return 22.0;
      case 'rubber':
        return 28.0;
      case 'steel':
        return 65.0;
    }
  }

  private handleBlockImpact(
    block: DynamicBlock,
    impact: number,
    otherBody: CANNON.Body,
    relContact?: CANNON.Vec3
  ) {
    if (impact < 1.5) return;

    const hitByCannonball = otherBody.material === this.matBall;

    // Weak-point structural leverage: hitting pillar ends/edges deals 1.45x fracture + topple torque
    const leverY = relContact ? Math.abs(relContact.y) / Math.max(0.25, block.h * 0.5) : 0;
    const leverX = relContact ? Math.abs(relContact.x) / Math.max(0.25, block.w * 0.5) : 0;
    const isWeakPoint = Math.max(leverX, leverY) >= 0.48;
    const leverageMult = isWeakPoint ? 1.45 : 1.0;

    if (hitByCannonball && relContact && isWeakPoint && block.kind !== 'rubber') {
      _cannonImpulse.set(
        otherBody.velocity.x * 0.28,
        Math.max(0.6, otherBody.velocity.y * 0.2),
        otherBody.velocity.z * 0.28
      );
      block.body.applyImpulse(_cannonImpulse, relContact);
    }

    if (block.kind === 'rubber' && hitByCannonball) {
      this.bannerText = 'RICOCHET!';
      this.bannerTimer = 0.85;
      splashAudio.playWoodKnock(0.65);
      return;
    }

    if (block.kind === 'tnt' && (hitByCannonball || impact >= 2.2)) {
      this.queueBlockDestroy(block, true);
      return;
    }

    // Direct cannonball hits punch straight through ultra-light & fragile pieces
    if (
      hitByCannonball &&
      (block.kind === 'balsa' ||
        block.kind === 'glass' ||
        block.kind === 'jar_target' ||
        block.kind === 'fruit' ||
        block.kind === 'ice' ||
        block.kind === 'duck')
    ) {
      this.queueBlockDestroy(block, false);
      const proj = this.projectiles.find((p) => p.body === otherBody);
      if (proj) {
        otherBody.velocity.set(
          proj.prevVel.x * 0.8,
          proj.prevVel.y * 0.8,
          proj.prevVel.z * 0.8
        );
      }
      return;
    }

    if (block.kind === 'steel' && hitByCannonball && !isWeakPoint) {
      this.spawnDebrisBurst(
        _v1.set(block.body.position.x, block.body.position.y, block.body.position.z),
        6,
        0xfde047,
        0.09,
        5.5
      );
      this.bannerText = 'ARMORED · Aim at weak supports!';
      this.bannerTimer = 1.1;
      splashAudio.playStoneThud(0.95);
      return;
    }

    if (impact >= block.hp * 0.34) {
      block.hp -= impact * leverageMult * (hitByCannonball ? 1.0 : 0.65);
      if (hitByCannonball && isWeakPoint && block.hp > 0 && (block.kind === 'brick' || block.kind === 'stone' || block.kind === 'wood')) {
        markBlockCracked(block.mesh);
        this.bannerText = 'WEAK POINT!';
        this.bannerTimer = 0.85;
      }
    }

    if (block.hp <= 0) {
      this.queueBlockDestroy(block, false);
    } else if (impact > 2.8) {
      const intensity = Math.min(1, impact / 12);
      if (block.kind === 'wood' || block.kind === 'fruit' || block.kind === 'balsa') {
        splashAudio.playWoodKnock(intensity);
      } else if (block.kind === 'stone' || block.kind === 'brick' || block.kind === 'steel') {
        splashAudio.playStoneThud(intensity);
      } else if (block.kind === 'ice') {
        splashAudio.playIceCrack();
      }
    }
  }

  private queueBlockDestroy(block: DynamicBlock, fromChain: boolean) {
    if (block.destroyed || block.queuedDestroy) return;
    block.queuedDestroy = true;
    this.pendingDestroyBlocks.push({ block, fromChain });
  }

  private flushPendingDestructions() {
    while (this.pendingDestroyBlocks.length > 0) {
      const item = this.pendingDestroyBlocks.shift()!;
      this.destroyBlockImmediate(item.block, item.fromChain);
    }
  }

  private destroyBlockImmediate(block: DynamicBlock, fromChain: boolean) {
    if (block.destroyed) return;
    block.destroyed = true;

    const pos = _v1.set(
      block.body.position.x,
      block.body.position.y,
      block.body.position.z
    );

    this.scene.remove(block.mesh);
    this.world.removeBody(block.body);

    // Wake nearby stacked blocks so collapses happen immediately
    this.wakeBlocksNear(pos, 5.8);

    this.chainCount += 1;
    const chainBonus = Math.min(4, this.chainCount) * 25;

    switch (block.kind) {
      case 'balsa':
        this.score += 90 + chainBonus;
        this.spawnDebrisBurst(pos, 12, 0xf2d39c, 0.14, 6.6);
        splashAudio.playWoodKnock(0.5);
        break;
      case 'glass':
        this.score += 120 + chainBonus;
        this.spawnDebrisBurst(pos, 15, 0x7dd3fc, 0.16, 6.2);
        splashAudio.playGlassShatter();
        break;
      case 'brick':
        this.score += 160 + chainBonus;
        this.spawnDebrisBurst(pos, 14, 0xb45339, 0.19, 5.2);
        splashAudio.playStoneThud(0.8);
        break;
      case 'rubber':
        this.score += 150 + chainBonus;
        this.spawnDebrisBurst(pos, 12, 0xec4899, 0.17, 7.2);
        splashAudio.playWoodKnock(0.65);
        break;
      case 'steel':
        this.score += 240 + chainBonus;
        this.spawnDebrisBurst(pos, 16, 0x64748b, 0.2, 5.8);
        splashAudio.playStoneThud(1.0);
        break;
      case 'ice':
        this.score += 140 + chainBonus;
        this.spawnDebrisBurst(pos, 14, 0xbae6fd, 0.18, 5.8);
        splashAudio.playIceCrack();
        break;
      case 'fruit':
        this.score += 160 + chainBonus;
        this.spawnDebrisBurst(pos, 10, 0xf97316, 0.16, 6.4);
        this.spawnDebrisBurst(pos, 8, 0x84cc16, 0.14, 6.8);
        splashAudio.playFruitSplash();
        break;
      case 'wood':
        this.score += 110 + chainBonus;
        this.spawnDebrisBurst(pos, 12, 0xc98a4b, 0.19, 5.5);
        splashAudio.playWoodKnock(0.95);
        break;
      case 'stone':
        this.score += 180 + chainBonus;
        this.spawnDebrisBurst(pos, 12, 0x94a3b8, 0.21, 5.0);
        splashAudio.playStoneThud(1.0);
        break;
      case 'tnt':
        this.score += 250 + chainBonus;
        this.pendingExplosions.push({
          pos: pos.clone(),
          radius: 4.9,
          strength: 36,
          color: 0xff4500,
        });
        break;
      case 'duck':
        this.score += 500 + chainBonus * 2;
        this.targetsRemaining = Math.max(0, this.targetsRemaining - 1);
        this.spawnDebrisBurst(pos, 18, 0xfacc15, 0.17, 7.2);
        this.spawnDebrisBurst(pos, 8, 0xf97316, 0.13, 7.6);
        this.spawnShockwave(pos, 2.2, 0xfacc15);
        splashAudio.playDuckSqueak();
        break;
      case 'jar_target':
        this.score += 500 + chainBonus * 2;
        this.targetsRemaining = Math.max(0, this.targetsRemaining - 1);
        this.spawnDebrisBurst(pos, 14, 0xf43f5e, 0.16, 7.4);
        this.spawnDebrisBurst(pos, 10, 0x7dd3fc, 0.14, 7.0);
        this.spawnShockwave(pos, 2.4, 0xf43f5e);
        splashAudio.playGlassShatter();
        splashAudio.playFruitSplash();
        break;
    }

    if (!fromChain && this.targetsRemaining === 0 && this.victoryDelayTimer < 0) {
      this.victoryDelayTimer = 1.0;
    }
    this.emitHud(true);
  }

  private processExplosions() {
    if (this.pendingExplosions.length === 0) return;
    const queue = this.pendingExplosions.splice(0, this.pendingExplosions.length);

    for (const ex of queue) {
      splashAudio.playTntBoom();
      this.cameraShake = Math.max(this.cameraShake, 0.42);
      this.spawnShockwave(ex.pos, ex.radius * 0.95, ex.color);
      this.spawnDebrisBurst(ex.pos, 22, 0xff6b2b, 0.2, 11.0);
      this.spawnDebrisBurst(ex.pos, 12, 0xfef08a, 0.14, 9.5);

      for (const b of this.blocks) {
        if (b.destroyed || b.queuedDestroy) continue;
        const dx = b.body.position.x - ex.pos.x;
        const dy = b.body.position.y - ex.pos.y;
        const dz = b.body.position.z - ex.pos.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist > ex.radius) continue;

        b.body.wakeUp();
        const falloff = 1 - dist / ex.radius;

        if (b.kind === 'tnt' && dist < ex.radius * 0.85) {
          this.queueBlockDestroy(b, true);
          continue;
        }
        if (
          (b.kind === 'glass' ||
            b.kind === 'jar_target' ||
            b.kind === 'ice' ||
            b.kind === 'fruit') &&
          falloff > 0.3
        ) {
          this.queueBlockDestroy(b, true);
          continue;
        }
        if (b.kind === 'duck' && falloff > 0.46) {
          this.queueBlockDestroy(b, true);
          continue;
        }

        const safeDist = Math.max(0.3, dist);
        const imp = ex.strength * falloff;
        _cannonImpulse.set(
          (dx / safeDist) * imp,
          (dy / safeDist + 0.65) * imp,
          (dz / safeDist) * imp
        );
        b.body.applyImpulse(_cannonImpulse);
      }
    }

    this.flushPendingDestructions();

    if (this.targetsRemaining === 0 && this.victoryDelayTimer < 0) {
      this.victoryDelayTimer = 1.05;
    }
  }

  private wakeBlocksNear(origin: THREE.Vector3, radius: number) {
    const rSq = radius * radius;
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      const dx = b.body.position.x - origin.x;
      const dy = b.body.position.y - origin.y;
      const dz = b.body.position.z - origin.z;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        b.body.wakeUp();
      }
    }
  }

  private spawnDebrisBurst(
    origin: THREE.Vector3,
    count: number,
    hexColor: number,
    baseScale: number,
    speed: number
  ) {
    for (let i = 0; i < count; i++) {
      const slot = this.debrisPool[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;

      slot.active = true;
      slot.pos.set(
        origin.x + (Math.random() - 0.5) * 0.5,
        origin.y + (Math.random() - 0.5) * 0.5,
        origin.z + (Math.random() - 0.5) * 0.5
      );
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.65;
      const spd = speed * (0.45 + Math.random() * 0.75);
      slot.vel.set(
        Math.cos(theta) * Math.sin(phi) * spd,
        Math.cos(phi) * spd + 2.5,
        Math.sin(theta) * Math.sin(phi) * spd
      );
      slot.rot.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      slot.vrot.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
      slot.scale = baseScale * (0.65 + Math.random() * 0.75);
      slot.maxLife = 0.7 + Math.random() * 0.55;
      slot.life = slot.maxLife;
      slot.color.setHex(hexColor);
      this.debrisMesh.setColorAt(
        (this.debrisCursor + MAX_DEBRIS - 1) % MAX_DEBRIS,
        slot.color
      );
    }
    if (this.debrisMesh.instanceColor) {
      this.debrisMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnShockwave(origin: THREE.Vector3, maxScale: number, colorHex: number) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.62,
      wireframe: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockGeo, mat);
    mesh.position.copy(origin);
    mesh.scale.setScalar(0.35);
    this.scene.add(mesh);
    this.shockwaves.push({
      mesh,
      life: 0.34,
      maxLife: 0.34,
      maxScale,
    });
  }

  private applyTheme(theme: SplashTheme) {
    if (this.arenaGroup) {
      this.scene.remove(this.arenaGroup);
      this.arenaDispose?.();
      this.arenaGroup = null;
      this.arenaWater = null;
      this.arenaDispose = null;
    }

    const palette = THEME_PALETTES[theme];
    this.scene.background = new THREE.Color(palette.skyColor);
    this.scene.fog = new THREE.Fog(palette.fogColor, 26, 95);
    this.hemiLight.color.setHex(palette.hemiSky);
    this.hemiLight.groundColor.setHex(palette.hemiGround);
    this.sunLight.color.setHex(palette.sunColor);

    const env = createArenaEnvironment(
      theme,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.arenaGroup = env.group;
    this.arenaWater = env.waterMesh;
    this.arenaDispose = env.dispose;
    this.scene.add(env.group);
    this.currentTheme = theme;
  }

  private clearDynamicEntities() {
    for (const b of this.blocks) {
      this.scene.remove(b.mesh);
    }
    this.blocks = [];

    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves = [];
  }

  private computeLaunchVelocity(out: THREE.Vector3) {
    const speed =
      this.aimMode === 'tap' ? this.launchSpeed : 14.0 + this.power * 14.0;
    const cosPitch = Math.cos(this.pitch);
    out.set(
      -Math.sin(this.yaw) * cosPitch * speed,
      Math.sin(this.pitch) * speed,
      -Math.cos(this.yaw) * cosPitch * speed
    );
  }

  private updateCannonTransforms(dt: number) {
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 12, dt);
    this.cannonRig.yawGroup.rotation.y = this.yaw;
    this.cannonRig.pitchGroup.rotation.x = this.pitch;
    this.cannonRig.barrelGroup.position.z = this.recoil;

    const mat = this.cannonRig.chargeRing.material as THREE.MeshStandardMaterial;
    if (this.selectedAmmo === 'bomb') {
      mat.color.setHex(0xff5722);
      mat.emissive.setHex(0xff3d00);
    } else {
      mat.color.setHex(0x38bdf8);
      mat.emissive.setHex(0x0284c7);
    }
    this.cannonRig.root.updateMatrixWorld(true);
  }

  private updateTrajectoryPreview() {
    const showArc =
      this.phase === 'PLAYING' && this.ammoRemaining > 0 && this.victoryDelayTimer < 0;
    this.trajMesh.visible = showArc;

    // Update 3D Tap Reticle
    const showReticle = showArc && this.aimMode === 'tap' && this.reticleVisible;
    this.reticleGroup.visible = showReticle;
    if (showReticle) {
      this.reticleGroup.position.copy(this.aimWorldPoint);
      this.reticleGroup.quaternion.copy(this.camera.quaternion);
      const pulse = 1 + Math.sin(this.elapsed * 7) * 0.06;
      this.reticleGroup.scale.setScalar(pulse);
      this.reticleOuterMat.color.setHex(
        this.selectedAmmo === 'bomb' ? 0xf97316 : 0xfacc15
      );
    }

    if (!showArc) return;

    this.cannonRig.muzzlePoint.getWorldPosition(_v1);
    this.computeLaunchVelocity(_v2);

    this.trajMat.color.setHex(
      this.selectedAmmo === 'bomb' ? 0xfb923c : 0xf8fafc
    );

    const stepDt = 0.042;
    for (let i = 0; i < TRAJECTORY_DOTS; i++) {
      const t = (i + 1) * stepDt;
      const px = _v1.x + _v2.x * t;
      const py = _v1.y + _v2.y * t + 0.5 * GRAVITY_Y * t * t;
      const pz = _v1.z + _v2.z * t;

      const fadeScale = py < -2.3 ? 0.0001 : Math.max(0.35, 1.15 - i * 0.03);
      _scale.setScalar(fadeScale);
      _dotPos.set(px, py, pz);
      _mat4.compose(_dotPos, _quat.identity(), _scale);
      this.trajMesh.setMatrixAt(i, _mat4);
    }
    this.trajMesh.instanceMatrix.needsUpdate = true;
  }

  private updateCamera(dt: number) {
    const aspect = this.camera.aspect;
    const portraitBoost = aspect < 0.78 ? 4.0 : 0;

    if (this.phase === 'LEVEL_SELECT') {
      const ang = this.elapsed * 0.22;
      _camPosTarget.set(
        Math.sin(ang) * (13.8 + portraitBoost),
        5.8 + portraitBoost * 0.4,
        -7.6 + Math.cos(ang) * (13.8 + portraitBoost)
      );
      _camLookTarget.set(0, 0.8, -7.6);
    } else if (this.cameraPreset === 'side') {
      _camPosTarget.set(
        13.5 + portraitBoost * 0.7,
        6.2 + portraitBoost * 0.4,
        2.5
      );
      _camLookTarget.set(0, 1.0, -7.6);
    } else if (this.cameraPreset === 'overview') {
      _camPosTarget.set(0, 14.5 + portraitBoost, 9.5 + portraitBoost * 0.6);
      _camLookTarget.set(0, 0.6, -7.6);
    } else {
      // Aim view framing both the cannon pier AND the full 3D table legs + stacked tower
      _camPosTarget.set(
        -Math.sin(this.yaw) * 1.8,
        5.1 + portraitBoost * 0.48,
        14.8 + portraitBoost * 0.9
      );
      _camLookTarget.set(-Math.sin(this.yaw) * 2.5, 1.3, -7.6);
    }

    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      _camPosTarget.x,
      5.5,
      dt
    );
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      _camPosTarget.y,
      5.5,
      dt
    );
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _camPosTarget.z,
      5.5,
      dt
    );

    _camLookCurrent.x = THREE.MathUtils.damp(
      _camLookCurrent.x,
      _camLookTarget.x,
      6.0,
      dt
    );
    _camLookCurrent.y = THREE.MathUtils.damp(
      _camLookCurrent.y,
      _camLookTarget.y,
      6.0,
      dt
    );
    _camLookCurrent.z = THREE.MathUtils.damp(
      _camLookCurrent.z,
      _camLookTarget.z,
      6.0,
      dt
    );

    if (this.cameraShake > 0.005) {
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 9, dt);
      const sx = (Math.random() - 0.5) * this.cameraShake;
      const sy = (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
    }

    this.camera.lookAt(_camLookCurrent);
  }

  private stepSimulation(dt: number) {
    this.elapsed += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud(true);
      }
    }

    if (this.arenaWater) {
      this.arenaWater.position.y = -3.4 + Math.sin(this.elapsed * 1.4) * 0.06;
    }

    this.updateCannonTransforms(dt);
    this.updateCamera(dt);

    if (this.phase === 'PLAYING') {
      this.timeSinceLastShot += dt;

      // Dynamic kinematic tables (turntable / seesaw / slider) — carry resting blocks cleanly with zero spawn shear!
      const dynKind = this.level.dynamicKind ?? 'static';
      if (this.dynamicTableBody && this.activeTable && dynKind !== 'static') {
        this.dynamicTime += dt;
        const spd = this.level.dynamicSpeed ?? 0.35;
        const tp = this.activeTable.physics;

        if (dynKind === 'slider') {
          const nextX = Math.sin(this.dynamicTime * spd) * 1.15;
          const dx = nextX - this.lastSliderX;
          this.lastSliderX = nextX;
          this.dynamicTableBody.position.x = nextX;
          this.dynamicTableBody.velocity.set(0, 0, 0);
          this.activeTable.group.position.x = nextX;
          // Rigidly carry all intact blocks riding on the sliding barge (no shear at spawn!)
          for (const b of this.blocks) {
            if (b.destroyed) continue;
            if (!this.shotFiredInLevel || b.body.position.y >= -0.05) {
              b.body.position.x += dx;
            }
          }
        } else if (dynKind === 'turntable') {
          const nextYaw = this.dynamicTime * spd;
          const dYaw = nextYaw - this.lastTurntableYaw;
          this.lastTurntableYaw = nextYaw;
          this.dynamicTableBody.quaternion.setFromEuler(0, nextYaw, 0);
          this.dynamicTableBody.angularVelocity.set(0, 0, 0);
          this.activeTable.group.rotation.y = nextYaw;
          const cosA = Math.cos(dYaw);
          const sinA = Math.sin(dYaw);
          for (const b of this.blocks) {
            if (b.destroyed) continue;
            if (!this.shotFiredInLevel || b.body.position.y >= -0.05) {
              const rx = b.body.position.x;
              const rz = b.body.position.z - tp.centerZ;
              b.body.position.x = rx * cosA + rz * sinA;
              b.body.position.z = tp.centerZ + (-rx * sinA + rz * cosA);
              _quat.setFromAxisAngle(_upVec, dYaw);
              const q = new THREE.Quaternion(
                b.body.quaternion.x,
                b.body.quaternion.y,
                b.body.quaternion.z,
                b.body.quaternion.w
              );
              q.premultiply(_quat);
              b.body.quaternion.set(q.x, q.y, q.z, q.w);
            }
          }
        } else if (dynKind === 'seesaw') {
          let torque = 0;
          if (this.shotFiredInLevel) {
            for (const b of this.blocks) {
              if (!b.destroyed && b.body.position.y > -0.2) {
                torque += b.body.position.x * b.body.mass;
              }
            }
          }
          const targetAngle = this.shotFiredInLevel
            ? THREE.MathUtils.clamp(
                -torque * 0.008 + Math.sin(this.dynamicTime * 0.8) * 0.035,
                -0.12,
                0.12
              )
            : Math.sin(this.dynamicTime * 0.65) * 0.04;
          const prevAngle = this.seesawAngle;
          this.seesawAngle = THREE.MathUtils.damp(this.seesawAngle, targetAngle, 2.8, dt);
          const dAng = this.seesawAngle - prevAngle;
          this.dynamicTableBody.quaternion.setFromEuler(0, 0, this.seesawAngle);
          this.dynamicTableBody.angularVelocity.set(0, 0, 0);
          this.activeTable.group.rotation.z = this.seesawAngle;
          if (!this.shotFiredInLevel && Math.abs(dAng) > 1e-6) {
            const cosA = Math.cos(dAng);
            const sinA = Math.sin(dAng);
            for (const b of this.blocks) {
              if (b.destroyed) continue;
              const rx = b.body.position.x;
              const ry = b.body.position.y;
              b.body.position.x = rx * cosA - ry * sinA;
              b.body.position.y = rx * sinA + ry * cosA;
              const qRot = new CANNON.Quaternion();
              qRot.setFromEuler(0, 0, dAng);
              b.body.quaternion = qRot.mult(b.body.quaternion);
            }
          }
        }
      }

      // Save pre-step projectile velocities for smooth plow-through on fragile glass/jars
      for (const p of this.projectiles) {
        p.prevVel.set(p.body.velocity.x, p.body.velocity.y, p.body.velocity.z);
      }

      this.world.step(1 / 60, dt, 4);

      // Safely remove shattered/detonated bodies AFTER world.step finishes
      this.flushPendingDestructions();
      this.processExplosions();

      // Sync blocks & detect table knock-offs / target tumbles
      for (const b of this.blocks) {
        if (b.destroyed) continue;
        b.mesh.position.set(
          b.body.position.x,
          b.body.position.y,
          b.body.position.z
        );
        b.mesh.quaternion.set(
          b.body.quaternion.x,
          b.body.quaternion.y,
          b.body.quaternion.z,
          b.body.quaternion.w
        );

        // Knocked off the 3D Table (tabletop is at Y = 0, so Y < -0.55 means it fell off!)
        if (b.body.position.y < -0.55 && b.isTarget) {
          this.queueBlockDestroy(b, false);
          continue;
        }
        // Non-target debris fell into water below courtyard
        if (b.body.position.y < -2.65) {
          this.queueBlockDestroy(b, false);
          continue;
        }

        // Rubber ducks & glass jars tipped over onto their side also splash!
        if (b.isTarget && b.body.sleepState !== CANNON.Body.SLEEPING) {
          _v1.copy(_upVec).applyQuaternion(b.mesh.quaternion);
          if (_v1.y < 0.28 && b.body.velocity.lengthSquared() < 1.5) {
            this.queueBlockDestroy(b, false);
          }
        }
      }

      this.flushPendingDestructions();

      // Sync & auto-clean projectiles so cannonballs NEVER look stuck near targets!
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.age += dt;
        p.mesh.position.set(
          p.body.position.x,
          p.body.position.y,
          p.body.position.z
        );
        p.mesh.quaternion.set(
          p.body.quaternion.x,
          p.body.quaternion.y,
          p.body.quaternion.z,
          p.body.quaternion.w
        );

        const spdSq = p.body.velocity.lengthSquared();
        if (p.age > 0.55 && spdSq < 3.2) {
          p.lowSpeedTime += dt;
        } else {
          p.lowSpeedTime = 0;
        }

        const shouldClean =
          p.detonated ||
          p.lowSpeedTime > 0.55 ||
          p.age > 2.6 ||
          p.body.position.y < -3.2;

        if (shouldClean) {
          if (p.body.position.y < -2.9) {
            this.spawnDebrisBurst(p.mesh.position, 10, 0xe0f2fe, 0.16, 5.2);
            splashAudio.playFruitSplash();
          } else if (!p.detonated) {
            this.spawnDebrisBurst(p.mesh.position, 6, 0x94a3b8, 0.12, 3.2);
          }
          this.scene.remove(p.mesh);
          this.world.removeBody(p.body);
          this.projectiles.splice(i, 1);
        }
      }

      // Check victory delay
      if (this.victoryDelayTimer >= 0) {
        this.victoryDelayTimer -= dt;
        if (this.victoryDelayTimer < 0) {
          this.completeVictory();
        }
      } else if (this.targetsRemaining === 0) {
        this.victoryDelayTimer = 0.8;
      } else if (this.ammoRemaining <= 0 && this.projectiles.length === 0) {
        const moving = this.blocks.some(
          (b) =>
            !b.destroyed &&
            b.body.sleepState !== CANNON.Body.SLEEPING &&
            b.body.velocity.lengthSquared() > 0.14
        );
        if (moving && this.settleCheckTimer < 3.2) {
          this.settleCheckTimer += dt;
        } else {
          this.settleCheckTimer += dt;
          if (this.settleCheckTimer > 1.05) {
            this.phase = 'OUT_OF_AMMO';
            this.emitHud(true);
          }
        }
      }
    }

    // Update debris pool
    let debrisDirty = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const s = this.debrisPool[i];
      if (!s.active) continue;
      debrisDirty = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _mat4.makeScale(0.0001, 0.0001, 0.0001);
        this.debrisMesh.setMatrixAt(i, _mat4);
        continue;
      }
      s.vel.y += GRAVITY_Y * 0.72 * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.rot.x += s.vrot.x * dt;
      s.rot.y += s.vrot.y * dt;
      s.rot.z += s.vrot.z * dt;
      const ratio = s.life / s.maxLife;
      _quat.setFromEuler(s.rot);
      _scale.setScalar(s.scale * Math.min(1, ratio * 1.4));
      _mat4.compose(s.pos, _quat, _scale);
      this.debrisMesh.setMatrixAt(i, _mat4);
    }
    if (debrisDirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }

    // Update shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.35 + p * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.55;
    }

    this.updateTrajectoryPreview();
  }

  private completeVictory() {
    this.score += this.ammoRemaining * 400;

    let stars = 1;
    if (this.ammoRemaining >= this.level.threeStarAmmoLeft) {
      stars = 3;
    } else if (this.ammoRemaining >= 1) {
      stars = 2;
    }
    this.earnedStars = stars;
    this.phase = 'VICTORY';
    this.reticleVisible = false;

    this.spawnDebrisBurst(new THREE.Vector3(-2, 3.2, -7.6), 18, 0xfacc15, 0.16, 8);
    this.spawnDebrisBurst(new THREE.Vector3(2, 3.2, -7.6), 18, 0x38bdf8, 0.16, 8);
    this.spawnDebrisBurst(new THREE.Vector3(0, 3.8, -7.6), 18, 0xf43f5e, 0.16, 9);
    splashAudio.playVictoryFanfare();

    this.onLevelClear({
      levelId: this.level.id,
      stars,
      score: this.score,
    });
    this.emitHud(true);
  }

  private tick = () => {
    if (this.destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudEmit > 90) {
      this.emitHud(false);
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame() {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync
      ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.destroyed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private emitHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 85) return;
    this.lastHudEmit = now;

    this.onHudUpdate({
      phase: this.phase,
      levelId: this.level.id,
      totalStages: TOTAL_SPLASH_STAGES,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      levelHint: this.level.hint,
      theme: this.level.theme,
      biomeName: this.level.biomeName ?? BIOME_META[this.level.theme].name,
      tableStyle: this.level.tableStyle,
      tableName: this.level.tableName,
      dynamicKind: this.level.dynamicKind ?? 'static',
      materialTags: Array.from(
        new Set(
          this.level.blocks
            .map((b) => b.kind)
            .filter((k) => k !== 'duck' && k !== 'jar_target' && k !== 'tnt')
        )
      ),
      aimMode: this.aimMode,
      score: this.score,
      targetsTotal: this.targetsTotal,
      targetsRemaining: this.targetsRemaining,
      ammoRemaining: this.ammoRemaining,
      ammoMax: this.level.ammo,
      bombAmmoRemaining: this.bombAmmoRemaining,
      selectedAmmo: this.selectedAmmo,
      yawDeg: Math.round(THREE.MathUtils.radToDeg(-this.yaw)),
      pitchDeg: Math.round(THREE.MathUtils.radToDeg(this.pitch)),
      powerPct: Math.round(this.power * 100),
      cameraPreset: this.cameraPreset,
      isAiming: this.isDragging,
      shotInFlight: this.projectiles.length > 0,
      chainCount: this.chainCount,
      earnedStars: this.earnedStars,
      hasNextLevel: this.level.id < TOTAL_SPLASH_STAGES,
      extraAmmoUsed: this.extraAmmoUsed,
      bannerText: this.bannerText,
    });
  }

  // Input handlers supporting BOTH Direct Tap-to-Shoot (default) and Slingshot Pull!
  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    splashAudio.unlock();
    soundEngine.unlock();
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.startYaw = this.yaw;
    this.startPitch = this.pitch;
    this.startPower = this.power;
    this.renderer.domElement.setPointerCapture?.(e.pointerId);

    if (this.aimMode === 'tap') {
      const hit = this.raycastTargetFromPointer(e.clientX, e.clientY);
      this.reticleVisible = true;
      this.aimAtWorldPoint(hit);
    }
    this.emitHud(true);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;

    // Live hover reticle preview on desktop in Tap-to-Shoot mode
    if (this.aimMode === 'tap') {
      if (this.isDragging || e.pointerType === 'mouse') {
        const hit = this.raycastTargetFromPointer(e.clientX, e.clientY);
        this.reticleVisible = true;
        this.aimAtWorldPoint(hit);
        this.emitHud(false);
      }
      return;
    }

    // Slingshot pull-back aiming (drag back & down to launch high & hard!)
    if (!this.isDragging) return;
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    if (Math.hypot(dx, dy) > 8) {
      this.dragMoved = true;
    }

    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(320, this.container.clientHeight);

    // Classic slingshot inversion: pull left -> aim right; pull down -> raise pitch & power!
    this.yaw = THREE.MathUtils.clamp(
      this.startYaw + (dx / w) * 1.45,
      -0.62,
      0.62
    );
    this.pitch = THREE.MathUtils.clamp(
      this.startPitch + (dy / h) * 1.15,
      0.06,
      0.86
    );
    this.power = THREE.MathUtils.clamp(
      this.startPower + (dy / h) * 0.72,
      0.5,
      1.0
    );
    this.launchSpeed = 14.0 + this.power * 14.0;
    this.emitHud(false);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.renderer.domElement.releasePointerCapture?.(e.pointerId);

    if (this.phase !== 'PLAYING') return;

    if (this.aimMode === 'tap') {
      const hit = this.raycastTargetFromPointer(e.clientX, e.clientY);
      this.aimAtWorldPoint(hit);
      this.fireCannon();
    } else if (this.dragMoved) {
      this.fireCannon();
    } else {
      this.emitHud(true);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.yaw = THREE.MathUtils.clamp(this.yaw + 0.05, -0.62, 0.62);
      this.emitHud(true);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.yaw = THREE.MathUtils.clamp(this.yaw - 0.05, -0.62, 0.62);
      this.emitHud(true);
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.pitch = THREE.MathUtils.clamp(this.pitch + 0.04, 0.06, 0.86);
      this.power = THREE.MathUtils.clamp(this.power + 0.03, 0.5, 1.0);
      this.launchSpeed = 14.0 + this.power * 14.0;
      this.emitHud(true);
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      this.pitch = THREE.MathUtils.clamp(this.pitch - 0.04, 0.06, 0.86);
      this.power = THREE.MathUtils.clamp(this.power - 0.03, 0.5, 1.0);
      this.launchSpeed = 14.0 + this.power * 14.0;
      this.emitHud(true);
    } else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      this.fireCannon();
    } else if (e.code === 'KeyR') {
      this.restartLevel();
    } else if (e.code === 'KeyC') {
      this.cycleCameraPreset();
    }
  };

  private handleResize = () => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.fov = aspect < 0.78 ? 58 : 46;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('resize', this.handleResize);

    this.clearDynamicEntities();
    this.activeTable?.dispose();
    this.arenaDispose?.();
    this.trajGeo.dispose();
    this.trajMat.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    this.shockGeo.dispose();
    this.reticleOuterMat.dispose();
    this.mats.dispose();
    this.envRT.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
