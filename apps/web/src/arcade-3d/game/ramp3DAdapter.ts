import * as THREE from 'three';
import {
  Arcade3DAdapter,
  Arcade3DContext,
  ArcadeCameraPreset,
} from '../components/Arcade3DStage';
import {
  createBrushedMetalTextureSet,
  createFrostedAcrylicMaterial,
  createLuminousGlassMaterial,
  createRefractiveHeroGlassMaterial,
  createSoftLightPoolTexture,
  createSpeedStreakTexture,
  PBRTextureSet,
} from './arcade3DKit';
import {
  BASE_VIEW_H,
  BASE_VIEW_W,
  MAX_COMPRESS,
  Ramp3DSnapshot,
  REST_SUSPENSION,
  WHEEL_HALF_SPAN,
  WHEEL_RADIUS,
} from './rampGame';
import { CarLivery, CarLiveryId, RampSegment } from './rampStages';

const S = 0.025; // World pixels -> 3D units
const DECK_Z_DEPTH = 3.35;

export const RAMP_3D_PRESETS: ArcadeCameraPreset[] = [
  {
    id: 'iso',
    label: 'Side 3D',
    position: [0.6, 1.9, 22.8],
    target: [0.6, 0.2, 0],
    fov: 37,
  },
  {
    id: 'drama',
    label: 'Drama',
    position: [-5.8, -0.75, 18.4],
    target: [2.4, 0.4, 0],
    fov: 39,
  },
  {
    id: 'top',
    label: 'Chase',
    position: [-12.0, 3.5, 11.4],
    target: [3.2, -0.3, 0],
    fov: 42,
  },
];

/** Dynamic diagonal gradient sky texture matching Ramp Runner cover art (warm sunset lower-left -> starry sapphire upper-right) */
function createDiagonalSkyTexture(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

interface SupercarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  rearAxleGroup: THREE.Group;
  frontAxleGroup: THREE.Group;
  wheelSpins: THREE.Group[];
  jetCores: THREE.Mesh[];
  jetCyanStreaks: THREE.Mesh[];
  jetOrangeStreaks: THREE.Mesh[];
  underGlow: THREE.Mesh;
  // Livery-controlled PBR & neon materials
  bodyPrimaryMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  bodySecondaryMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  neonPrimaryMat: THREE.MeshBasicMaterial;
  hullEdgeMat: THREE.LineBasicMaterial;
  neonSecondaryMat: THREE.MeshBasicMaterial;
  neonAccentMat: THREE.MeshBasicMaterial;
  jetCoreMat: THREE.MeshBasicMaterial;
  jetCyanStreakMat: THREE.MeshBasicMaterial;
  jetOrangeStreakMat: THREE.MeshBasicMaterial;
  underGlowMat: THREE.MeshBasicMaterial;
}

