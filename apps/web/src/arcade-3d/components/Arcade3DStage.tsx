import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  createArcadeStudioBackdrop,
  StudioBackdropPreset,
  StudioBackdropRig,
} from '../game/arcade3DKit';
import {
  getPlatformVisualSettings,
  subscribePlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';
import { computePortraitFov } from '../../components/hud/responsive-stage';
import { useStudioProject3D } from './Platform3DWrapper';

const REF_STUDIO_LIGHTING = 1.06;
const REF_NEON_RIM = 0.55;
const REF_NEON_GLOW = 0.42;

export type CameraPresetId = 'iso' | 'drama' | 'top';

export interface ArcadeCameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface Arcade3DFocusTarget {
  x: number;
  y?: number;
  z: number;
  /** 0..1 zoom intensity pulling camera smoothly toward the focus point */
  zoom: number;
  /** Optional vertical pan offset added to both camera and target (e.g. tall vertical towers) */
  panY?: number;
  /** Optional micro camera shake magnitude in world units */
  shake?: number;
}

export interface Arcade3DAtmosphere {
  backgroundHex: string;
  fogHex: string;
  fogDensity?: number;
  keyLightHex?: string;
  keyLightIntensity?: number;
  rimLightHex?: string;
  rimLightIntensity?: number;
  hemiSkyHex?: string;
  hemiGroundHex?: string;
  hemiIntensity?: number;
  envIntensity?: number;
  exposure?: number;
}

export interface Arcade3DBloomConfig {
  strength?: number;
  radius?: number;
  threshold?: number;
}

export interface Arcade3DContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  rootGroup: THREE.Group;
  isSoftwareGl: boolean;
  setAtmosphere: (atmosphere: Arcade3DAtmosphere) => void;
  setFocusTarget: (focus: Arcade3DFocusTarget | null) => void;
  setBloomParams: (strength: number, threshold?: number) => void;
  setBackdropAccent: (hex: string) => void;
}

export interface Arcade3DAdapter {
  onInit: (ctx: Arcade3DContext) => void;
  onFrame: (ctx: Arcade3DContext, dt: number) => void;
  onDispose: () => void;
}

export interface Arcade3DStageHandle {
  getCanvas: () => HTMLCanvasElement | null;
  screenToPlane: (
    clientX: number,
    clientY: number,
    planeY?: number
  ) => { x: number; z: number } | null;
  screenToVerticalPlane: (
    clientX: number,
    clientY: number,
    planeZ?: number
  ) => { x: number; y: number } | null;
}

interface Arcade3DStageProps {
  adapter: Arcade3DAdapter;
  presets: ArcadeCameraPreset[];
  activePreset: CameraPresetId;
  /** Optional minimum aspect ratio below which camera pulls back slightly to prevent horizontal cropping */
  fitAspect?: number;
  /** Shadow frustum half-extent around the world origin */
  shadowBounds?: number;
  /** Opt-in selective optical bloom (auto-bypassed on software WebGL) */
  bloom?: boolean | Arcade3DBloomConfig;
  /** Opt-in reusable studio architectural backdrop */
  backdropPreset?: StudioBackdropPreset;
  onWebGLUnavailable?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onContextMenu?: (e: React.MouseEvent<HTMLDivElement>) => void;
  className?: string;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || ''
    );
    return /swiftshader|llvmpipe|softpipe|mesa|software|google swiftshader/i.test(rendererStr);
  } catch {
    return false;
  }
}

/**
 * Custom Dark Arcade Studio PMREM environment:
 * Deep obsidian enclosure with selective overhead & rim softbox light strips.
 * Gives brass, gold, crystal, and chamfered bevels razor-sharp specular highlights
 * without coating saturated dark materials in the milky white haze of RoomEnvironment.
 */
