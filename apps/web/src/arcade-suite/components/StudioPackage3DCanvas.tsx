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
  onGridCellInteract?: (cell: number, isDrag: boolean) => void;
}

const STATE_FRAME_MAP: Record<StudioHeroState, number[]> = {
  idle: [0, 1],
  run: [0, 1],
  jump: [2],
  fall: [3],
  wall_slide: [4, 5],
  dash: [4],
  claw_hang: [4, 5],
  tumble: [6],
  hurt: [6],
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

    // Side-scroller pooled meshes (platforms, enemies, collectibles, spikes, goal, checkpoint)
    const platMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#2563EB',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(barGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      platMeshes.push({ mesh, mat });
    }

    const enemyGeo = new THREE.SphereGeometry(0.48, 16, 12);
    const enemyMat = new THREE.MeshStandardMaterial({
      color: '#F43F5E',
      emissive: '#9F1239',
      emissiveIntensity: 0.5,
      roughness: 0.3,
    });
    const enemyMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(enemyGeo, enemyMat);
      m.visible = false;
      scene.add(m);
      enemyMeshes.push(m);
    }

    const gemGeo = new THREE.OctahedronGeometry(0.32, 0);
    const gemMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#F59E0B',
      emissiveIntensity: 0.75,
      roughness: 0.15,
      metalness: 0.5,
    });
    const gemMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(gemGeo, gemMat);
      m.visible = false;
      scene.add(m);
      gemMeshes.push(m);
    }

    const spikeGeo = new THREE.ConeGeometry(0.28, 0.52, 6);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: '#FB7185',
      emissive: '#E11D48',
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    const spikeMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(spikeGeo, spikeMat);
      m.visible = false;
      scene.add(m);
      spikeMeshes.push(m);
    }

    const cpMesh = new THREE.Mesh(
      barGeo,
      new THREE.MeshStandardMaterial({ color: '#FACC15', emissive: '#22C55E', emissiveIntensity: 0.35 })
    );
    cpMesh.scale.set(0.55, 1.5, 0.6);
    cpMesh.visible = false;
    scene.add(cpMesh);

    const goalPortalMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.12, 12, 32),
      new THREE.MeshStandardMaterial({ color: '#22D3EE', emissive: '#0EA5E9', emissiveIntensity: 0.9 })
    );
    goalPortalMesh.visible = false;
    scene.add(goalPortalMesh);

    // Grid Puzzle 3D Board Group (max 8x8 = 64 cells, walls, nodes, path links)
    const gridGroup = new THREE.Group();
    gridGroup.rotation.x = -0.32;
    gridGroup.visible = false;
    scene.add(gridGroup);

    const gridHitPlaneGeo = new THREE.PlaneGeometry(1, 1);
    const gridHitPlaneMat = new THREE.MeshBasicMaterial({ visible: false });
    const gridHitPlane = new THREE.Mesh(gridHitPlaneGeo, gridHitPlaneMat);
    gridGroup.add(gridHitPlane);

    const gridTileMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#172347',
        emissive: '#0F172A',
        emissiveIntensity: 0.25,
        roughness: 0.3,
        metalness: 0.35,
      });
      const mesh = new THREE.Mesh(barGeo, mat);
      mesh.visible = false;
      gridGroup.add(mesh);
      gridTileMeshes.push({ mesh, mat });
    }

    const gridNodeGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.22, 20);
    const gridNodeMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#2BE4FF',
        emissive: '#0284C7',
        emissiveIntensity: 0.7,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(gridNodeGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      gridGroup.add(mesh);
      gridNodeMeshes.push({ mesh, mat });
    }

    const gridWallMat = new THREE.MeshStandardMaterial({
      color: '#FB7185',
      emissive: '#E11D48',
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const gridWallMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(barGeo, gridWallMat);
      m.visible = false;
      gridGroup.add(m);
      gridWallMeshes.push(m);
    }

    const gridLinkMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#F59E0B',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const gridLinkMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(barGeo, gridLinkMat);
      m.visible = false;
      gridGroup.add(m);
      gridLinkMeshes.push(m);
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let gridDragging = false;
    let lastDraggedCell = -1;

    const raycastGridCell = (clientX: number, clientY: number, isDrag: boolean) => {
      const snap = getSnapshotRef.current?.() ?? snapshotRef.current;
      const gp = snap?.gridPuzzle;
      if (!gp || snap?.worldMode !== 'grid_puzzle' || !gridInteractRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(gridHitPlane, false);
      const uv = hits[0]?.uv;
      if (!uv) return;
      const col = Math.min(gp.cols - 1, Math.max(0, Math.floor(uv.x * gp.cols)));
      const row = Math.min(gp.rows - 1, Math.max(0, Math.floor((1 - uv.y) * gp.rows)));
      const cell = row * gp.cols + col;
      if (isDrag && cell === lastDraggedCell) return;
      lastDraggedCell = cell;
      gridInteractRef.current(cell, isDrag);
    };

    const onCanvasPointerDown = (ev: PointerEvent) => {
      const snap = getSnapshotRef.current?.() ?? snapshotRef.current;
      if (snap?.worldMode === 'grid_puzzle') {
        gridDragging = true;
        lastDraggedCell = -1;
        raycastGridCell(ev.clientX, ev.clientY, false);
      }
    };
    const onCanvasPointerMove = (ev: PointerEvent) => {
      if (!gridDragging) return;
      raycastGridCell(ev.clientX, ev.clientY, true);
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
        const isGrid = snap.worldMode === 'grid_puzzle' && Boolean(snap.gridPuzzle);
        const isSide = snap.worldMode === 'side_scroll';

        leftRail.visible = !isSide && !isGrid;
        rightRail.visible = !isSide && !isGrid;
        summitRing.visible = !isSide && !isGrid;
        gridGroup.visible = isGrid;

        if (isGrid && snap.gridPuzzle) {
          const gp = snap.gridPuzzle;
          for (const pool of barMeshes) {
            pool.body.visible = false;
            pool.perfect.visible = false;
          }
          for (const p of platMeshes) p.mesh.visible = false;
          for (const m of enemyMeshes) m.visible = false;
          for (const m of gemMeshes) m.visible = false;
          for (const m of spikeMeshes) m.visible = false;
          cpMesh.visible = false;
          goalPortalMesh.visible = false;

          const tileStep = 1.45;
          const boardWorldW = gp.cols * tileStep;
          const boardWorldH = gp.rows * tileStep;
          gridHitPlane.scale.set(boardWorldW, boardWorldH, 1);
          gridHitPlane.position.set(0, 0, 0.22);

          const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
          const fitWidthZ = (boardWorldW * 0.62) / (Math.max(0.4, camera.aspect) * halfTan);
          const fitHeightZ = (boardWorldH * 0.68) / halfTan;
          camera.position.set(0, -0.4, Math.max(12, fitWidthZ, fitHeightZ));
          camera.lookAt(0, 0, 0);

          const isStar = gp.themeVariant === 'star_trail';
          const isFrost = gp.themeVariant === 'frost_prism';
          const isMeadow = gp.themeVariant === 'bot_meadow';
          gridLinkMat.color.set(isStar ? '#E879F9' : isFrost ? '#67E8F9' : isMeadow ? '#34D399' : '#FFB81C');
          gridLinkMat.emissive.set(isStar ? '#C026D3' : isFrost ? '#0284C7' : isMeadow ? '#059669' : '#D97706');
          gridLinkMat.emissiveIntensity = 0.6 + glow * 0.7;

          const visitedSet = new Set(gp.path);
          const cellCenter = (cell: number) => {
            const r = Math.floor(cell / gp.cols);
            const c = cell % gp.cols;
            return {
              x: (c - (gp.cols - 1) / 2) * tileStep,
              y: ((gp.rows - 1) / 2 - r) * tileStep,
            };
          };

          const nCells = gp.rows * gp.cols;
          for (let i = 0; i < gridTileMeshes.length; i++) {
            const t = gridTileMeshes[i]!;
            if (i >= nCells) {
              t.mesh.visible = false;
              continue;
            }
            const pos = cellCenter(i);
            const visited = visitedSet.has(i);
            t.mesh.visible = true;
            t.mesh.scale.set(tileStep * 0.9, tileStep * 0.9, visited ? 0.36 : 0.24);
            t.mesh.position.set(pos.x, pos.y, visited ? 0.06 : 0);
            t.mat.color.set(
              visited
                ? isStar ? '#3B1E78' : isFrost ? '#164E63' : '#1E3A5F'
                : isStar ? '#1D153F' : '#14203E'
            );
            t.mat.emissiveIntensity = visited ? 0.4 + glow * 0.5 : 0.2;
          }

          for (let i = 0; i < gridLinkMeshes.length; i++) {
            const lm = gridLinkMeshes[i]!;
            const a = gp.path[i];
            const b = gp.path[i + 1];
            if (a === undefined || b === undefined) {
              lm.visible = false;
              continue;
            }
            const pa = cellCenter(a);
            const pb = cellCenter(b);
            lm.visible = true;
            lm.position.set((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, 0.3);
            if (Math.abs(pa.x - pb.x) > Math.abs(pa.y - pb.y)) {
              lm.scale.set(tileStep * 1.02, 0.34, 0.22);
            } else {
              lm.scale.set(0.34, tileStep * 1.02, 0.22);
            }
          }

          let nodeIdx = 0;
          for (let i = 0; i < nCells && nodeIdx < gridNodeMeshes.length; i++) {
            const num = gp.numbers[i] ?? 0;
            if (num <= 0) continue;
            const nm = gridNodeMeshes[nodeIdx++]!;
            const pos = cellCenter(i);
            const reached = visitedSet.has(i);
            nm.mesh.visible = true;
            nm.mesh.position.set(pos.x, pos.y, 0.32);
            nm.mat.color.set(reached ? '#FDE047' : '#2BE4FF');
            nm.mat.emissive.set(reached ? '#F59E0B' : '#0284C7');
          }
          for (let i = nodeIdx; i < gridNodeMeshes.length; i++) {
            gridNodeMeshes[i]!.mesh.visible = false;
          }

          for (let i = 0; i < gridWallMeshes.length; i++) {
            const wm = gridWallMeshes[i]!;
            const w = gp.walls[i];
            if (!w) {
              wm.visible = false;
              continue;
            }
            const pa = cellCenter(w[0]);
            const pb = cellCenter(w[1]);
            wm.visible = true;
            wm.position.set((pa.x + pb.x) / 2, (pa.y + pb.y) / 2, 0.36);
            if (Math.abs(pa.x - pb.x) > Math.abs(pa.y - pb.y)) {
              wm.scale.set(0.16, tileStep * 0.94, 0.45);
            } else {
              wm.scale.set(tileStep * 0.94, 0.16, 0.45);
            }
          }

          const headCell = gp.path[gp.path.length - 1] ?? 0;
          const headPos = cellCenter(headCell);
          heroSprite.visible = gp.showHeroToken;
          if (gp.showHeroToken) {
            const worldPos = new THREE.Vector3(headPos.x, headPos.y, 0.85);
            gridGroup.localToWorld(worldPos);
            heroSprite.position.copy(worldPos);
            heroSprite.scale.set(1.25, 1.25, 1);
          }
          shieldBubble.visible = false;
        } else if (isSide) {
          const camCenterWorldX = toWorldX((snap.cameraX ?? 0) + vw / 2, vw);
          const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
          const spanHalfWorldW = (vw * SCALE) * 0.52;
          const minZForWidth = spanHalfWorldW / (Math.max(0.4, camera.aspect) * halfTan);
          const camZ = Math.max(15, minZForWidth);

          camera.position.set(camCenterWorldX, 0.6, camZ);
          camera.lookAt(camCenterWorldX, 0, 0);

          for (const pool of barMeshes) {
            pool.body.visible = false;
            pool.perfect.visible = false;
          }

          const plats = snap.platforms ?? [];
          for (let i = 0; i < platMeshes.length; i++) {
            const p = platMeshes[i]!;
            const plat = plats[i];
            if (!plat || plat.collapsed) {
              p.mesh.visible = false;
              continue;
            }
            p.mesh.visible = true;
            p.mesh.scale.set(plat.width * SCALE, plat.height * SCALE, 1.8);
            p.mesh.position.set(
              toWorldX(plat.x + plat.width / 2, vw),
              toWorldY(plat.y + plat.height / 2, vh),
              0
            );
            if (plat.kind === 'ground') {
              p.mat.color.set('#1E3A8A');
              p.mat.emissive.set('#0F172A');
              p.mat.emissiveIntensity = 0.25;
            } else if (plat.kind === 'bouncy') {
              p.mat.color.set('#FACC15');
              p.mat.emissive.set('#EA580C');
              p.mat.emissiveIntensity = 0.5 + glow * 0.6;
            } else if (plat.kind === 'moving') {
              p.mat.color.set('#A855F7');
              p.mat.emissive.set('#7E22CE');
              p.mat.emissiveIntensity = 0.45 + glow * 0.6;
            } else {
              p.mat.color.set('#38BDF8');
              p.mat.emissive.set('#0284C7');
              p.mat.emissiveIntensity = 0.45 + glow * 0.5;
            }
          }

          const enemies = snap.enemies ?? [];
          for (let i = 0; i < enemyMeshes.length; i++) {
            const m = enemyMeshes[i]!;
            const en = enemies[i];
            if (!en || !en.alive) {
              m.visible = false;
              continue;
            }
            m.visible = true;
            m.position.set(
              toWorldX(en.x + en.width / 2, vw),
              toWorldY(en.y + en.height / 2, vh),
              0.4
            );
          }

          const items = snap.collectibles ?? [];
          for (let i = 0; i < gemMeshes.length; i++) {
            const m = gemMeshes[i]!;
            const item = items[i];
            if (!item || item.collected) {
              m.visible = false;
              continue;
            }
            m.visible = true;
            const scaleBoost = item.kind === 'key' ? 1.5 : 1;
            m.scale.setScalar(scaleBoost);
            m.position.set(
              toWorldX(item.x, vw),
              toWorldY(item.y + Math.sin(snap.elapsedSec * 5 + item.id) * 4, vh),
              0.45
            );
            m.rotation.y = snap.elapsedSec * 3 + item.id;
          }

          const hazList = snap.hazards ?? [];
          for (let i = 0; i < spikeMeshes.length; i++) {
            const m = spikeMeshes[i]!;
            const h = hazList[i];
            if (!h) {
              m.visible = false;
              continue;
            }
            m.visible = true;
            m.position.set(toWorldX(h.x + h.width / 2, vw), toWorldY(h.y + h.height / 2, vh), 0.2);
          }

          if (snap.checkpoint) {
            cpMesh.visible = true;
            cpMesh.position.set(
              toWorldX(snap.checkpoint.x + snap.checkpoint.width / 2, vw),
              toWorldY(snap.checkpoint.y + snap.checkpoint.height / 2, vh),
              0.15
            );
            (cpMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = snap.checkpoint.activated ? 0.9 : 0.25;
          } else {
            cpMesh.visible = false;
          }

          if (snap.goal) {
            goalPortalMesh.visible = true;
            goalPortalMesh.position.set(
              toWorldX(snap.goal.x + snap.goal.width / 2, vw),
              toWorldY(snap.goal.y + snap.goal.height / 2, vh),
              0.2
            );
            goalPortalMesh.rotation.z = snap.elapsedSec * 1.8;
          } else {
            goalPortalMesh.visible = false;
          }
        } else {
          for (const p of platMeshes) p.mesh.visible = false;
          for (const m of enemyMeshes) m.visible = false;
          for (const m of gemMeshes) m.visible = false;
          for (const m of spikeMeshes) m.visible = false;
          cpMesh.visible = false;
          goalPortalMesh.visible = false;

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
        }

        if (!isGrid) {
          heroSprite.visible = true;
          heroSprite.scale.set(2.15, 2.15, 1);
          const hx = toWorldX(snap.hero.x, vw);
          const hy = toWorldY(snap.hero.y, vh) + 0.12;
          heroSprite.position.set(hx, hy, 0.95);
          heroSprite.material.rotation =
            snap.hero.state === 'tumble' ? (-snap.hero.tumbleAngleDeg * Math.PI) / 180 : 0;

          shieldBubble.visible = snap.shieldCount > 0;
          shieldBubble.position.copy(heroSprite.position);
          shieldBubble.rotation.y = snap.elapsedSec * 2.2;
        }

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
      gridHitPlaneGeo.dispose();
      gridHitPlaneMat.dispose();
      gridNodeGeo.dispose();
      gridWallMat.dispose();
      gridLinkMat.dispose();
      for (const t of gridTileMeshes) t.mat.dispose();
      for (const n of gridNodeMeshes) n.mat.dispose();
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
      for (const p of platMeshes) {
        p.mat.dispose();
      }
      enemyGeo.dispose();
      enemyMat.dispose();
      gemGeo.dispose();
      gemMat.dispose();
      spikeGeo.dispose();
      spikeMat.dispose();
      cpMesh.geometry.dispose();
      (cpMesh.material as THREE.Material).dispose();
      goalPortalMesh.geometry.dispose();
      (goalPortalMesh.material as THREE.Material).dispose();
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