export function createRamp3DAdapter(getSnapshot: () => Ramp3DSnapshot | null): Arcade3DAdapter {
  let worldGroup: THREE.Group | null = null;
  let stageGroup: THREE.Group | null = null;
  let skyGroup: THREE.Group | null = null;
  let carRig: SupercarRig | null = null;

  let coinMeshes: Array<{ id: number; mesh: THREE.Group; baseY: number; bobOffset: number }> = [];
  let gateEntries: Array<{ id: number; pane: THREE.Mesh; trim: THREE.LineSegments }> = [];

  // Particle instanced pools (shards + sparks/afterburner trails)
  let sparkInst: THREE.InstancedMesh | null = null;
  let shardInst: THREE.InstancedMesh | null = null;
  const MAX_SPARKS = 140;
  const MAX_SHARDS = 96;

  // Sky & cover-art valley backdrop elements
  let skyTexRig: ReturnType<typeof createDiagonalSkyTexture> | null = null;
  let starsPoints: THREE.Points | null = null;
  let starsMat: THREE.PointsMaterial | null = null;
  let moonMesh: THREE.Mesh | null = null;
  let cloudGroups: Array<{ group: THREE.Group; mat: THREE.MeshStandardMaterial; warmBias: number }> = [];
  let mountainGroup: THREE.Group | null = null;
  let cityGroup: THREE.Group | null = null;

  // Shared disposable resources
  let brushedMetalTex: PBRTextureSet | null = null;
  let poolTex: THREE.CanvasTexture | null = null;
  let streakTex: THREE.CanvasTexture | null = null;
  const persistentDisposables: Array<{ dispose: () => void }> = [];
  const stageDisposables: Array<{ dispose: () => void }> = [];

  let builtStageId = -1;
  let activeLiveryId: CarLiveryId | null = null;
  let lastSkyKey = '';

  // Pre-allocated math helpers
  const _dummy = new THREE.Object3D();
  const _color = new THREE.Color();
  const _skyTopCol = new THREE.Color();
  const _skyMidCol = new THREE.Color();
  const _skyBotCol = new THREE.Color();
  const _warmCloud = new THREE.Color('#FFC4B4');
  const _coolCloud = new THREE.Color('#647EB8');

  const trackPersist = <T extends { dispose: () => void }>(item: T): T => {
    persistentDisposables.push(item);
    return item;
  };
  const trackStage = <T extends { dispose: () => void }>(item: T): T => {
    stageDisposables.push(item);
    return item;
  };

  function clearStageObjects(): void {
    if (stageGroup && worldGroup) {
      worldGroup.remove(stageGroup);
    }
    for (const d of stageDisposables) {
      try {
        d.dispose();
      } catch {
        // ignore
      }
    }
    stageDisposables.length = 0;
    coinMeshes = [];
    gateEntries = [];
    stageGroup = null;
  }

  function applyLiveryToCar(rig: SupercarRig, livery: CarLivery): void {
    rig.bodyPrimaryMat.color.set(livery.bodyPrimary);
    rig.bodySecondaryMat.color.set(livery.bodySecondary);
    rig.canopyMat.color.set(livery.canopyHex);
    rig.neonPrimaryMat.color.set(livery.neonPrimary).multiplyScalar(1.36);
    rig.hullEdgeMat.color.set(livery.neonPrimary).multiplyScalar(1.32);
    rig.neonSecondaryMat.color.set(livery.neonSecondary).multiplyScalar(1.36);
    rig.neonAccentMat.color.set(livery.neonAccent).multiplyScalar(1.32);
    rig.jetCoreMat.color.set(livery.jetCore).multiplyScalar(1.52);
    rig.jetCyanStreakMat.color.set(livery.jetCore);
    rig.jetOrangeStreakMat.color.set(livery.jetTrail);
    rig.underGlowMat.color.set(livery.neonPrimary);
    activeLiveryId = livery.id;
  }

  /**
   * Builds the sculpted 3D Cover-Art Neon Supercar (matching cover_ramp_runner_1797185070504.jpg!)
   * Features:
   * - Beveled extruded low-slung mid-engine coupe hull with metallic clearcoat
   * - Electric-cyan, hot-magenta & sunset-gold glowing neon contour trim lines
   * - Smoked glassy wraparound canopy (Tier 1 Fresnel glass)
   * - Slatted rear engine louvers & sculpted side air intakes
   * - Raised dual-strut GT rear wing spoiler with neon edge trim
   * - 4 tri-tone glowing alloy wheels (sunset-gold outer rim, pink inner ring/spokes, cyan hub)
   * - Dual rear jet afterburners firing twin electric-cyan & sunset-orange speed-streak ribbons!
   */
  function buildCoverSupercarRig(isSoftwareGl: boolean, livery: CarLivery): SupercarRig {
    const root = new THREE.Group();
    const chassisGroup = new THREE.Group();
    root.add(chassisGroup);

    const bodyPrimaryMat = trackPersist(
      isSoftwareGl
        ? new THREE.MeshStandardMaterial({
            color: livery.bodyPrimary,
            roughness: 0.28,
            metalness: 0.64,
          })
        : new THREE.MeshPhysicalMaterial({
            color: livery.bodyPrimary,
            roughness: 0.2,
            metalness: 0.68,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.05,
          })
    );

    const bodySecondaryMat = trackPersist(
      new THREE.MeshStandardMaterial({
        color: livery.bodySecondary,
        roughness: 0.26,
        metalness: 0.58,
      })
    );

    const darkAeroMat = trackPersist(
      new THREE.MeshStandardMaterial({
        color: '#0B1022',
        roughness: 0.55,
        metalness: 0.35,
      })
    );

    const tireMat = trackPersist(
      new THREE.MeshStandardMaterial({
        color: '#0D111C',
        roughness: 0.88,
        metalness: 0.05,
      })
    );

    const canopyMat = trackPersist(
      createLuminousGlassMaterial({
        color: livery.canopyHex,
        emissive: livery.neonPrimary,
        emissiveIntensity: 0.24,
        opacity: 0.82,
        roughness: 0.08,
        fresnelColor: livery.neonPrimary,
        fresnelStrength: 0.88,
        isSoftwareGl,
      })
    );

    const neonPrimaryMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(livery.neonPrimary).multiplyScalar(1.36),
        toneMapped: false,
      })
    );
    const neonSecondaryMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(livery.neonSecondary).multiplyScalar(1.36),
        toneMapped: false,
      })
    );
    const neonAccentMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(livery.neonAccent).multiplyScalar(1.32),
        toneMapped: false,
      })
    );
    const headlightMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#E0F2FE').multiplyScalar(1.5),
        toneMapped: false,
      })
    );
    const jetCoreMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(livery.jetCore).multiplyScalar(1.52),
        transparent: true,
        opacity: 0.96,
        toneMapped: false,
      })
    );
    const jetCyanStreakMat = trackPersist(
      new THREE.MeshBasicMaterial({
        map: streakTex,
        color: livery.jetCore,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const jetOrangeStreakMat = trackPersist(
      new THREE.MeshBasicMaterial({
        map: streakTex,
        color: livery.jetTrail,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    // -------------------------------------------------------------------------
    // 1. SCULPTED EXTRUDED MID-ENGINE SUPERCAR HULL (Width along Z: ~0.92)
    // -------------------------------------------------------------------------
    const bodyWidth = 0.86;
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-0.88, -0.16);
    hullShape.lineTo(-0.92, 0.06);
    hullShape.lineTo(-0.74, 0.24);
    hullShape.lineTo(-0.32, 0.42);
    hullShape.lineTo(0.18, 0.41);
    hullShape.lineTo(0.54, 0.2);
    hullShape.lineTo(0.92, 0.07);
    hullShape.lineTo(0.96, -0.1);
    hullShape.lineTo(0.84, -0.2);
    hullShape.lineTo(-0.82, -0.2);
    hullShape.closePath();

    const hullGeo = trackPersist(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: bodyWidth,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 3,
      })
    );
    hullGeo.translate(0, 0, -bodyWidth * 0.5);
    const hullMesh = new THREE.Mesh(hullGeo, bodyPrimaryMat);
    hullMesh.castShadow = !isSoftwareGl;
    chassisGroup.add(hullMesh);

    // Crisp Glowing Electric-Cyan Contour Edges outlining the supercar silhouette!
    const hullEdgeGeo = trackPersist(new THREE.EdgesGeometry(hullGeo, 24));
    const hullEdgeMat = trackPersist(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(livery.neonPrimary).multiplyScalar(1.32),
        toneMapped: false,
      })
    );
    const hullEdgeLine = new THREE.LineSegments(hullEdgeGeo, hullEdgeMat);
    chassisGroup.add(hullEdgeLine);

    // Sculpted Rear Wide-Body Haunches & Front Fender Flares
    const fenderGeo = trackPersist(new THREE.BoxGeometry(0.62, 0.26, 0.14));
    const frontFenderGeo = trackPersist(new THREE.BoxGeometry(0.56, 0.22, 0.12));
    for (const side of [-1, 1]) {
      const rFend = new THREE.Mesh(fenderGeo, bodySecondaryMat);
      rFend.position.set(-0.5, 0.02, side * 0.48);
      chassisGroup.add(rFend);

      const fFend = new THREE.Mesh(frontFenderGeo, bodyPrimaryMat);
      fFend.position.set(0.54, -0.02, side * 0.46);
      chassisGroup.add(fFend);

      // Glowing Neon Cyan Roof-to-Hood Contour Rail on both flanks
      const contourCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.86, 0.14, side * 0.47),
        new THREE.Vector3(-0.32, 0.46, side * 0.36),
        new THREE.Vector3(0.22, 0.44, side * 0.36),
        new THREE.Vector3(0.6, 0.22, side * 0.45),
        new THREE.Vector3(0.94, 0.08, side * 0.42),
      ]);
      const contourTube = new THREE.Mesh(
        trackPersist(new THREE.TubeGeometry(contourCurve, 22, 0.02, 6, false)),
        neonPrimaryMat
      );
      chassisGroup.add(contourTube);

      // Signature Cover-Art Side Air Intake Wedge (Hot Magenta + Sunset Gold trim!)
      const intakeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.28, -0.06, side * 0.51),
        new THREE.Vector3(-0.14, 0.12, side * 0.52),
        new THREE.Vector3(0.32, 0.1, side * 0.51),
        new THREE.Vector3(0.2, -0.08, side * 0.51),
        new THREE.Vector3(-0.28, -0.06, side * 0.51),
      ]);
      const intakeNeon = new THREE.Mesh(
        trackPersist(new THREE.TubeGeometry(intakeCurve, 16, 0.018, 6, false)),
        neonSecondaryMat
      );
      chassisGroup.add(intakeNeon);

      // Lower Sunset-Gold Rocker Skirt & Front Splitter Trim
      const skirtBar = new THREE.Mesh(
        trackPersist(new THREE.BoxGeometry(0.76, 0.036, 0.04)),
        neonAccentMat
      );
      skirtBar.position.set(0.02, -0.19, side * 0.5);
      chassisGroup.add(skirtBar);

      // Front Splitter Gold Accent + Sharp LED Headlight
      const headLight = new THREE.Mesh(
        trackPersist(new THREE.BoxGeometry(0.18, 0.055, 0.16)),
        headlightMat
      );
      headLight.position.set(0.84, 0.07, side * 0.31);
      headLight.rotation.z = -0.26;
      chassisGroup.add(headLight);
    }

    // Front Aero Splitter Lip
    const frontSplitter = new THREE.Mesh(
      trackPersist(new THREE.BoxGeometry(0.18, 0.04, 1.02)),
      neonAccentMat
    );
    frontSplitter.position.set(0.92, -0.17, 0);
    chassisGroup.add(frontSplitter);

    // -------------------------------------------------------------------------
    // 2. GLASSY WRAPAROUND CANOPY & SLATTED REAR ENGINE LOUVERS
    // -------------------------------------------------------------------------
    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(-0.34, 0.2);
    canopyShape.lineTo(-0.22, 0.45);
    canopyShape.lineTo(0.16, 0.44);
    canopyShape.lineTo(0.5, 0.2);
    canopyShape.closePath();
    const canopyGeo = trackPersist(
      new THREE.ExtrudeGeometry(canopyShape, {
        depth: 0.72,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      })
    );
    canopyGeo.translate(0, 0, -0.36);
    const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
    chassisGroup.add(canopyMesh);

    // Slatted Rear Engine Deck Louvers (iconic mid-engine cover-art detail!)
    const louverGeo = trackPersist(new THREE.BoxGeometry(0.09, 0.026, 0.62));
    for (let i = 0; i < 5; i++) {
      const lx = -0.34 - i * 0.11;
      const ly = 0.4 - i * 0.046;
      const slat = new THREE.Mesh(louverGeo, darkAeroMat);
      slat.position.set(lx, ly, 0);
      slat.rotation.z = 0.36;
      chassisGroup.add(slat);

      const slatGlow = new THREE.Mesh(
        trackPersist(new THREE.BoxGeometry(0.02, 0.016, 0.58)),
        neonPrimaryMat
      );
      slatGlow.position.set(lx + 0.03, ly + 0.014, 0);
      chassisGroup.add(slatGlow);
    }

    // -------------------------------------------------------------------------
    // 3. RAISED DUAL-STRUT GT REAR WING SPOILER & TAILLIGHT BAR
    // -------------------------------------------------------------------------
    const strutGeo = trackPersist(new THREE.BoxGeometry(0.12, 0.26, 0.045));
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(strutGeo, darkAeroMat);
      strut.position.set(-0.82, 0.32, side * 0.28);
      strut.rotation.z = 0.32;
      chassisGroup.add(strut);

      // Wing endplates edged in neon cyan
      const endPlate = new THREE.Mesh(
        trackPersist(new THREE.BoxGeometry(0.32, 0.14, 0.032)),
        bodySecondaryMat
      );
      endPlate.position.set(-0.9, 0.45, side * 0.52);
      endPlate.rotation.z = 0.18;
      chassisGroup.add(endPlate);

      const endGlow = new THREE.Mesh(
        trackPersist(new THREE.BoxGeometry(0.33, 0.024, 0.042)),
        neonPrimaryMat
      );
      endGlow.position.set(-0.9, 0.51, side * 0.52);
      endGlow.rotation.z = 0.18;
      chassisGroup.add(endGlow);
    }

    const wingBlade = new THREE.Mesh(
      trackPersist(new THREE.BoxGeometry(0.28, 0.042, 1.04)),
      bodySecondaryMat
    );
    wingBlade.position.set(-0.9, 0.46, 0);
    wingBlade.rotation.z = 0.18;
    chassisGroup.add(wingBlade);

    const wingTrim = new THREE.Mesh(
      trackPersist(new THREE.BoxGeometry(0.03, 0.048, 1.06)),
      neonPrimaryMat
    );
    wingTrim.position.set(-1.03, 0.44, 0);
    chassisGroup.add(wingTrim);

    // Full-Width Rear Magenta Taillight Strip + Rear Diffuser
    const tailBar = new THREE.Mesh(
      trackPersist(new THREE.BoxGeometry(0.06, 0.065, 0.88)),
      neonSecondaryMat
    );
    tailBar.position.set(-0.94, 0.08, 0);
    chassisGroup.add(tailBar);

    const diffuser = new THREE.Mesh(
      trackPersist(new THREE.BoxGeometry(0.14, 0.12, 0.82)),
      darkAeroMat
    );
    diffuser.position.set(-0.88, -0.15, 0);
    chassisGroup.add(diffuser);

    // -------------------------------------------------------------------------
    // 4. DUAL AFTERBURNER JET THRUSTERS + CYAN/ORANGE COVER-ART PLUMES
    // -------------------------------------------------------------------------
    const nozzleGeo = trackPersist(new THREE.CylinderGeometry(0.085, 0.1, 0.16, 12));
    nozzleGeo.rotateZ(Math.PI / 2);
    const jetConeGeo = trackPersist(new THREE.ConeGeometry(0.095, 0.78, 10));
    jetConeGeo.rotateZ(Math.PI / 2);
    jetConeGeo.translate(-0.39, 0, 0);

    const jetCores: THREE.Mesh[] = [];
    const jetCyanStreaks: THREE.Mesh[] = [];
    const jetOrangeStreaks: THREE.Mesh[] = [];

    for (const side of [-1, 1]) {
      const nozzle = new THREE.Mesh(nozzleGeo, darkAeroMat);
      nozzle.position.set(-0.94, -0.08, side * 0.2);
      chassisGroup.add(nozzle);

      const core = new THREE.Mesh(jetConeGeo, jetCoreMat);
      core.position.set(-0.98, -0.08, side * 0.2);
      chassisGroup.add(core);
      jetCores.push(core);

      // Upper electric-cyan speed-streak ribbon
      const cyanRibbon = new THREE.Mesh(
        trackPersist(new THREE.PlaneGeometry(2.15, 0.28)),
        jetCyanStreakMat
      );
      cyanRibbon.position.set(-2.0, -0.05, side * 0.2);
      chassisGroup.add(cyanRibbon);
      jetCyanStreaks.push(cyanRibbon);

      // Lower warm sunset-orange thruster streak ribbon (exact cover-art jet trail!)
      const orangeRibbon = new THREE.Mesh(
        trackPersist(new THREE.PlaneGeometry(2.35, 0.26)),
        jetOrangeStreakMat
      );
      orangeRibbon.position.set(-2.12, -0.16, side * 0.22);
      chassisGroup.add(orangeRibbon);
      jetOrangeStreaks.push(orangeRibbon);
    }

    // -------------------------------------------------------------------------
    // 5. FOUR TRI-TONE GLOWING SUPERCAR WHEELS (Gold Outer + Pink Inner + Cyan Hub)
    // -------------------------------------------------------------------------
    const wheelR = WHEEL_RADIUS * S * 1.1; // ~0.289
    const tireGeo = trackPersist(new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 20));
    tireGeo.rotateX(Math.PI / 2);
    const goldRimGeo = trackPersist(new THREE.TorusGeometry(wheelR * 0.84, 0.026, 8, 22));
    const pinkRimGeo = trackPersist(new THREE.TorusGeometry(wheelR * 0.56, 0.02, 6, 18));
    const spokeGeo = trackPersist(new THREE.BoxGeometry(wheelR * 1.12, 0.026, 0.024));
    const hubGeo = trackPersist(new THREE.CylinderGeometry(0.056, 0.056, 0.26, 12));
    hubGeo.rotateX(Math.PI / 2);

    const wheelSpins: THREE.Group[] = [];

    const makeAxle = (xPos: number) => {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(xPos, -REST_SUSPENSION * S, 0);

      for (const side of [-1, 1]) {
        const wSpin = new THREE.Group();
        wSpin.position.set(0, 0, side * 0.47);

        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.castShadow = !isSoftwareGl;
        wSpin.add(tire);

        // Tri-tone glowing rims on outer face
        const faceZ = side * 0.125;
        const goldRim = new THREE.Mesh(goldRimGeo, neonAccentMat);
        goldRim.position.z = faceZ;
        wSpin.add(goldRim);

        const pinkRim = new THREE.Mesh(pinkRimGeo, neonSecondaryMat);
        pinkRim.position.z = faceZ + side * 0.005;
        wSpin.add(pinkRim);

        for (let s = 0; s < 5; s++) {
          const sp = new THREE.Mesh(spokeGeo, neonSecondaryMat);
          sp.position.z = faceZ;
          sp.rotation.z = (s / 5) * Math.PI;
          wSpin.add(sp);
        }

        const hub = new THREE.Mesh(hubGeo, neonPrimaryMat);
        wSpin.add(hub);

        axleGroup.add(wSpin);
        wheelSpins.push(wSpin);
      }

      root.add(axleGroup);
      return axleGroup;
    };

    const rearAxleGroup = makeAxle(-WHEEL_HALF_SPAN * S);
    const frontAxleGroup = makeAxle(WHEEL_HALF_SPAN * S);

    // Subtle grounded cyan under-car neon pool (toneMapped: true so zero hazy bloom washout!)
    const underGlowMat = trackPersist(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        color: livery.neonPrimary,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: true,
      })
    );
    const underGlow = new THREE.Mesh(trackPersist(new THREE.PlaneGeometry(2.5, 1.5)), underGlowMat);
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.set(0, -0.58, 0);
    root.add(underGlow);

    const rig: SupercarRig = {
      root,
      chassisGroup,
      rearAxleGroup,
      frontAxleGroup,
      wheelSpins,
      jetCores,
      jetCyanStreaks,
      jetOrangeStreaks,
      underGlow,
      bodyPrimaryMat,
      bodySecondaryMat,
      canopyMat,
      neonPrimaryMat,
      hullEdgeMat,
      neonSecondaryMat,
      neonAccentMat,
      jetCoreMat,
      jetCyanStreakMat,
      jetOrangeStreakMat,
      underGlowMat,
    };
    applyLiveryToCar(rig, livery);
    return rig;
  }

  /**
   * Builds the cover-art 3D Steel-Truss Viaducts with twin electric-cyan road strips,
   * golden-amber side rail LEDs, neon-outlined truss bracing, frosted glass stunt gates,
   * refractive golden sky-rings, and stadium finish gantry!
   */
  function rebuildStageGeometry(snap: Ramp3DSnapshot, isSoftwareGl: boolean): void {
    clearStageObjects();
    if (!worldGroup) return;

    stageGroup = new THREE.Group();
    worldGroup.add(stageGroup);

    const roadMat = trackStage(
      new THREE.MeshStandardMaterial({
        color: '#25264A',
        map: brushedMetalTex?.map ?? null,
        bumpMap: brushedMetalTex?.bumpMap ?? null,
        bumpScale: 0.035,
        roughness: 0.38,
        metalness: 0.56,
      })
    );
    const steelMat = trackStage(
      new THREE.MeshStandardMaterial({
        color: '#191E3A',
        roughness: 0.45,
        metalness: 0.68,
      })
    );
    const trussMat = trackStage(
      new THREE.MeshStandardMaterial({
        color: '#2A3058',
        roughness: 0.42,
        metalness: 0.74,
      })
    );
    const trussGoldMat = trackStage(
      new THREE.MeshStandardMaterial({
        color: '#C89B54',
        roughness: 0.35,
        metalness: 0.72,
      })
    );
    const glassBridgeMat = trackStage(
      createFrostedAcrylicMaterial({
        color: '#38BDF8',
        emissive: '#0284C7',
        emissiveIntensity: 0.34,
        opacity: 0.64,
        roughness: 0.2,
        isSoftwareGl,
      })
    );
    const amberDashMat = trackStage(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FBBF24').multiplyScalar(1.32),
        toneMapped: false,
      })
    );
    const trussCyanNeonMat = trackStage(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#00E5FF').multiplyScalar(1.22),
        toneMapped: false,
      })
    );
    const trussPinkNeonMat = trackStage(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#E879F9').multiplyScalar(1.18),
        toneMapped: false,
      })
    );

    const railColors: Record<RampSegment['kind'], string> = {
      SLOPE: '#00F0FF',
      FLAT: '#38BDF8',
      LAUNCH: '#00F0FF',
      TURBO: '#FF2E93',
      SPRING: '#FACC15',
      GLASS_BRIDGE: '#67E8F9',
    };
    const railMats: Partial<Record<RampSegment['kind'], THREE.MeshBasicMaterial>> = {};
    const getRailMat = (kind: RampSegment['kind']) => {
      if (!railMats[kind]) {
        railMats[kind] = trackStage(
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(railColors[kind]).multiplyScalar(1.32),
            toneMapped: false,
          })
        );
      }
      return railMats[kind]!;
    };

    const unitBox = trackStage(new THREE.BoxGeometry(1, 1, 1));
    const dashGeo = trackStage(new THREE.BoxGeometry(0.68, 0.14, 0.08));
    const springCoilGeo = trackStage(new THREE.TorusGeometry(0.32, 0.055, 8, 18));
    springCoilGeo.rotateX(Math.PI / 2);

    // 1. Ramp Segments + Cover-Art Steel Truss Viaducts
    for (const seg of snap.segments) {
      const x1 = seg.x1 * S;
      const y1 = -seg.y1 * S;
      const x2 = seg.x2 * S;
      const y2 = -seg.y2 * S;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const cx = (x1 + x2) * 0.5;
      const cy = (y1 + y2) * 0.5;

      const isGlass = seg.kind === 'GLASS_BRIDGE';
      const deckH = isGlass ? 0.24 : 0.44;
      const deckW = isGlass ? DECK_Z_DEPTH * 0.88 : DECK_Z_DEPTH;

      const segRoot = new THREE.Group();
      segRoot.position.set(cx, cy, 0);
      segRoot.rotation.z = angle;

      // Dark violet-indigo metallic roadbed slab
      const deck = new THREE.Mesh(unitBox, isGlass ? glassBridgeMat : roadMat);
      deck.scale.set(len, deckH, deckW);
      deck.position.set(0, -deckH * 0.5, 0);
      deck.receiveShadow = !isSoftwareGl;
      segRoot.add(deck);

      // Twin blazing Electric-Cyan Center Lane Strips (directly matching Ramp Runner cover art!)
      const rMat = getRailMat(seg.kind);
      for (const lz of [-deckW * 0.19, deckW * 0.19]) {
        const laneStrip = new THREE.Mesh(unitBox, rMat);
        laneStrip.scale.set(len, 0.055, 0.15);
        laneStrip.position.set(0, 0.02, lz);
        segRoot.add(laneStrip);
      }

      if (!isGlass) {
        // Thick metallic outer side guardrails + glowing golden-amber side LED dash lights!
        for (const sz of [-deckW * 0.5 + 0.12, deckW * 0.5 - 0.12]) {
          const curb = new THREE.Mesh(unitBox, steelMat);
          curb.scale.set(len, 0.32, 0.24);
          curb.position.set(0, 0.12, sz);
          segRoot.add(curb);

          // Top cyan edge line along guardrail lip
          const curbLip = new THREE.Mesh(unitBox, trussCyanNeonMat);
          curbLip.scale.set(len, 0.045, 0.06);
          curbLip.position.set(0, 0.29, sz);
          segRoot.add(curbLip);
        }

        // Warm golden-amber side dash blocks running along the outer guardrail face (cover art detail!)
        const dashCount = Math.max(2, Math.floor(len / 1.55));
        for (let p = 0; p < dashCount; p++) {
          const px = -len * 0.5 + (p + 0.5) * (len / dashCount);
          const dash = new THREE.Mesh(dashGeo, amberDashMat);
          dash.position.set(px, 0.1, deckW * 0.51);
          segRoot.add(dash);
        }

        // Launch kicker golden-amber lip cap so kickers pop like the cover ramp!
        if (seg.kind === 'LAUNCH') {
          const lipCap = new THREE.Mesh(unitBox, amberDashMat);
          lipCap.scale.set(0.24, 0.34, deckW + 0.1);
          lipCap.position.set(len * 0.5 - 0.12, 0.08, 0);
          segRoot.add(lipCap);
        }
      }

      // Turbo Strip hot-magenta neon chevrons
      if (seg.kind === 'TURBO') {
        const chevCount = Math.max(3, Math.floor(len / 1.65));
        for (let c = 0; c < chevCount; c++) {
          const px = -len * 0.42 + (c / Math.max(1, chevCount - 1)) * len * 0.84;
          for (const side of [-1, 1]) {
            const bar = new THREE.Mesh(unitBox, rMat);
            bar.scale.set(0.56, 0.05, 0.13);
            bar.position.set(px, 0.04, side * 0.28);
            bar.rotation.y = side * 0.58;
            segRoot.add(bar);
          }
        }
      }

      // Spring Jump Pad coiled rings
      if (seg.kind === 'SPRING') {
        for (let coil = 0; coil < 3; coil++) {
          const sp = new THREE.Mesh(springCoilGeo, rMat);
          sp.position.set(0, -0.25 - coil * 0.2, 0);
          segRoot.add(sp);
        }
      }

      // End bumper walls
      if (seg.hasLeftWall) {
        const lw = new THREE.Mesh(unitBox, steelMat);
        lw.scale.set(0.35, 1.7, deckW);
        lw.position.set(-len * 0.5 - 0.16, 0.72, 0);
        segRoot.add(lw);
      }
      if (seg.hasRightWall) {
        const rw = new THREE.Mesh(unitBox, steelMat);
        rw.scale.set(0.35, 1.7, deckW);
        rw.position.set(len * 0.5 + 0.16, 0.72, 0);
        segRoot.add(rw);
      }

      stageGroup.add(segRoot);

      // Cover-Art Steel-Truss Support Piers with Warm Gold Outer Trim & Cyan/Magenta Neon Bracing!
      if (!isGlass) {
        const pierCount = Math.max(2, Math.floor(len / 3.8) + 1);
        const pierH = 12.5;
        for (let i = 0; i < pierCount; i++) {
          const t = i / Math.max(1, pierCount - 1);
          const px = x1 + dx * t;
          const py = y1 + dy * t - deckH;

          for (const pz of [-deckW * 0.42, deckW * 0.42]) {
            const pier = new THREE.Mesh(unitBox, i === pierCount - 1 && seg.kind === 'LAUNCH' ? trussGoldMat : trussMat);
            pier.scale.set(0.28, pierH, 0.28);
            pier.position.set(px, py - pierH * 0.5, pz);
            stageGroup.add(pier);
          }

          // Glowing cyan accent strip running down front pier face
          const pierNeon = new THREE.Mesh(
            unitBox,
            i % 2 === 0 ? trussCyanNeonMat : trussPinkNeonMat
          );
          pierNeon.scale.set(0.06, pierH * 0.6, 0.06);
          pierNeon.position.set(px, py - pierH * 0.3, deckW * 0.48);
          stageGroup.add(pierNeon);

          // Cross-beam between front & back piers
          const tie = new THREE.Mesh(unitBox, trussMat);
          tie.scale.set(0.2, 0.2, deckW * 0.84);
          tie.position.set(px, py - 1.7, 0);
          stageGroup.add(tie);

          // Diagonal steel truss X-bracing with subtle cyan edge accent
          if (i < pierCount - 1) {
            const nt = (i + 1) / Math.max(1, pierCount - 1);
            const nx = x1 + dx * nt;
            const ny = y1 + dy * nt - deckH;
            const bx = (px + nx) * 0.5;
            const by = (py + ny) * 0.5 - 1.55;
            const span = Math.hypot(nx - px, 2.5);
            const diagAngle = Math.atan2(2.5, nx - px);
            for (const dir of [-1, 1]) {
              const diag = new THREE.Mesh(unitBox, trussMat);
              diag.scale.set(span, 0.14, 0.14);
              diag.position.set(bx, by, deckW * 0.39);
              diag.rotation.z = dir * diagAngle;
              stageGroup.add(diag);
            }
          }
        }
      }
    }

    // 2. Mid-Air Frosted Glass Stunt Gates (Tier 2 Frosted Acrylic + Glowing Frame)
    for (const g of snap.gates) {
      const gx = g.x * S;
      const gy = -g.y * S;
      const gh = g.height * S;
      const gw = DECK_Z_DEPTH * 0.92;

      const gateGroup = new THREE.Group();
      gateGroup.position.set(gx, gy, 0);

      for (const sz of [-gw * 0.5, gw * 0.5]) {
        const stanchion = new THREE.Mesh(unitBox, trussMat);
        stanchion.scale.set(0.18, gh + 0.4, 0.18);
        stanchion.position.set(0, 0, sz);
        gateGroup.add(stanchion);
      }
      const topBar = new THREE.Mesh(unitBox, trussMat);
      topBar.scale.set(0.22, 0.2, gw + 0.25);
      topBar.position.set(0, gh * 0.5 + 0.15, 0);
      gateGroup.add(topBar);

      const paneGeo = trackStage(new THREE.BoxGeometry(0.12, gh, gw - 0.18));
      const paneMat = trackStage(
        createFrostedAcrylicMaterial({
          color: '#E0F2FE',
          emissive: g.color,
          emissiveIntensity: 0.34,
          opacity: 0.56,
          roughness: 0.24,
          isSoftwareGl,
        })
      );
      const pane = new THREE.Mesh(paneGeo, paneMat);
      pane.visible = !g.broken;
      gateGroup.add(pane);

      const edgesGeo = trackStage(new THREE.EdgesGeometry(paneGeo));
      const edgesMat = trackStage(
        new THREE.LineBasicMaterial({
          color: new THREE.Color(g.color).multiplyScalar(1.35),
          toneMapped: false,
        })
      );
      const trim = new THREE.LineSegments(edgesGeo, edgesMat);
      trim.visible = !g.broken;
      gateGroup.add(trim);

      stageGroup.add(gateGroup);
      gateEntries.push({ id: g.id, pane, trim });
    }

    // 3. Refractive Crystal Sky-Rings (Tier 3 Refractive Hero Glass)
    const ringGeo = trackStage(new THREE.TorusGeometry(0.36, 0.095, 10, 22));
    const innerRingGeo = trackStage(new THREE.TorusGeometry(0.26, 0.028, 6, 18));
    const coinGlassMat = trackStage(
      createRefractiveHeroGlassMaterial({
        color: '#FBBF24',
        attenuationColor: '#F59E0B',
        emissive: '#D97706',
        emissiveIntensity: 0.36,
        ior: 1.62,
        thickness: 0.8,
        roughness: 0.08,
        isSoftwareGl,
      })
    );
    const coinCoreMat = trackStage(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FEF08A').multiplyScalar(1.35),
        toneMapped: false,
      })
    );

    for (const c of snap.coins) {
      const cg = new THREE.Group();
      const baseY = -c.y * S;
      cg.position.set(c.x * S, baseY, 0);
      cg.visible = !c.collected;

      const outer = new THREE.Mesh(ringGeo, coinGlassMat);
      const inner = new THREE.Mesh(innerRingGeo, coinCoreMat);
      cg.add(outer, inner);
      stageGroup.add(cg);
      coinMeshes.push({ id: c.id, mesh: cg, baseY, bobOffset: c.bobOffset });
    }

    // 4. Sculpted Stadium Finish Gantry
    const fx = snap.finishX * S;
    const fy = -snap.finishY * S;
    const finGantry = new THREE.Group();
    finGantry.position.set(fx, fy, 0);
    const finGlowMat = trackStage(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#34D399').multiplyScalar(1.42),
        toneMapped: false,
      })
    );
    for (const sz of [-DECK_Z_DEPTH * 0.52, DECK_Z_DEPTH * 0.52]) {
      const col = new THREE.Mesh(unitBox, trussMat);
      col.scale.set(0.34, 4.0, 0.34);
      col.position.set(0, 2.0, sz);
      finGantry.add(col);

      const strip = new THREE.Mesh(unitBox, finGlowMat);
      strip.scale.set(0.12, 3.8, 0.12);
      strip.position.set(-0.18, 2.0, sz);
      finGantry.add(strip);
    }
    const headerBeam = new THREE.Mesh(unitBox, trussMat);
    headerBeam.scale.set(0.55, 0.65, DECK_Z_DEPTH + 0.6);
    headerBeam.position.set(0, 4.0, 0);
    finGantry.add(headerBeam);
    const headerNeon = new THREE.Mesh(unitBox, finGlowMat);
    headerNeon.scale.set(0.6, 0.18, DECK_Z_DEPTH + 0.5);
    headerNeon.position.set(0, 3.82, 0);
    finGantry.add(headerNeon);

    stageGroup.add(finGantry);
    builtStageId = snap.stageBuildId;
  }

  /**
   * Builds the exact Ramp Runner Cover-Art Sky & Horizon World:
   * - Diagonal sunset-peach (lower-left) to deep sapphire starry night (upper-right) backdrop
   * - Sculpted glowing crescent moon (true crescent shape!) & crisp starfield
   * - Warm coral-tinted left clouds & cool indigo-moonlit right clouds
   * - Layered twilight mountain ridges & coastal city valley skyline with neon accents
   */
  function buildSkyAndBackdrop(scene: THREE.Scene): void {
    skyGroup = new THREE.Group();
    scene.add(skyGroup);

    // 1. Diagonal Sunset-to-Starry-Night Sky Backdrop Plane
    skyTexRig = createDiagonalSkyTexture();
    trackPersist(skyTexRig.tex);
    const skyWallMat = trackPersist(
      new THREE.MeshBasicMaterial({
        map: skyTexRig.tex,
        depthWrite: false,
        fog: false,
      })
    );
    const skyWall = new THREE.Mesh(trackPersist(new THREE.PlaneGeometry(185, 98)), skyWallMat);
    skyWall.position.set(0, 4, -44);
    skyGroup.add(skyWall);

    // 2. Twinkling Starfield (concentrated across upper-center & upper-right night sky!)
    const starCount = 150;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = -20 + (((i * 197 + 53) % 1000) / 1000) * 85;
      starPos[i * 3 + 1] = 0 + (((i * 113 + 29) % 1000) / 1000) * 28;
      starPos[i * 3 + 2] = -39 - (i % 4);
    }
    const starGeo = trackPersist(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsMat = trackPersist(
      new THREE.PointsMaterial({
        color: '#E0F2FE',
        size: 0.24,
        transparent: true,
        opacity: 0.85,
        fog: false,
      })
    );
    starsPoints = new THREE.Points(starGeo, starsMat);
    skyGroup.add(starsPoints);

    // 3. True Sculpted Crescent Moon (upper-right sky, matching cover art!)
    const crescentShape = new THREE.Shape();
    crescentShape.absarc(0, 0, 1.85, 0.65, Math.PI * 2 - 0.55, false);
    crescentShape.absarc(0.75, 0.35, 1.52, Math.PI * 2 - 0.78, 0.88, true);
    const moonGeo = trackPersist(new THREE.ShapeGeometry(crescentShape, 24));
    const moonMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#E0F2FE').multiplyScalar(1.25),
        transparent: true,
        opacity: 0.95,
        fog: false,
        toneMapped: false,
      })
    );
    moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(17.5, 9.5, -36);
    skyGroup.add(moonMesh);

    // 4. Sculpted Layered Clouds (warm peach-pink on left sunset, cool slate-blue on right night!)
    const puffGeo = trackPersist(new THREE.IcosahedronGeometry(1.0, 1));
    cloudGroups = [];
    for (let i = 0; i < 12; i++) {
      const startX = -44 + i * 8.4;
      const warmBias = THREE.MathUtils.clamp(1 - (startX + 44) / 96, 0, 1);
      const cMat = trackPersist(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color().lerpColors(_coolCloud, _warmCloud, warmBias),
          roughness: 0.92,
          metalness: 0.0,
          fog: false,
        })
      );
      const cg = new THREE.Group();
      const sc = 0.95 + (i % 3) * 0.44;
      const puffs: Array<[number, number, number, number]> = [
        [-1.35, -0.1, 0, 0.95],
        [-0.2, 0.48, 0.1, 1.28],
        [1.08, 0.12, -0.1, 1.02],
        [1.95, -0.2, 0, 0.74],
      ];
      for (const [px, py, pz, pr] of puffs) {
        const m = new THREE.Mesh(puffGeo, cMat);
        m.position.set(px * sc, py * sc, pz * sc);
        m.scale.set(pr * sc * 1.2, pr * sc * 0.68, pr * sc * 0.8);
        cg.add(m);
      }
      cg.position.set(startX, 4.2 + (i % 4) * 2.4, -19 - (i % 3) * 5.2);
      skyGroup.add(cg);
      cloudGroups.push({ group: cg, mat: cMat, warmBias });
    }

    // 5. Distant Layered Mountain Ridges across the sunset horizon
    mountainGroup = new THREE.Group();
    const ridgeGeo = trackPersist(new THREE.ConeGeometry(7.2, 7.5, 5));
    const ridgeMat = trackPersist(
      new THREE.MeshStandardMaterial({
        color: '#342B5E',
        roughness: 0.92,
        metalness: 0.04,
        fog: true,
      })
    );
    for (let i = 0; i < 16; i++) {
      const peak = new THREE.Mesh(ridgeGeo, ridgeMat);
      const scaleH = 0.7 + Math.abs(Math.sin(i * 1.4)) * 1.1;
      peak.scale.set(1.25 + (i % 3) * 0.35, scaleH, 0.5);
      peak.position.set(-56 + i * 7.8, -11.5 + scaleH * 2.5, -31 - (i % 2) * 3);
      mountainGroup.add(peak);
    }
    skyGroup.add(mountainGroup);

    // 6. Coastal Valley City Skyline with Neon Cyan & Magenta Architectural Edges!
    cityGroup = new THREE.Group();
    const towerMat = trackPersist(
      new THREE.MeshStandardMaterial({
        color: '#131A38',
        roughness: 0.75,
        metalness: 0.35,
        fog: true,
      })
    );
    const cyanWinMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.56,
      })
    );
    const pinkWinMat = trackPersist(
      new THREE.MeshBasicMaterial({
        color: '#F472B6',
        transparent: true,
        opacity: 0.5,
      })
    );
    const bGeo = trackPersist(new THREE.BoxGeometry(1, 1, 1));
    for (let i = 0; i < 28; i++) {
      const bx = -58 + i * 4.4;
      const bw = 1.8 + (i % 3) * 0.75;
      const bh = 4.6 + Math.abs(Math.sin(i * 1.7)) * 9.5;
      const bz = -24 - (i % 4) * 2.4;
      const tower = new THREE.Mesh(bGeo, towerMat);
      tower.scale.set(bw, bh, 1.8);
      tower.position.set(bx, -14.8 + bh * 0.5, bz);
      cityGroup.add(tower);

      const band = new THREE.Mesh(bGeo, i % 3 === 0 ? pinkWinMat : cyanWinMat);
      band.scale.set(bw * 0.76, 0.22, 0.1);
      band.position.set(bx, -14.8 + bh - 0.9, bz + 0.96);
      cityGroup.add(band);
    }
    skyGroup.add(cityGroup);
  }

  function updateSkyBackdrop(snap: Ramp3DSnapshot, ctx: Arcade3DContext): void {
    if (!skyTexRig) return;
    const { topRgb, midRgb, botRgb, starAlpha } = snap.sky;
    const key = `${topRgb.join(',')}|${midRgb.join(',')}|${botRgb.join(',')}`;
    if (key !== lastSkyKey) {
      lastSkyKey = key;

      // Blend cover-art signature sunset-to-starry-night diagonal gradient with live sky cycle!
      _skyTopCol.setRGB(topRgb[0] / 255, topRgb[1] / 255, topRgb[2] / 255);
      _skyMidCol.setRGB(midRgb[0] / 255, midRgb[1] / 255, midRgb[2] / 255);
      _skyBotCol.setRGB(botRgb[0] / 255, botRgb[1] / 255, botRgb[2] / 255);

      const g = skyTexRig.ctx.createLinearGradient(0, 246, 224, 12);
      g.addColorStop(0.0, `#${_skyBotCol.getHexString()}`);
      g.addColorStop(0.36, `#${_skyMidCol.getHexString()}`);
      g.addColorStop(0.76, `#${_skyTopCol.getHexString()}`);
      g.addColorStop(1.0, '#071436');
      skyTexRig.ctx.fillStyle = g;
      skyTexRig.ctx.fillRect(0, 0, 256, 256);
      skyTexRig.tex.needsUpdate = true;

      ctx.setAtmosphere({
        backgroundHex: `#${_skyTopCol.getHexString()}`,
        fogHex: `#${_skyMidCol.getHexString()}`,
        fogDensity: 0.0072,
        keyLightHex: starAlpha > 0.65 ? '#E0ECFF' : '#FFE8CE',
        keyLightIntensity: 1.72,
        rimLightHex: snap.livery.neonPrimary,
        rimLightIntensity: 0.85,
        hemiSkyHex: `#${_skyMidCol.getHexString()}`,
        hemiGroundHex: '#121633',
        hemiIntensity: 0.52,
        envIntensity: 0.68,
        exposure: 1.05,
      });
    }

    if (starsMat) {
      starsMat.opacity = Math.max(0.25, starAlpha * 0.92);
    }
    if (moonMesh) {
      moonMesh.visible = true;
      moonMesh.position.x = 17.5 - ((snap.camX * 0.001) % 6);
    }

    // Parallax clouds dynamically tint warm coral on left sunset & cool slate-blue on right night!
    const span = 100;
    for (let i = 0; i < cloudGroups.length; i++) {
      const entry = cloudGroups[i];
      const parallax = i % 2 === 0 ? 0.005 : 0.009;
      const rawX = (-44 + i * 8.4 - snap.camX * parallax - snap.elapsed * 0.28) % span;
      const cx = rawX < -50 ? rawX + span : rawX;
      entry.group.position.x = cx;
      const warmT = THREE.MathUtils.clamp(1 - (cx + 42) / 74, 0, 1);
      entry.mat.color.lerpColors(_coolCloud, _warmCloud, warmT);
    }

    if (mountainGroup) {
      mountainGroup.position.x = -((snap.camX * 0.004) % 15.6);
    }
    if (cityGroup) {
      cityGroup.position.x = -((snap.camX * 0.0075) % 17.6);
    }
  }

  return {
    onInit: (ctx: Arcade3DContext) => {
      brushedMetalTex = createBrushedMetalTextureSet('#25284E', false);
      poolTex = trackPersist(createSoftLightPoolTexture());
      streakTex = trackPersist(createSpeedStreakTexture());

      worldGroup = new THREE.Group();
      ctx.rootGroup.add(worldGroup);

      buildSkyAndBackdrop(ctx.scene);

      // Instanced particle pools inside worldGroup
      const sparkGeo = trackPersist(new THREE.OctahedronGeometry(0.11, 0));
      const sparkMat = trackPersist(
        new THREE.MeshBasicMaterial({
          color: '#FFFFFF',
          toneMapped: false,
        })
      );
      sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
      sparkInst.frustumCulled = false;
      sparkInst.count = 0;
      worldGroup.add(sparkInst);

      const shardGeo = trackPersist(new THREE.TetrahedronGeometry(0.22, 0));
      const shardMat = trackPersist(
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.12,
          metalness: 0.18,
          emissive: '#38BDF8',
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.88,
        })
      );
      shardInst = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHARDS);
      shardInst.frustumCulled = false;
      shardInst.count = 0;
      worldGroup.add(shardInst);

      const snap = getSnapshot();
      if (snap) {
        carRig = buildCoverSupercarRig(ctx.isSoftwareGl, snap.livery);
        worldGroup.add(carRig.root);

        rebuildStageGeometry(snap, ctx.isSoftwareGl);
        updateSkyBackdrop(snap, ctx);
      }
    },

    onFrame: (ctx: Arcade3DContext) => {
      const snap = getSnapshot();
      if (!snap) return;

      if (!carRig && worldGroup) {
        carRig = buildCoverSupercarRig(ctx.isSoftwareGl, snap.livery);
        worldGroup.add(carRig.root);
      }
      if (snap.stageBuildId !== builtStageId) {
        rebuildStageGeometry(snap, ctx.isSoftwareGl);
      }
      if (carRig && snap.livery.id !== activeLiveryId) {
        applyLiveryToCar(carRig, snap.livery);
      }

      // 1. Shift world container smoothly to track camera focus
      const viewW = BASE_VIEW_W / snap.camZoom;
      const viewH = BASE_VIEW_H / snap.camZoom;
      const camCenterX = snap.camX + viewW * 0.5;
      const camCenterY = snap.camY + viewH * 0.5;
      if (worldGroup) {
        worldGroup.position.set(-camCenterX * S, camCenterY * S, 0);
      }

      // 2. Sync Cover-Art Neon Supercar pose, dual-wheel suspension, spinning tri-tone rims & twin jets!
      const carWorldX = snap.bikeX * S;
      const carWorldY = -snap.bikeY * S;

      if (carRig) {
        carRig.root.position.set(carWorldX, carWorldY, 0);
        carRig.root.rotation.z = -snap.bikeAngle;

        const avgComp = (snap.rearCompress + snap.frontCompress) * 0.5;
        carRig.chassisGroup.position.y = -avgComp * 0.1;

        const rearY = -(REST_SUSPENSION - snap.rearCompress * MAX_COMPRESS) * S;
        const frontY = -(REST_SUSPENSION - snap.frontCompress * MAX_COMPRESS) * S;
        carRig.rearAxleGroup.position.y = rearY;
        carRig.frontAxleGroup.position.y = frontY;

        for (let i = 0; i < carRig.wheelSpins.length; i++) {
          carRig.wheelSpins[i].rotation.z = -snap.wheelSpin;
        }

        // Animate twin cyan-plasma + sunset-orange afterburner ribbons!
        const flicker = Math.sin(snap.elapsed * 38) * 0.16 + Math.cos(snap.elapsed * 55) * 0.08;
        const thrust = snap.boostTimer > 0 ? 1.8 : snap.gasHeld ? 1.25 : !snap.grounded ? 1.05 : 0.7;
        for (let i = 0; i < carRig.jetCores.length; i++) {
          carRig.jetCores[i].scale.set(Math.max(0.45, thrust + flicker), 1, 1);
          carRig.jetCyanStreaks[i].scale.set(Math.max(0.55, thrust * 1.15 + flicker), 1, 1);
          carRig.jetOrangeStreaks[i].scale.set(Math.max(0.5, thrust * 1.22 - flicker * 0.5), 1, 1);
          carRig.jetCyanStreaks[i].visible = thrust > 0.65;
          carRig.jetOrangeStreaks[i].visible = thrust > 0.65;
        }

        carRig.underGlow.visible = snap.grounded;
        carRig.underGlowMat.opacity = snap.boostTimer > 0 ? 0.52 : 0.32;
      }

      // 3. Spin & bob Refractive Crystal Sky-Rings
      for (let i = 0; i < coinMeshes.length; i++) {
        const entry = coinMeshes[i];
        const coin = snap.coins[i];
        if (!coin) continue;
        entry.mesh.visible = !coin.collected;
        if (!coin.collected) {
          entry.mesh.position.y = entry.baseY + Math.sin(snap.elapsed * 4 + entry.bobOffset) * 0.14;
          entry.mesh.rotation.y = snap.elapsed * 2.4 + entry.bobOffset;
        }
      }

      // 4. Sync Shatterable Frosted Glass Stunt Gates
      for (let i = 0; i < gateEntries.length; i++) {
        const entry = gateEntries[i];
        const gate = snap.gates[i];
        if (!gate) continue;
        const intact = !gate.broken;
        entry.pane.visible = intact;
        entry.trim.visible = intact;
      }

      // 5. Sync Instanced Sparks & Tumbling 3D Crystal Glass Shards
      if (sparkInst && shardInst) {
        let sCount = 0;
        let shCount = 0;
        for (let i = 0; i < snap.particles.length; i++) {
          const p = snap.particles[i];
          const alpha = Math.max(0.05, p.life / p.maxLife);
          if (p.kind === 'SHARD') {
            if (shCount >= MAX_SHARDS) continue;
            _dummy.position.set(p.x * S, -p.y * S, ((i % 7) - 3) * 0.34);
            _dummy.rotation.set((p.rot ?? 0) * 0.8, (p.rot ?? 0) * 1.3, p.rot ?? 0);
            const sc = p.r * 0.14 * (0.4 + alpha * 0.7);
            _dummy.scale.set(sc * 1.3, sc * 0.8, sc * 0.35);
            _dummy.updateMatrix();
            shardInst.setMatrixAt(shCount, _dummy.matrix);
            _color.set(p.color);
            shardInst.setColorAt(shCount, _color);
            shCount++;
          } else {
            if (sCount >= MAX_SPARKS) continue;
            _dummy.position.set(p.x * S, -p.y * S, ((i % 5) - 2) * 0.14);
            _dummy.rotation.set(i * 0.4, snap.elapsed * 6, 0);
            const sc = Math.max(0.16, p.r * 0.17 * alpha);
            _dummy.scale.setScalar(sc);
            _dummy.updateMatrix();
            sparkInst.setMatrixAt(sCount, _dummy.matrix);
            _color.set(p.color).multiplyScalar(1.3);
            sparkInst.setColorAt(sCount, _color);
            sCount++;
          }
        }
        sparkInst.count = sCount;
        sparkInst.instanceMatrix.needsUpdate = true;
        if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;

        shardInst.count = shCount;
        shardInst.instanceMatrix.needsUpdate = true;
        if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
      }

      // 6. Update diagonal twilight sky, moon, clouds & skyline
      updateSkyBackdrop(snap, ctx);

      // 7. Cinematic Slow-Mo Stunt Cam Focus Zoom & Landing Micro-Shake
      const carLocalX = carWorldX - camCenterX * S;
      const carLocalY = carWorldY + camCenterY * S;
      const shake = snap.landingShake * 0.038;
      if (snap.slowMoZoom > 0.015 || shake > 0.004) {
        ctx.setFocusTarget({
          x: carLocalX,
          y: carLocalY + 0.28,
          z: 0,
          zoom: snap.slowMoZoom * 0.62,
          shake,
        });
      } else {
        ctx.setFocusTarget(null);
      }
    },

    onDispose: () => {
      clearStageObjects();
      if (brushedMetalTex) {
        brushedMetalTex.dispose();
        brushedMetalTex = null;
      }
      for (const d of persistentDisposables) {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      }
      persistentDisposables.length = 0;
      worldGroup = null;
      skyGroup = null;
      carRig = null;
      sparkInst = null;
      shardInst = null;
      skyTexRig = null;
      starsPoints = null;
      starsMat = null;
      moonMesh = null;
      cloudGroups = [];
      mountainGroup = null;
      cityGroup = null;
      builtStageId = -1;
      activeLiveryId = null;
      lastSkyKey = '';
    },
  };
}