function createDarkArcadeStudioEnvironment(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#060912');

  const disposables: Array<{ dispose: () => void }> = [];

  // Subtle dark slate studio enclosure
  const roomGeo = new THREE.BoxGeometry(28, 18, 28);
  const roomMat = new THREE.MeshBasicMaterial({
    color: '#0B1020',
    side: THREE.BackSide,
  });
  const room = new THREE.Mesh(roomGeo, roomMat);
  room.position.y = 4;
  envScene.add(room);
  disposables.push(roomGeo, roomMat);

  const addSoftbox = (
    w: number,
    h: number,
    pos: [number, number, number],
    look: [number, number, number],
    hex: string,
    mult: number
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(hex).multiplyScalar(mult);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(look[0], look[1], look[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Warm overhead-left key softbox for clean bevel specular glints
  addSoftbox(8.5, 4.2, [-7, 11, 7], [0, 0, 0], '#FFF7EB', 3.4);
  // Crisp cool cyan-blue rim strip opposite key light
  addSoftbox(9.0, 2.8, [9, 7, -8], [0, 0, 0], '#7DD3FC', 2.6);
  // Subtle warm gold horizon bounce strip for brass/gold bullion richness
  addSoftbox(7.0, 2.0, [5, 2.5, 10], [0, 0, 0], '#FDE68A', 1.6);
  // Subtle top zenith strip for top-down crown/bevel readability
  addSoftbox(5.5, 5.5, [0, 12.2, 0], [0, 0, 0], '#E2EEFF', 1.7);

  envScene.userData.disposeEnv = () => {
    for (const d of disposables) d.dispose();
  };

  return envScene;
}

export const Arcade3DStage = forwardRef<Arcade3DStageHandle, Arcade3DStageProps>(
  function Arcade3DStage(
    {
      adapter,
      presets,
      activePreset,
      fitAspect = 1.48,
      shadowBounds = 15,
      bloom = false,
      backdropPreset = 'none',
      onWebGLUnavailable,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onPointerLeave,
      onContextMenu,
      className = '',
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const raycasterRef = useRef(new THREE.Raycaster());
    const ndcRef = useRef(new THREE.Vector2());
    const hitPointRef = useRef(new THREE.Vector3());
    const planeRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

    const adapterRef = useRef(adapter);
    adapterRef.current = adapter;

    const studio3D = useStudioProject3D();
    const effectiveBackdropPreset = studio3D?.backdropPresetOverride ?? backdropPreset;
    const worldOverrideRef = useRef(studio3D?.worldSpecOverride ?? null);
    worldOverrideRef.current = studio3D?.worldSpecOverride ?? null;

    const presetsRef = useRef(presets);
    presetsRef.current = presets;

    const activePresetRef = useRef(activePreset);
    activePresetRef.current = activePreset;

    const onUnavailableRef = useRef(onWebGLUnavailable);
    onUnavailableRef.current = onWebGLUnavailable;

    useImperativeHandle(
      ref,
      () => ({
        getCanvas: () => canvasRef.current,
        screenToPlane: (clientX: number, clientY: number, planeY = 0) => {
          const canvas = canvasRef.current;
          const camera = cameraRef.current;
          if (!canvas || !camera) return null;
          const rect = canvas.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return null;
          ndcRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          ndcRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          raycasterRef.current.setFromCamera(ndcRef.current, camera);
          planeRef.current.set(new THREE.Vector3(0, 1, 0), -planeY);
          const hit = raycasterRef.current.ray.intersectPlane(planeRef.current, hitPointRef.current);
          if (!hit) return null;
          return { x: hit.x, z: hit.z };
        },
        screenToVerticalPlane: (clientX: number, clientY: number, planeZ = 0) => {
          const canvas = canvasRef.current;
          const camera = cameraRef.current;
          if (!canvas || !camera) return null;
          const rect = canvas.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return null;
          ndcRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          ndcRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          raycasterRef.current.setFromCamera(ndcRef.current, camera);
          planeRef.current.set(new THREE.Vector3(0, 0, 1), -planeZ);
          const hit = raycasterRef.current.ray.intersectPlane(planeRef.current, hitPointRef.current);
          if (!hit) return null;
          return { x: hit.x, y: hit.y };
        },
      }),
      []
    );

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
      } catch {
        onUnavailableRef.current?.();
        return;
      }

      const gl = renderer.getContext();
      if (!gl) {
        renderer.dispose();
        onUnavailableRef.current?.();
        return;
      }

      const isSoftwareGl = detectSoftwareWebGL(gl);

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

      const dom = renderer.domElement;
      dom.style.display = 'block';
      dom.style.width = '100%';
      dom.style.height = '100%';
      dom.style.touchAction = 'none';
      mount.innerHTML = '';
      mount.appendChild(dom);
      canvasRef.current = dom;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0A0C12');
      scene.fog = new THREE.FogExp2('#0A0C12', 0.0045);

      // Dark Arcade Studio Environment Map: crisp bevel glints with zero milky white washout
      const pmrem = new THREE.PMREMGenerator(renderer);
      const darkStudioEnv = createDarkArcadeStudioEnvironment();
      const envRT = pmrem.fromScene(darkStudioEnv, 0.03);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.58;
      if (typeof darkStudioEnv.userData.disposeEnv === 'function') {
        darkStudioEnv.userData.disposeEnv();
      }
      pmrem.dispose();

      // Balanced High-Contrast 3-Point Arcade Lighting + Deep Hemisphere Fill
      const hemiLight = new THREE.HemisphereLight('#D8ECFF', '#120E18', 0.42);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#FFF6EA', 1.65);
      keyLight.position.set(-10, 22, 12);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.near = 4;
        keyLight.shadow.camera.far = 56;
        keyLight.shadow.camera.left = -shadowBounds;
        keyLight.shadow.camera.right = shadowBounds;
        keyLight.shadow.camera.top = shadowBounds;
        keyLight.shadow.camera.bottom = -shadowBounds;
        keyLight.shadow.bias = -0.00035;
        keyLight.shadow.normalBias = 0.025;
        keyLight.shadow.radius = 2.5;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#60A5FA', 0.88);
      rimLight.position.set(14, 14, -13);
      scene.add(rimLight);

      const bounceLight = new THREE.DirectionalLight('#FBBF24', 0.24);
      bounceLight.position.set(8, 5, 16);
      scene.add(bounceLight);

      const initialPreset =
        presetsRef.current.find((p) => p.id === activePresetRef.current) ?? presetsRef.current[0];

      const initW = Math.max(1, mount.clientWidth);
      const initH = Math.max(1, mount.clientHeight);
      const camera = new THREE.PerspectiveCamera(
        initialPreset?.fov ?? 40,
        initW / initH,
        0.2,
        140
      );
      cameraRef.current = camera;

      const currentPos = new THREE.Vector3(...(initialPreset?.position ?? [0, 17.5, 16.5]));
      const currentTarget = new THREE.Vector3(...(initialPreset?.target ?? [0, -0.3, 0.5]));
      let currentFov = initialPreset?.fov ?? 40;
      camera.position.copy(currentPos);
      camera.lookAt(currentTarget);

      let activeFocus: Arcade3DFocusTarget | null = null;
      const desiredPos = new THREE.Vector3();
      const desiredTarget = new THREE.Vector3();
      const focusVec = new THREE.Vector3();

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      // Optional Reusable Studio Backdrop Preset
      let backdropRig: StudioBackdropRig | null = null;
      let backdropAccentHex: string | undefined;
      if (effectiveBackdropPreset !== 'none') {
        backdropRig = createArcadeStudioBackdrop(effectiveBackdropPreset);
        if (backdropRig) {
          scene.add(backdropRig.group);
        }
      }

      // Opt-In Selective Optical Bloom (Hardware GPU only; clean bypass on software WebGL)
      const cfg: Arcade3DBloomConfig = typeof bloom === 'object' ? bloom : {};
      let baseExposure = 1.04;
      let baseKeyIntensity = 1.65;
      let baseRimIntensity = 0.88;
      let baseBloomStrength = cfg.strength ?? 0.22;
      let baseBloomRadius = cfg.radius ?? 0.28;
      let baseBloomThreshold = cfg.threshold ?? 1.15;
      let activeVisualSettings: PlatformVisualSettings = getPlatformVisualSettings();
      let useComposerNow = false;

      let composer: EffectComposer | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      let composerRT: THREE.WebGLRenderTarget | null = null;
      const bloomEnabled = Boolean(bloom) && !isSoftwareGl;
      if (bloomEnabled) {
        composerRT = new THREE.WebGLRenderTarget(initW, initH, {
          type: THREE.HalfFloatType,
          samples: 4,
        });
        composer = new EffectComposer(renderer, composerRT);
        const renderPass = new RenderPass(scene, camera);
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          baseBloomStrength,
          baseBloomRadius,
          baseBloomThreshold
        );
        const outputPass = new OutputPass();
        composer.addPass(renderPass);
        composer.addPass(bloomPass);
        composer.addPass(outputPass);
      }

      const applyVisualSettingsToStage = (s: PlatformVisualSettings) => {
        const isNeon = s.visualStyle !== 'classic_club';
        const lightingRatio = s.studio.lighting / REF_STUDIO_LIGHTING;
        const rimRatio = s.studio.neonRim / REF_NEON_RIM;
        const glowRatio = s.studio.neonGlow / REF_NEON_GLOW;

        renderer.toneMappingExposure = baseExposure * lightingRatio;
        keyLight.intensity = baseKeyIntensity * (0.62 + s.studio.lighting * 0.38);
        rimLight.intensity = baseRimIntensity * (isNeon ? rimRatio : 0.25);

        if (bloomPass) {
          bloomPass.strength = isNeon ? baseBloomStrength * glowRatio : 0;
          bloomPass.radius = Math.max(0.04, 0.04 + s.studio.glowBlur * 0.56);
          bloomPass.threshold = baseBloomThreshold;
        }
        useComposerNow = Boolean(composer && bloomPass && isNeon && s.studio.neonGlow > 0.01);
      };

      const stageCtx: Arcade3DContext = {
        scene,
        camera,
        renderer,
        rootGroup,
        isSoftwareGl,
        setAtmosphere: (atm: Arcade3DAtmosphere) => {
          scene.background = new THREE.Color(atm.backgroundHex);
          scene.fog = new THREE.FogExp2(atm.fogHex, atm.fogDensity ?? 0.0045);
          if (atm.keyLightHex) keyLight.color.set(atm.keyLightHex);
          if (atm.keyLightIntensity !== undefined) baseKeyIntensity = atm.keyLightIntensity;
          if (atm.rimLightHex) rimLight.color.set(atm.rimLightHex);
          if (atm.rimLightIntensity !== undefined) baseRimIntensity = atm.rimLightIntensity;
          if (atm.hemiSkyHex) hemiLight.color.set(atm.hemiSkyHex);
          if (atm.hemiGroundHex) hemiLight.groundColor.set(atm.hemiGroundHex);
          if (atm.hemiIntensity !== undefined) hemiLight.intensity = atm.hemiIntensity;
          if (atm.envIntensity !== undefined) scene.environmentIntensity = atm.envIntensity;
          if (atm.exposure !== undefined) baseExposure = atm.exposure;
          applyVisualSettingsToStage(activeVisualSettings);
        },
        setFocusTarget: (focus: Arcade3DFocusTarget | null) => {
          activeFocus = focus;
        },
        setBloomParams: (strength: number, threshold?: number) => {
          baseBloomStrength = strength;
          if (threshold !== undefined) baseBloomThreshold = threshold;
          applyVisualSettingsToStage(activeVisualSettings);
        },
        setBackdropAccent: (hex: string) => {
          backdropAccentHex = hex;
        },
      };

      const resize = () => {
        const w = Math.max(1, mount.clientWidth);
        const h = Math.max(1, mount.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (composer) {
          composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          composer.setSize(w, h);
        }
        if (bloomPass) {
          bloomPass.resolution.set(w, h);
        }
      };
      resize();

      const ro = new ResizeObserver(resize);
      ro.observe(mount);

      let contextLost = false;
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
      };
      const handleContextRestored = () => {
        contextLost = false;
      };
      dom.addEventListener('webglcontextlost', handleContextLost, false);
      dom.addEventListener('webglcontextrestored', handleContextRestored, false);

      adapterRef.current.onInit(stageCtx);
      if (worldOverrideRef.current) {
        const w = worldOverrideRef.current;
        scene.background = new THREE.Color(w.environment.skyTop);
        scene.fog = new THREE.FogExp2(w.atmosphere.fogColor || w.environment.skyBottom, 0.0055);
        rimLight.color.set(w.lighting.rimColor);
        backdropAccentHex = w.lighting.rimColor;
      }
      applyVisualSettingsToStage(activeVisualSettings);
      const unsubVisualSettings = subscribePlatformVisualSettings((next) => {
        activeVisualSettings = next;
        applyVisualSettingsToStage(next);
      });

      // Software-WebGL safe frame pacing using WebGL2 fenceSync so UI stays responsive
      const afterDraw = (next: () => void) => {
        if (!isSoftwareGl) {
          next();
          return;
        }
        const gl2 = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl2.fenceSync === 'function') {
          const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl2.flush();
            const poll = () => {
              if (disposed) {
                try {
                  gl2.deleteSync(sync);
                } catch {
                  // ignore
                }
                return;
              }
              const status = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
              if (status === gl2.SIGNALED || status === null) {
                gl2.deleteSync(sync);
                next();
              } else {
                setTimeout(poll, 4);
              }
            };
            poll();
            return;
          }
        }
        next();
      };

      let disposed = false;
      let rafId = 0;
      let lastTs = performance.now();
      let stageElapsed = 0;

      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        stageElapsed += dt;

        if (!contextLost) {
          adapterRef.current.onFrame(stageCtx, dt);
          if (backdropRig) {
            backdropRig.update(stageElapsed, backdropAccentHex);
          }

          // Resolve active camera preset + responsive aspect fit + slow-mo cinematic zoom
          const preset =
            presetsRef.current.find((p) => p.id === activePresetRef.current) ??
            presetsRef.current[0];

          if (preset) {
            const responsiveBaseFov = computePortraitFov(
              preset.fov,
              camera.aspect,
              Math.min(fitAspect, 1.0),
              66
            );
            const rawScale = Math.max(1, fitAspect / Math.max(0.58, camera.aspect));
            const aspectScale = camera.aspect < 1 ? 1 + (rawScale - 1) * 0.65 : rawScale;
            const panY = activeFocus?.panY ?? 0;
            desiredTarget.set(preset.target[0], preset.target[1] + panY, preset.target[2]);
            desiredPos.set(
              preset.position[0] * aspectScale,
              preset.position[1] * (1 + (aspectScale - 1) * 0.72) + panY,
              preset.position[2] * aspectScale
            );

            let desiredFov = responsiveBaseFov;

            if (activeFocus && activeFocus.zoom > 0.01) {
              const z = Math.max(0, Math.min(1, activeFocus.zoom));
              focusVec.set(activeFocus.x, activeFocus.y ?? (preset.target[1] + panY), activeFocus.z);
              const relX = desiredPos.x - desiredTarget.x;
              const relY = desiredPos.y - desiredTarget.y;
              const relZ = desiredPos.z - desiredTarget.z;
              desiredTarget.lerp(focusVec, z * 0.65);
              desiredPos.lerp(
                new THREE.Vector3(
                  focusVec.x + relX * 0.56,
                  Math.max(1.8, focusVec.y + relY * 0.62),
                  focusVec.z + relZ * 0.56
                ),
                z * 0.74
              );
              desiredFov = THREE.MathUtils.lerp(
                responsiveBaseFov,
                Math.max(28, responsiveBaseFov - 7),
                z
              );
            }

            const damp = 1 - Math.exp(-5.6 * dt);
            currentPos.lerp(desiredPos, damp);
            currentTarget.lerp(desiredTarget, damp);
            currentFov = THREE.MathUtils.lerp(currentFov, desiredFov, damp);

            if (Math.abs(camera.fov - currentFov) > 0.02) {
              camera.fov = currentFov;
              camera.updateProjectionMatrix();
            }
            const shakeMag = activeFocus?.shake ?? 0;
            if (shakeMag > 0.002) {
              camera.position.set(
                currentPos.x + (Math.random() - 0.5) * shakeMag,
                currentPos.y + (Math.random() - 0.5) * shakeMag,
                currentPos.z
              );
            } else {
              camera.position.copy(currentPos);
            }
            camera.lookAt(currentTarget);
          }

          if (composer && useComposerNow) {
            composer.render();
          } else {
            renderer.render(scene, camera);
          }
        }

        afterDraw(() => {
          if (!disposed) {
            rafId = requestAnimationFrame(tick);
          }
        });
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        unsubVisualSettings();
        cancelAnimationFrame(rafId);
        ro.disconnect();
        dom.removeEventListener('webglcontextlost', handleContextLost);
        dom.removeEventListener('webglcontextrestored', handleContextRestored);

        try {
          adapterRef.current.onDispose();
        } catch {
          // ignore adapter cleanup errors
        }

        if (backdropRig) {
          backdropRig.dispose();
        }
        if (bloomPass) {
          bloomPass.dispose();
        }
        if (composer) {
          composer.dispose();
        }
        if (composerRT) {
          composerRT.dispose();
        }

        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) {
            mesh.geometry.dispose();
          }
          if (mesh.material) {
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((m) => m.dispose());
            } else {
              mesh.material.dispose();
            }
          }
        });

        envRT.dispose();
        renderer.dispose();
        if (dom.parentElement === mount) {
          mount.removeChild(dom);
        }
        canvasRef.current = null;
        cameraRef.current = null;
      };
    }, [fitAspect, shadowBounds, effectiveBackdropPreset, studio3D?.worldSpecOverride?.id, Boolean(bloom)]);

    return (
      <div
        ref={mountRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
        onContextMenu={onContextMenu}
        className={`relative h-full w-full cursor-pointer select-none touch-none ${className}`}
      />
    );
  }
);
