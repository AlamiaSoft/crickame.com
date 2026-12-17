import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { StudioSimulationSnapshot } from '@crickiq/game-engine';
import {
  getPlatformVisualSettings,
  subscribePlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';

export interface StudioPackage3DCanvasProps {
  snapshot: StudioSimulationSnapshot | null;
  getSnapshot?: () => StudioSimulationSnapshot | null;
  spriteUrl: string;
  onTap: () => void;
  onGridCellInteract?: (cell: number, isDrag: boolean) => void;
}

const SCALE = 0.03;

function toWorldX(px: number, vw: number): number {
  return (px - vw / 2) * SCALE;
}

function toWorldY(py: number, vh: number): number {
  return (vh / 2 - py) * SCALE;
}

function createRadialGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function StudioPackage3DCanvas({
  snapshot,
  getSnapshot,
  spriteUrl,
  onTap,
  onGridCellInteract,
}: StudioPackage3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<StudioSimulationSnapshot | null>(snapshot);
  snapshotRef.current = snapshot;
  const getSnapshotRef = useRef<(() => StudioSimulationSnapshot | null) | undefined>(getSnapshot);
  getSnapshotRef.current = getSnapshot;
  const gridInteractRef = useRef(onGridCellInteract);
  gridInteractRef.current = onGridCellInteract;

  const visualRef = useRef<PlatformVisualSettings>(getPlatformVisualSettings());
  const [webglError, setWebglError] = useState(false);

  const spriteTexRef = useRef<THREE.Texture | null>(null);
  const heroSpriteRef = useRef<THREE.Sprite | null>(null);

  useEffect(() => {
    const unsub = subscribePlatformVisualSettings((next) => {
      visualRef.current = next;
    });
    return unsub;
  }, []);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let cancelled = false;
    loader.load(
      spriteUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(0.25, 0.5);
        tex.offset.set(0, 0.5);
        tex.needsUpdate = true;
        const prev = spriteTexRef.current;
        spriteTexRef.current = tex;
        if (heroSpriteRef.current) {
          heroSpriteRef.current.material.map = tex;
          heroSpriteRef.current.material.needsUpdate = true;
        }
        prev?.dispose();
      },
      undefined,
      () => {}
    );
    return () => {
      cancelled = true;
    };
  }, [spriteUrl]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070B1A');
    scene.fog = new THREE.FogExp2('#070B1A', 0.015);

    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      140
    );
    camera.position.set(0, 1.5, 22);

    const hemiLight = new THREE.HemisphereLight('#7CEEFF', '#1E1B4B', 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.35);
    keyLight.position.set(6, 12, 14);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#2BE4FF', 2.4, 34);
    rimLight.position.set(-5, 3, 6);
    scene.add(rimLight);

    // Optional tower rails
    const railGeo = new THREE.BoxGeometry(0.28, 80, 0.7);
    const railMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      emissive: '#1D4ED8',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.7,
    });
    const leftRail = new THREE.Mesh(railGeo, railMat);
    leftRail.position.set(-6.1, 10, -0.5);
    const rightRail = new THREE.Mesh(railGeo, railMat);
    rightRail.position.set(6.1, 10, -0.5);
    scene.add(leftRail, rightRail);

    // Universal SceneIR projection group (tilts cleanly for tabletop boards)
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Universal 3D Composable Backdrop (washes + dynamic multi-layer GPU particle points)
    const backdropGroup = new THREE.Group();
    scene.add(backdropGroup);
    const glowTex = createRadialGlowTexture();
    const washPool: Array<{ sprite: THREE.Sprite; mat: THREE.SpriteMaterial }> = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glowTex,
        color: '#7C3AED',
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      backdropGroup.add(sprite);
      washPool.push({ sprite, mat });
    }

    const MAX_BG_PARTICLES = 180;
    const bgPos = new Float32Array(MAX_BG_PARTICLES * 3);
    const bgCol = new Float32Array(MAX_BG_PARTICLES * 3);
    const bgGeo = new THREE.BufferGeometry();
    const bgPosAttr = new THREE.BufferAttribute(bgPos, 3);
    const bgColAttr = new THREE.BufferAttribute(bgCol, 3);
    bgGeo.setAttribute('position', bgPosAttr);
    bgGeo.setAttribute('color', bgColAttr);
    const bgPointsMat = new THREE.PointsMaterial({
      size: 0.34,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bgPoints = new THREE.Points(bgGeo, bgPointsMat);
    bgPoints.frustumCulled = false;
    backdropGroup.add(bgPoints);
    const washTmpColor = new THREE.Color();
    const particleTmpColor = new THREE.Color();

    // Pooled 3D Landmarks + Ground/Water Plane driven by StudioWorldSpec
    const landmarkGroup = new THREE.Group();
    scene.add(landmarkGroup);
    const landmarkBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const landmarkPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#1E293B',
        emissive: '#38BDF8',
        emissiveIntensity: 0.28,
        roughness: 0.45,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(landmarkBoxGeo, mat);
      mesh.visible = false;
      landmarkGroup.add(mesh);
      landmarkPool.push({ mesh, mat });
    }
    const groundPlaneGeo = new THREE.PlaneGeometry(42, 16);
    const groundPlaneMat = new THREE.MeshStandardMaterial({
      color: '#172554',
      roughness: 0.65,
      metalness: 0.15,
      transparent: true,
      opacity: 0.68,
    });
    const groundPlaneMesh = new THREE.Mesh(groundPlaneGeo, groundPlaneMat);
    groundPlaneMesh.rotation.x = -Math.PI * 0.45;
    groundPlaneMesh.visible = false;
    landmarkGroup.add(groundPlaneMesh);

    const hitPlaneGeo = new THREE.PlaneGeometry(1, 1);
    const hitPlaneMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitPlane = new THREE.Mesh(hitPlaneGeo, hitPlaneMat);
    worldGroup.add(hitPlane);

    // Pooled Box meshes (bars, platforms, board frame, tiles, walls, polyline links)
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const boxPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 180; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#2563EB',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.visible = false;
      worldGroup.add(mesh);
      boxPool.push({ mesh, mat });
    }

    // Pooled Cylinder/Disk meshes (checkpoint pedestals & flat circles)
    const cylGeo = new THREE.CylinderGeometry(1, 1.08, 0.34, 22);
    const cylPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#2BE4FF',
        emissive: '#0284C7',
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(cylGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      worldGroup.add(mesh);
      cylPool.push({ mesh, mat });
    }

    // Pooled Octahedron meshes (collectible gems/keys & orb collectibles)
    const octaGeo = new THREE.OctahedronGeometry(0.95, 0);
    const octaPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F59E0B',
        emissiveIntensity: 0.75,
        roughness: 0.15,
        metalness: 0.5,
      });
      const mesh = new THREE.Mesh(octaGeo, mat);
      mesh.visible = false;
      worldGroup.add(mesh);
      octaPool.push({ mesh, mat });
    }

    // Pooled Torus Rings (summit beacon, goal portal, shield ring, head marker)
    const ringGeo = new THREE.TorusGeometry(1, 0.08, 12, 40);
    const ringPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#F59E0B',
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.55,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      worldGroup.add(mesh);
      ringPool.push({ mesh, mat });
    }

    // Pooled Cones (crystal spikes / polygons)
    const coneGeo = new THREE.ConeGeometry(0.35, 0.65, 6);
    const conePool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#FB7185',
        emissive: '#E11D48',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(coneGeo, mat);
      mesh.visible = false;
      worldGroup.add(mesh);
      conePool.push({ mesh, mat });
    }

    // Pooled Enemy Spheres
    const enemyGeo = new THREE.SphereGeometry(0.48, 16, 12);
    const enemyPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#F43F5E',
        emissive: '#9F1239',
        emissiveIntensity: 0.5,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(enemyGeo, mat);
      mesh.visible = false;
      worldGroup.add(mesh);
      enemyPool.push({ mesh, mat });
    }

    // Hero Sprite
    const heroMat = new THREE.SpriteMaterial({
      color: '#FFFFFF',
      map: spriteTexRef.current,
      transparent: true,
    });
    const heroSprite = new THREE.Sprite(heroMat);
    heroSprite.visible = false;
    heroSpriteRef.current = heroSprite;
    worldGroup.add(heroSprite);

    // HitGrid raycasting (supports grid boards & future interactive tabletop games)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let gridDragging = false;
    let lastDraggedCell = -1;

    const raycastHitGrid = (clientX: number, clientY: number, isDrag: boolean) => {
      const snap = getSnapshotRef.current?.() ?? snapshotRef.current;
      const hg = snap?.scene?.hitGrid;
      if (!hg || !gridInteractRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(hitPlane, false);
      const uv = hits[0]?.uv;
      if (!uv) return;
      const col = Math.min(hg.cols - 1, Math.max(0, Math.floor(uv.x * hg.cols)));
      const row = Math.min(hg.rows - 1, Math.max(0, Math.floor((1 - uv.y) * hg.rows)));
      const cell = row * hg.cols + col;
      if (isDrag && cell === lastDraggedCell) return;
      lastDraggedCell = cell;
      gridInteractRef.current(cell, isDrag);
    };

    const onCanvasPointerDown = (ev: PointerEvent) => {
      const snap = getSnapshotRef.current?.() ?? snapshotRef.current;
      if (snap?.scene?.hitGrid) {
        gridDragging = true;
        lastDraggedCell = -1;
        raycastHitGrid(ev.clientX, ev.clientY, false);
      }
    };
    const onCanvasPointerMove = (ev: PointerEvent) => {
      if (!gridDragging) return;
      raycastHitGrid(ev.clientX, ev.clientY, true);
    };
    const onCanvasPointerUp = () => {
      gridDragging = false;
      lastDraggedCell = -1;
    };

    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    const bgColorTmp = new THREE.Color();
    let rafId = 0;
    const renderLoop = () => {
      const snap = getSnapshotRef.current?.() ?? snapshotRef.current;
      const vis = visualRef.current;
      const glow = vis.studio.neonGlow;
      const exposure = vis.studio.lighting;
      const rim = vis.studio.neonRim;

      renderer.toneMappingExposure = 0.8 + exposure * 0.45;
      keyLight.intensity = 1.0 + exposure * 0.6;
      rimLight.intensity = 1.1 + rim * 2.2;
      railMat.emissiveIntensity = 0.2 + glow * 0.8;

      const ir = snap?.scene;
      if (snap && ir) {
        const vw = Math.max(1, ir.camera.viewportWidth);
        const vh = Math.max(1, ir.camera.viewportHeight);
        const worldSpec = ir.world;
        bgColorTmp.set(worldSpec ? worldSpec.environment.skyTop : ir.palette.bgTop);
        scene.background = bgColorTmp;

        if (worldSpec) {
          hemiLight.color.set(worldSpec.lighting.ambientColor);
          hemiLight.intensity = worldSpec.lighting.ambientIntensity * (0.75 + exposure * 0.35);
          keyLight.color.set(worldSpec.lighting.keyColor);
          keyLight.intensity = worldSpec.lighting.keyIntensity * (0.8 + exposure * 0.45);
          rimLight.color.set(worldSpec.lighting.rimColor);
          rimLight.intensity = worldSpec.lighting.rimIntensity * (0.7 + rim * 0.8);
          scene.fog = new THREE.FogExp2(
            worldSpec.atmosphere.fogColor,
            0.006 + worldSpec.atmosphere.fogDensity * 0.025
          );
        } else {
          keyLight.intensity = 1.0 + exposure * 0.6;
          rimLight.intensity = 1.1 + rim * 2.2;
          scene.fog = new THREE.FogExp2(ir.palette.bgBottom, 0.015);
        }

        worldGroup.rotation.x = ir.camera.tilt3D ?? 0;
        leftRail.visible = Boolean(ir.camera.showTowerRails);
        rightRail.visible = Boolean(ir.camera.showTowerRails);

        const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const worldSpanHalfW = vw * SCALE * 0.52;
        const fitWidthZ = worldSpanHalfW / (Math.max(0.35, camera.aspect) * halfTan);
        const camWorldX = toWorldX(ir.camera.x + vw / 2, vw);
        const camWorldY = -ir.camera.y * SCALE;
        const baseZ = ir.camera.showTowerRails ? 22 : ir.camera.tilt3D ? 15 : 15;

        // Update Universal 3D Backdrop (washes + multi-depth particles + landmarks + ground/water)
        backdropGroup.position.set(camWorldX, camWorldY, -9);
        landmarkGroup.position.set(camWorldX, camWorldY, 0);
        const washes = (worldSpec ? worldSpec.atmosphere.washes : ir.backdrop?.washes) ?? [];
        const visibleWashes = washes.filter((w) => w.visible !== false);
        if (visibleWashes[0]) {
          rimLight.color.set(visibleWashes[0].color);
        } else if (!worldSpec) {
          rimLight.color.set(ir.palette.primary);
        }
        const effectiveGlow = worldSpec ? glow * worldSpec.lighting.glowMultiplier : glow;
        for (let i = 0; i < washPool.length; i++) {
          const wp = washPool[i]!;
          const wash = visibleWashes[i];
          if (!wash) {
            wp.sprite.visible = false;
            continue;
          }
          wp.sprite.visible = true;
          const drift = snap.elapsedSec * wash.driftSpeed * 0.4;
          const wx = Math.sin(drift + i * 2.1) * 3.8 + (i - 1) * 4.2;
          const wy = Math.cos(drift * 0.7 + i * 1.6) * 2.4 + (i % 2 === 0 ? 1.8 : -1.8);
          const scaleBase = (wash.kind === 'galaxy_swirl' ? 18 : 15) * wash.scale;
          const depthZ = wash.depthBand === 'near' ? 2.5 : wash.depthBand === 'mid' ? 0 : -2;
          wp.sprite.position.set(wx, wy, depthZ - i * 1.2);
          wp.sprite.scale.set(
            wash.kind === 'galaxy_swirl' ? scaleBase * 1.45 : scaleBase,
            wash.kind === 'aurora' ? scaleBase * 0.55 : scaleBase,
            1
          );
          washTmpColor.set(wash.color);
          wp.mat.color.copy(washTmpColor);
          wp.mat.opacity = Math.min(0.85, wash.intensity * (0.55 + effectiveGlow * 0.45));
        }

        // Landmarks in 3D depth bands
        let lmIdx = 0;
        const landmarks = worldSpec?.landmarks ?? [];
        for (const lm of landmarks) {
          if (lm.visible === false || lmIdx >= landmarkPool.length) continue;
          const zPlane = lm.depthBand === 'far' ? -13 : lm.depthBand === 'mid' ? -9 : -5.5;
          const slotCount = lm.kind === 'planet_rings' ? 1 : 3;
          for (let s = 0; s < slotCount && lmIdx < landmarkPool.length; s++) {
            const slot = landmarkPool[lmIdx++]!;
            slot.mesh.visible = true;
            const pxShift = ((-camWorldX * lm.parallax * 0.5 + (s - 1) * 6.5) % 21);
            const hScale =
              lm.kind === 'waterfalls'
                ? 7.5 * lm.scale
                : lm.kind === 'clouds_bank'
                  ? 1.1 * lm.scale
                  : (2.2 + (s % 2) * 1.3) * lm.scale;
            const wScale =
              lm.kind === 'waterfalls'
                ? 0.9 * lm.scale
                : lm.kind === 'grid_floor'
                  ? 22
                  : (2.6 + (s % 2) * 0.8) * lm.scale;
            const yPos =
              lm.kind === 'clouds_bank' || lm.kind === 'planet_rings'
                ? 3.8 - s * 0.7
                : lm.kind === 'floating_islands'
                  ? 0.6 + Math.sin(snap.elapsedSec + s * 2) * 0.35
                  : -4.2 + hScale * 0.35;
            slot.mesh.scale.set(wScale, hScale, lm.kind === 'clouds_bank' ? 0.8 : 1.8);
            slot.mesh.position.set(pxShift, yPos, zPlane - s * 0.4);
            slot.mat.color.set(lm.color);
            slot.mat.emissive.set(lm.accentColor ?? lm.color);
            slot.mat.emissiveIntensity = lm.kind === 'waterfalls' ? 0.65 : 0.25 + effectiveGlow * 0.35;
            slot.mat.opacity = lm.opacity * 0.85;
          }
        }
        for (let i = lmIdx; i < landmarkPool.length; i++) {
          landmarkPool[i]!.mesh.visible = false;
        }

        if (worldSpec && (worldSpec.environment.groundSurface !== 'none' || worldSpec.environment.waterLevel)) {
          groundPlaneMesh.visible = true;
          groundPlaneMesh.position.set(0, -6.2, -5.5);
          groundPlaneMat.color.set(
            worldSpec.environment.waterLevel
              ? worldSpec.environment.waterColor ?? '#0EA5E9'
              : worldSpec.environment.groundColor ?? worldSpec.palette.surface
          );
          groundPlaneMat.opacity = worldSpec.environment.waterLevel ? 0.45 : 0.65;
        } else {
          groundPlaneMesh.visible = false;
        }

        const pLayers = ((worldSpec ? worldSpec.particles : ir.backdrop?.particles) ?? []).filter(
          (p) => p.visible !== false
        );
        let pCursor = 0;
        const spanW = 19;
        const spanH = 19;
        for (let li = 0; li < pLayers.length && pCursor < MAX_BG_PARTICLES; li++) {
          const layer = pLayers[li]!;
          particleTmpColor.set(layer.color);
          const layerCount = Math.min(layer.density, MAX_BG_PARTICLES - pCursor);
          const t = snap.elapsedSec * layer.speed;
          const depthOffset = layer.depthBand === 'near' ? 2.5 : layer.depthBand === 'far' ? -3 : 0;
          for (let i = 0; i < layerCount; i++) {
            const idx3 = pCursor * 3;
            let px = (((i * 73 + li * 131) % 100) / 100 - 0.5) * spanW - camWorldX * layer.parallax * 0.45;
            let py = (((i * 97 + li * 193) % 100) / 100 - 0.5) * spanH - camWorldY * layer.parallax * 0.45;
            if (layer.motion === 'fall') py -= t * 2.2;
            else if (layer.motion === 'rise') py += t * 1.8;
            else if (layer.motion === 'drift') px += t * 1.6;
            else if (layer.motion === 'orbit') {
              px += Math.cos(t + i) * 0.85;
              py += Math.sin(t + i) * 0.85;
            }
            px = ((((px + spanW / 2) % spanW) + spanW) % spanW) - spanW / 2;
            py = ((((py + spanH / 2) % spanH) + spanH) % spanH) - spanH / 2;
            const twinkle =
              layer.motion === 'twinkle'
                ? 0.45 + 0.55 * Math.abs(Math.sin(t * 2 + i * 1.3))
                : 0.9;
            bgPos[idx3] = px;
            bgPos[idx3 + 1] = py;
            bgPos[idx3 + 2] = depthOffset - ((i % 5) * 0.9);
            bgCol[idx3] = particleTmpColor.r * twinkle;
            bgCol[idx3 + 1] = particleTmpColor.g * twinkle;
            bgCol[idx3 + 2] = particleTmpColor.b * twinkle;
            pCursor += 1;
          }
        }
        bgGeo.setDrawRange(0, pCursor);
        bgPosAttr.needsUpdate = true;
        bgColAttr.needsUpdate = true;

        if (ir.camera.showTowerRails) {
          leftRail.position.y = camWorldY;
          rightRail.position.y = camWorldY;
        }
        camera.position.set(
          camWorldX,
          camWorldY + (ir.camera.tilt3D ? -0.4 : ir.camera.showTowerRails ? 1.2 : 0.6),
          Math.max(baseZ, fitWidthZ)
        );
        camera.lookAt(camWorldX, camWorldY + (ir.camera.showTowerRails ? 0.5 : 0), 0);

        if (ir.hitGrid) {
          hitPlane.visible = true;
          hitPlane.scale.set(ir.hitGrid.boardW * SCALE, ir.hitGrid.boardH * SCALE, 1);
          hitPlane.position.set(
            toWorldX(ir.hitGrid.boardX + ir.hitGrid.boardW / 2, vw),
            toWorldY(ir.hitGrid.boardY + ir.hitGrid.boardH / 2, vh),
            0.35
          );
        } else {
          hitPlane.visible = false;
        }

        let boxIdx = 0;
        let cylIdx = 0;
        let octaIdx = 0;
        let ringIdx = 0;
        let coneIdx = 0;
        let enemyIdx = 0;
        let heroVisible = false;

        for (const node of ir.nodes) {
          switch (node.kind) {
            case 'box': {
              const p = boxPool[boxIdx++];
              if (!p) break;
              p.mesh.visible = true;
              p.mesh.scale.set(
                Math.max(0.05, node.width * SCALE),
                Math.max(0.05, node.height * SCALE),
                node.depth3D ?? 1.2
              );
              p.mesh.position.set(
                toWorldX(node.x + node.width / 2, vw),
                toWorldY(node.y + node.height / 2, vh) + (node.elevation3D ?? 0) * SCALE,
                node.z ?? 0
              );
              p.mat.color.set(node.color);
              p.mat.emissive.set(node.colorBottom ?? node.color);
              p.mat.emissiveIntensity = (node.glow ?? 0.3) * (0.4 + glow * 0.8);
              break;
            }

            case 'polyline': {
              for (let i = 0; i + 1 < node.points.length; i++) {
                const p = boxPool[boxIdx++];
                if (!p) break;
                const a = node.points[i]!;
                const b = node.points[i + 1]!;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const segLen = Math.hypot(dx, dy);
                const thickness = Math.max(0.24, node.width * SCALE);
                p.mesh.visible = true;
                if (Math.abs(dx) >= Math.abs(dy)) {
                  p.mesh.scale.set(segLen * SCALE + thickness * 0.5, thickness, 0.24);
                } else {
                  p.mesh.scale.set(thickness, segLen * SCALE + thickness * 0.5, 0.24);
                }
                p.mesh.position.set(
                  toWorldX((a.x + b.x) / 2, vw),
                  toWorldY((a.y + b.y) / 2, vh),
                  node.z ?? 0.3
                );
                p.mat.color.set(node.color);
                p.mat.emissive.set(node.color);
                p.mat.emissiveIntensity = 0.55 + glow * 0.7;
              }
              break;
            }

            case 'circle': {
              if (node.shape3D === 'cylinder') {
                const c = cylPool[cylIdx++];
                if (!c) break;
                const rW = Math.max(0.2, node.radius * SCALE);
                c.mesh.visible = true;
                c.mesh.scale.set(rW, 1, rW);
                c.mesh.position.set(toWorldX(node.x, vw), toWorldY(node.y, vh), node.z ?? 0.32);
                c.mat.color.set(node.color);
                c.mat.emissive.set(node.color);
                c.mat.emissiveIntensity = (node.glow ?? 0.5) * (0.5 + glow * 0.7);
              } else {
                const o = octaPool[octaIdx++];
                if (!o) break;
                o.mesh.visible = true;
                o.mesh.scale.setScalar(Math.max(0.22, node.radius * SCALE));
                o.mesh.position.set(toWorldX(node.x, vw), toWorldY(node.y, vh), node.z ?? 0.45);
                o.mesh.rotation.y = node.spin3D ?? 0;
                o.mat.color.set(node.color);
                o.mat.emissive.set(node.color);
                o.mat.emissiveIntensity = (node.glow ?? 0.65) * (0.5 + glow * 0.7);
              }
              break;
            }

            case 'ring': {
              const r = ringPool[ringIdx++];
              if (!r) break;
              r.mesh.visible = true;
              r.mesh.scale.setScalar(Math.max(0.3, node.radius * SCALE));
              r.mesh.position.set(toWorldX(node.x, vw), toWorldY(node.y, vh), node.z ?? 0.2);
              r.mesh.rotation.x = node.tilt3D ?? 0;
              r.mesh.rotation.z = node.rotationZ ?? 0;
              r.mat.color.set(node.color);
              r.mat.emissive.set(node.color);
              r.mat.emissiveIntensity = (node.glow ?? 0.7) * (0.5 + glow * 0.8);
              break;
            }

            case 'polygon': {
              const k = conePool[coneIdx++];
              if (!k) break;
              const xs = node.points.map((pt) => pt.x);
              const ys = node.points.map((pt) => pt.y);
              const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
              const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
              k.mesh.visible = true;
              k.mesh.position.set(toWorldX(cx, vw), toWorldY(cy, vh), node.z ?? 0.2);
              k.mat.color.set(node.color);
              k.mat.emissive.set(node.color);
              break;
            }

            case 'sprite': {
              if (node.sheetRole === 'hero') {
                heroVisible = true;
                heroSprite.visible = (node.opacity ?? 1) > 0.1;
                heroSprite.position.set(toWorldX(node.x, vw), toWorldY(node.y, vh) + 0.08, node.z ?? 0.95);
                heroSprite.scale.set(node.width * SCALE * 1.15, node.height * SCALE * 1.15, 1);
                heroSprite.material.opacity = node.opacity ?? 1;
                heroSprite.material.rotation = node.rotationDeg ? (-node.rotationDeg * Math.PI) / 180 : 0;

                const tex = spriteTexRef.current;
                if (tex) {
                  const col = node.frame % 4;
                  const row = Math.floor(node.frame / 4);
                  const facing = node.facing ?? 1;
                  tex.repeat.set(0.25 * facing, 0.5);
                  tex.offset.set(facing > 0 ? col * 0.25 : (col + 1) * 0.25, (1 - row) * 0.5);
                }
              } else if (node.sheetRole === 'enemy') {
                const e = enemyPool[enemyIdx++];
                if (!e) break;
                e.mesh.visible = true;
                e.mesh.position.set(toWorldX(node.x, vw), toWorldY(node.y, vh), node.z ?? 0.4);
                e.mat.color.set(node.fallbackColor ?? '#F43F5E');
              }
              break;
            }
          }
        }

        heroSprite.visible = heroVisible;
        for (let i = boxIdx; i < boxPool.length; i++) boxPool[i]!.mesh.visible = false;
        for (let i = cylIdx; i < cylPool.length; i++) cylPool[i]!.mesh.visible = false;
        for (let i = octaIdx; i < octaPool.length; i++) octaPool[i]!.mesh.visible = false;
        for (let i = ringIdx; i < ringPool.length; i++) ringPool[i]!.mesh.visible = false;
        for (let i = coneIdx; i < conePool.length; i++) conePool[i]!.mesh.visible = false;
        for (let i = enemyIdx; i < enemyPool.length; i++) enemyPool[i]!.mesh.visible = false;
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      ro.disconnect();
      heroSpriteRef.current = null;
      railGeo.dispose();
      railMat.dispose();
      hitPlaneGeo.dispose();
      hitPlaneMat.dispose();
      boxGeo.dispose();
      cylGeo.dispose();
      octaGeo.dispose();
      ringGeo.dispose();
      coneGeo.dispose();
      enemyGeo.dispose();
      heroMat.dispose();
      spriteTexRef.current?.dispose();
      glowTex?.dispose();
      bgGeo.dispose();
      bgPointsMat.dispose();
      landmarkBoxGeo.dispose();
      groundPlaneGeo.dispose();
      groundPlaneMat.dispose();
      for (const lm of landmarkPool) lm.mat.dispose();
      for (const wp of washPool) wp.mat.dispose();
      for (const b of boxPool) b.mat.dispose();
      for (const c of cylPool) c.mat.dispose();
      for (const o of octaPool) o.mat.dispose();
      for (const r of ringPool) r.mat.dispose();
      for (const k of conePool) k.mat.dispose();
      for (const e of enemyPool) e.mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div
        onPointerDown={onTap}
        className="w-full h-full flex items-center justify-center bg-[#081022] text-slate-300 text-xs p-4 text-center cursor-pointer"
      >
        3D WebGL context unavailable on this device — switch back to 2D mode in the top bar.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerDown={onTap}
      className="w-full h-full touch-none cursor-pointer"
      data-luminous-stage="true"
    />
  );
}
