import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { StudioHeroState, StudioSimulationSnapshot } from '@crickiq/game-engine';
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
}

const STATE_FRAME_MAP: Record<StudioHeroState, number[]> = {
  idle: [0, 1],
  jump: [2],
  fall: [3],
  claw_hang: [4, 5],
  tumble: [6],
  celebrate: [7],
};

// Map logical 390x720 coordinates into a crisp centered 3D corridor (~12 x 22 world units)
const SCALE = 0.03;

function toWorldX(px: number, vw: number): number {
  return (px - vw / 2) * SCALE;
}

function toWorldY(py: number, vh: number): number {
  return (vh / 2 - py) * SCALE;
}

export function StudioPackage3DCanvas({
  snapshot,
  getSnapshot,
  spriteUrl,
  onTap,
}: StudioPackage3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const snapshotRef = useRef<StudioSimulationSnapshot | null>(snapshot);
  snapshotRef.current = snapshot;
  const getSnapshotRef = useRef<(() => StudioSimulationSnapshot | null) | undefined>(getSnapshot);
  getSnapshotRef.current = getSnapshot;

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

  // Load / hot-swap 4x2 sprite atlas onto THREE.Texture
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
      () => {
        // Keep clean fallback material color if texture fails
      }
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
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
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
    scene.fog = new THREE.FogExp2('#070B1A', 0.018);

    const camera = new THREE.PerspectiveCamera(
      46,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      120
    );
    camera.position.set(0, 1.5, 22);

    const hemiLight = new THREE.HemisphereLight('#7CEEFF', '#1E1B4B', 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.35);
    keyLight.position.set(6, 12, 14);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#2BE4FF', 2.4, 30);
    rimLight.position.set(-5, 3, 6);
    scene.add(rimLight);

    // Tower side pillars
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

    // Summit Beacon Torus Ring
    const summitGeo = new THREE.TorusGeometry(2.1, 0.14, 14, 48);
    const summitMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F59E0B',
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.6,
    });
    const summitRing = new THREE.Mesh(summitGeo, summitMat);
    summitRing.rotation.x = Math.PI * 0.42;
    scene.add(summitRing);

    // Pooled 3D bars + gold sweet-spot markers
    const barGeo = new THREE.BoxGeometry(1, 1, 1);
    const barMeshes: Array<{
      body: THREE.Mesh;
      perfect: THREE.Mesh;
      bodyMat: THREE.MeshStandardMaterial;
      perfMat: THREE.MeshStandardMaterial;
    }> = [];
    for (let i = 0; i < 12; i++) {
      const bodyMat = new THREE.MeshStandardMaterial({
        color: '#2563EB',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.45,
      });
      const perfMat = new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F59E0B',
        emissiveIntensity: 0.8,
        roughness: 0.2,
      });
      const body = new THREE.Mesh(barGeo, bodyMat);
      const perfect = new THREE.Mesh(barGeo, perfMat);
      body.visible = false;
      perfect.visible = false;
      scene.add(body, perfect);
      barMeshes.push({ body, perfect, bodyMat, perfMat });
    }

    // Hero Sprite + Fever Shield Bubble
    const heroMat = new THREE.SpriteMaterial({
      color: '#FFFFFF',
      map: spriteTexRef.current,
      transparent: true,
    });
    const heroSprite = new THREE.Sprite(heroMat);
    heroSprite.scale.set(2.15, 2.15, 1);
    heroSpriteRef.current = heroSprite;
    scene.add(heroSprite);

    const shieldGeo = new THREE.SphereGeometry(1.15, 20, 16);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: '#2BE4FF',
      emissive: '#2BE4FF',
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    shieldBubble.visible = false;
    scene.add(shieldBubble);

    const ro = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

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

      if (snap) {
        const vw = snap.viewportWidth;
        const vh = snap.viewportHeight;
        const camOffsetWorldY = -snap.cameraY * SCALE;

        // Dynamically fit camera distance so the entire 12.8-unit tower corridor stays unclipped on portrait & desktop
        const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const minZForWidth = 6.5 / (Math.max(0.35, camera.aspect) * halfTan);
        const camZ = Math.max(22, minZForWidth);

        camera.position.set(0, camOffsetWorldY + 1.2, camZ);
        camera.lookAt(0, camOffsetWorldY + 0.5, 0);

        leftRail.position.y = camOffsetWorldY;
        rightRail.position.y = camOffsetWorldY;

        const summitPxY = vh - 110 - snap.summitTargetBars * 24 - 36;
        summitRing.position.set(0, toWorldY(summitPxY, vh), 0);
        summitRing.rotation.z = snap.elapsedSec * 1.4;
        summitMat.emissiveIntensity = 0.6 + glow * 1.1;

        for (let i = 0; i < barMeshes.length; i++) {
          const pool = barMeshes[i]!;
          const bar = snap.bars[i];
          if (!bar) {
            pool.body.visible = false;
            pool.perfect.visible = false;
            continue;
          }
          pool.body.visible = true;
          const bw = bar.width * SCALE;
          const bh = bar.height * SCALE;
          const cx = toWorldX(bar.x + bar.width / 2, vw);
          const cy = toWorldY(bar.y + bar.height / 2, vh);
          pool.body.scale.set(bw, bh, 1.5);
          pool.body.position.set(cx, cy, 0);

          if (bar.floorIndex === 0) {
            pool.bodyMat.color.set('#334155');
            pool.bodyMat.emissive.set('#1E293B');
            pool.bodyMat.emissiveIntensity = 0.2;
          } else if (bar.landed) {
            pool.bodyMat.color.set('#38BDF8');
            pool.bodyMat.emissive.set('#2563EB');
            pool.bodyMat.emissiveIntensity = 0.35 + glow * 0.5;
          } else {
            pool.bodyMat.color.set(snap.feverActive ? '#E879F9' : '#2BE4FF');
            pool.bodyMat.emissive.set(snap.feverActive ? '#C026D3' : '#0284C7');
            pool.bodyMat.emissiveIntensity = 0.55 + glow * 0.9;
          }

          if (bar.floorIndex > 0 && bar.perfectZoneWidth > 0) {
            pool.perfect.visible = true;
            pool.perfect.scale.set(bar.perfectZoneWidth * SCALE, bh * 0.24, 1.56);
            pool.perfect.position.set(cx, cy + bh * 0.42, 0);
          } else {
            pool.perfect.visible = false;
          }
        }

        const hx = toWorldX(snap.hero.x, vw);
        const hy = toWorldY(snap.hero.y, vh) + 0.12;
        heroSprite.position.set(hx, hy, 0.95);
        heroSprite.material.rotation =
          snap.hero.state === 'tumble' ? (-snap.hero.tumbleAngleDeg * Math.PI) / 180 : 0;

        const frames = STATE_FRAME_MAP[snap.hero.state] ?? [0];
        const frameIdx = frames[Math.floor(snap.elapsedSec * 7) % frames.length] ?? 0;
        const tex = spriteTexRef.current;
        if (tex) {
          const col = frameIdx % 4;
          const row = Math.floor(frameIdx / 4);
          tex.repeat.set(0.25 * snap.hero.facing, 0.5);
          tex.offset.set(
            snap.hero.facing > 0 ? col * 0.25 : (col + 1) * 0.25,
            (1 - row) * 0.5
          );
        }

        shieldBubble.visible = snap.shieldCount > 0;
        shieldBubble.position.copy(heroSprite.position);
        shieldBubble.rotation.y = snap.elapsedSec * 2.2;
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      heroSpriteRef.current = null;
      railGeo.dispose();
      railMat.dispose();
      summitGeo.dispose();
      summitMat.dispose();
      barGeo.dispose();
      shieldGeo.dispose();
      shieldMat.dispose();
      heroMat.dispose();
      spriteTexRef.current?.dispose();
      for (const m of barMeshes) {
        m.bodyMat.dispose();
        m.perfMat.dispose();
      }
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
