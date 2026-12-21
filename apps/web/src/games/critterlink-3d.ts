/**
 * Critterlink v3 — True 3D Miniature Diorama View (Three.js)
 *
 * Renders the exact same multi-zone Critterlink world state using beveled 3D
 * floating mossy islands, raised 3D cobblestone paths, rotating cedar plank
 * brook bridges, 3D toadstools, animated 3D rivers & ferry boats, and crisp
 * chroma-keyed upright billboard critters with hop arcs, squash-and-stretch,
 * waddle tilt, and contact shadows!
 */

import * as THREE from 'three';
import {
  getCritterlinkConnectors,
  type CritterMood,
  type CritterProfile,
  type CritterlinkDir,
  type CritterlinkStageSpec,
  type CritterlinkTile,
  type CritterlinkWorldBiome,
} from '@crickiq/game-engine';

export interface ZoneLayout3D {
  x: number;
  y: number;
  sizePx: number;
  tile: number;
  gap: number;
  channelAfterW: number;
  channelAfterH: number;
  axis: 'horizontal' | 'vertical';
}

export interface CellState3D {
  r: number;
  c: number;
  kind: CritterlinkTile['kind'];
  visAngle: number;
  elev: number;
  lit: boolean;
  isHint: boolean;
  isHover: boolean;
}

export interface RenderFrame3D {
  time: number;
  camX: number;
  camY: number;
  camZoom: number;
  baseZoneZoom: number;
  journeyAxis: 'horizontal' | 'vertical';
  worldBounds: { minX: number; maxX: number; minY: number; maxY: number };
  activeZoneIdx: number;
  mapPeek: boolean;
  phase: 'flyover' | 'cheer_before_walk' | 'walking_zone' | 'sailing_ferry' | 'reunion' | 'playing';
  sailKind: 'ferry' | 'bridge';
  travelerPos: { x: number; y: number };
  travelerHopY: number;
  travelerSquash: number; // > 1 = stretched tall, < 1 = squashed wide
  travelerTilt: number;
  travelerFlipX: number;
  travelerMood: CritterMood;
  travelerFrameKey?: string;
  destPos: { x: number; y: number };
  destMood: CritterMood;
  hintNeed: number;
  cells: CellState3D[][][];
}

const WORLD_SCALE = 0.012;

interface TileMeshRef {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  topMat: THREE.MeshStandardMaterial;
  borderRing: THREE.Mesh;
  borderMat: THREE.MeshBasicMaterial;
  pathPivot: THREE.Group;
  pathMats: THREE.MeshStandardMaterial[];
  flowerGroup: THREE.Group | null;
  waterMesh: THREE.Mesh | null;
  waypointGroup: THREE.Group | null;
  waypointMat: THREE.MeshStandardMaterial | null;
  baseY: number;
  isBrook: boolean;
}

interface ZoneGroupRef {
  root: THREE.Group;
  tiles: TileMeshRef[][];
  channelRoot: THREE.Group | null;
  idleBoat: THREE.Group | null;
  boatDepartPos: THREE.Vector3 | null;
  boatArrivePos: THREE.Vector3 | null;
  waterMeshes: THREE.Mesh[];
}

function makeRoundBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  return new THREE.BoxGeometry(w, h, d);
}

export class Critterlink3DView {
  readonly domElement: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private worldRoot = new THREE.Group();
  private zoneRefs: ZoneGroupRef[] = [];
  private hitMeshes: THREE.Mesh[] = [];

  private travelerSprite: THREE.Sprite;
  private travelerShadow: THREE.Mesh;
  private destSprite: THREE.Sprite;
  private destShadow: THREE.Mesh;
  private activeBoatGroup: THREE.Group;
  private boatTexture: THREE.CanvasTexture | null = null;
  private hintRingMesh: THREE.Mesh;

  private texCache = new Map<string, THREE.CanvasTexture>();
  private lastTravelerKey = '';
  private lastDestKey = '';
  private cssW = 800;
  private cssH = 600;
  private disposed = false;

  // Shared lights updated per biome
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false; // Fast crisp soft disc shadows for mobile 60fps
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.domElement = this.renderer.domElement;
    this.domElement.style.position = 'absolute';
    this.domElement.style.inset = '0';
    this.domElement.style.width = '100%';
    this.domElement.style.height = '100%';
    this.domElement.style.pointerEvents = 'none';
    container.appendChild(this.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.2, 160);

    this.hemiLight = new THREE.HemisphereLight('#fffaf0', '#7ca87e', 1.18);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff2d2', 1.15);
    this.dirLight.position.set(-8, 16, 10);
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight('#cdeeff', 0.42);
    this.rimLight.position.set(10, 6, -10);
    this.scene.add(this.rimLight);

    this.scene.add(this.worldRoot);

    const shadowGeo = new THREE.CircleGeometry(0.42, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#233b2b',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });

    this.travelerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.travelerShadow.position.y = 0.04;
    this.scene.add(this.travelerShadow);

    this.destShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.destShadow.position.y = 0.04;
    this.scene.add(this.destShadow);

    this.travelerSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08, depthWrite: false }),
    );
    this.travelerSprite.center.set(0.5, 0.08);
    this.travelerSprite.renderOrder = 4;
    this.scene.add(this.travelerSprite);

    this.destSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08, depthWrite: false }),
    );
    this.destSprite.center.set(0.5, 0.08);
    this.destSprite.renderOrder = 4;
    this.scene.add(this.destSprite);

    this.activeBoatGroup = this.buildBoatMesh();
    this.activeBoatGroup.visible = false;
    this.scene.add(this.activeBoatGroup);

    const ringGeo = new THREE.RingGeometry(0.54, 0.65, 4);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.rotateY(Math.PI / 4);
    this.hintRingMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffd166',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    this.hintRingMesh.visible = false;
    this.scene.add(this.hintRingMesh);
  }

  private buildBoatMesh(): THREE.Group {
    const g = new THREE.Group();
    const boxGroup = new THREE.Group();
    boxGroup.name = 'boatFallbackBox';
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.24, 0.68),
      new THREE.MeshStandardMaterial({ color: '#a56e3e', roughness: 0.72 }),
    );
    hull.position.y = 0.08;
    boxGroup.add(hull);
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.08, 0.56),
      new THREE.MeshStandardMaterial({ color: '#d09d65', roughness: 0.75 }),
    );
    deck.position.y = 0.2;
    boxGroup.add(deck);
    boxGroup.visible = !this.boatTexture;
    g.add(boxGroup);

    // Crisp hand-crafted miniature wooden riverboat sprite placed BEHIND passenger
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.08, depthWrite: false }),
    );
    sprite.name = 'boatSprite';
    sprite.scale.set(1.76, 1.22, 1);
    sprite.position.set(0, 0.3, -0.1);
    sprite.renderOrder = 2;
    sprite.visible = Boolean(this.boatTexture);
    if (this.boatTexture) {
      sprite.material.map = this.boatTexture;
    }
    g.add(sprite);
    return g;
  }

  setBoatCanvas(boatCanvas: HTMLCanvasElement | null): void {
    if (!boatCanvas) return;
    if (this.boatTexture) this.boatTexture.dispose();
    this.boatTexture = new THREE.CanvasTexture(boatCanvas);
    this.boatTexture.colorSpace = THREE.SRGBColorSpace;
    const updateBoat = (group: THREE.Group | null) => {
      if (!group) return;
      const sp = group.getObjectByName('boatSprite') as THREE.Sprite | undefined;
      const fb = group.getObjectByName('boatFallbackBox');
      if (sp) {
        sp.material.map = this.boatTexture;
        sp.material.needsUpdate = true;
        sp.visible = true;
      }
      if (fb) fb.visible = false;
    };
    updateBoat(this.activeBoatGroup);
    for (const zr of this.zoneRefs) updateBoat(zr.idleBoat);
  }

  setSize(w: number, h: number): void {
    this.cssW = Math.max(100, w);
    this.cssH = Math.max(100, h);
    this.renderer.setSize(this.cssW, this.cssH, false);
    this.camera.aspect = this.cssW / this.cssH;
    this.camera.updateProjectionMatrix();
  }

  setVisible(visible: boolean): void {
    this.domElement.style.display = visible ? 'block' : 'none';
  }

  private clearWorld(): void {
    while (this.worldRoot.children.length > 0) {
      const child = this.worldRoot.children[0]!;
      this.worldRoot.remove(child);
    }
    this.zoneRefs = [];
    this.hitMeshes = [];
  }

  buildStage(
    stage: CritterlinkStageSpec,
    layouts: ZoneLayout3D[],
    biome: CritterlinkWorldBiome,
  ): void {
    this.clearWorld();
    this.hemiLight.color.set(biome.skyTop);
    this.hemiLight.groundColor.set(biome.islandSide);
    this.dirLight.color.set('#fff5dc');

    const tileUnit = (layouts[0]?.tile ?? 92) * WORLD_SCALE;
    const dirtMat = new THREE.MeshStandardMaterial({ color: biome.islandSide, roughness: 0.9 });
    const waterBaseMat = new THREE.MeshStandardMaterial({
      color: biome.waterDeep,
      roughness: 0.25,
      metalness: 0.08,
    });
    const waterTopMat = new THREE.MeshStandardMaterial({
      color: biome.waterTop,
      roughness: 0.2,
      metalness: 0.12,
      transparent: true,
      opacity: 0.9,
    });
    const dockMat = new THREE.MeshStandardMaterial({ color: '#c48f56', roughness: 0.72 });
    const dockSideMat = new THREE.MeshStandardMaterial({ color: '#784e27', roughness: 0.85 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.75 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#e86f5a', roughness: 0.55 });
    const dotMat = new THREE.MeshStandardMaterial({ color: '#fff7e8', roughness: 0.6 });

    for (let zi = 0; zi < stage.zones.length; zi++) {
      const z = stage.zones[zi]!;
      const zl = layouts[zi]!;
      const zRoot = new THREE.Group();
      this.worldRoot.add(zRoot);

      const step = (zl.tile + zl.gap) * WORLD_SCALE;
      const originX = zl.x * WORLD_SCALE;
      const originZ = zl.y * WORLD_SCALE;
      const zoneW = zl.sizePx * WORLD_SCALE;

      // Explicit Entry & Exit wooden docks
      this.addDock(zRoot, originX, originZ, step, tileUnit, z.entry, dockMat, dockSideMat, false);
      this.addDock(zRoot, originX, originZ, step, tileUnit, z.exit, dockMat, dockSideMat, true);

      const tileRefs: TileMeshRef[][] = [];
      for (let r = 0; r < z.size; r++) {
        const rowRefs: TileMeshRef[] = [];
        for (let c = 0; c < z.size; c++) {
          const tile = z.tiles[r]![c]!;
          const isBrook = z.terrain[r]?.[c] === 'brook';
          const wx = originX + c * step + tileUnit * 0.5;
          const wz = originZ + r * step + tileUnit * 0.5;

          const tGroup = new THREE.Group();
          tGroup.position.set(wx, 0, wz);
          zRoot.add(tGroup);

          const topMat = isBrook
            ? waterTopMat
            : new THREE.MeshStandardMaterial({
                color: biome.islandTop,
                roughness: 0.82,
              });

          // 3D floating island cliff underside
          const baseH = isBrook ? 0.34 : 0.42;
          const baseMesh = new THREE.Mesh(
            makeRoundBoxGeo(tileUnit * 0.96, baseH, tileUnit * 0.96),
            isBrook ? waterBaseMat : dirtMat,
          );
          baseMesh.position.y = -baseH * 0.5 - 0.08;
          tGroup.add(baseMesh);

          // Lush moss top face / animated brook surface
          const topMesh = new THREE.Mesh(
            makeRoundBoxGeo(tileUnit, isBrook ? 0.1 : 0.14, tileUnit),
            topMat,
          );
          topMesh.position.y = isBrook ? -0.05 : -0.07;
          topMesh.userData = { zoneIdx: zi, r, c };
          tGroup.add(topMesh);
          this.hitMeshes.push(topMesh);

          // Outer edge frame ring (matches full tile edge cleanly for hover/hint/lit)
          const bGeo = new THREE.RingGeometry(tileUnit * 0.65, tileUnit * 0.70, 4);
          bGeo.rotateX(-Math.PI / 2);
          bGeo.rotateY(Math.PI / 4);
          const borderMat = new THREE.MeshBasicMaterial({
            color: '#ffffff',
            transparent: true,
            opacity: 0.0,
            side: THREE.DoubleSide,
          });
          const borderRing = new THREE.Mesh(bGeo, borderMat);
          borderRing.position.y = 0.018;
          tGroup.add(borderRing);

          // Path / Bridge / Mushroom mesh inside tile
          const pathPivot = new THREE.Group();
          pathPivot.position.y = 0.01;
          tGroup.add(pathPivot);

          const pathMats: THREE.MeshStandardMaterial[] = [];
          let flowerGroup: THREE.Group | null = null;

          if (tile.kind === 'locked') {
            if (!isBrook) {
              // Cute 3D Toadstool Mushroom obstacle
              const mush = new THREE.Group();
              const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 12), stemMat);
              stem.position.y = 0.12;
              mush.add(stem);
              const cap = new THREE.Mesh(
                new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
                capMat,
              );
              cap.position.y = 0.24;
              mush.add(cap);
              for (const [dx, dy, dz, rDot] of [
                [-0.14, 0.44, 0.14, 0.056],
                [0.16, 0.41, 0.1, 0.054],
                [-0.02, 0.50, -0.05, 0.058],
                [0.06, 0.37, -0.18, 0.048],
              ] as const) {
                const dot = new THREE.Mesh(new THREE.SphereGeometry(rDot, 8, 8), dotMat);
                dot.position.set(dx, dy, dz);
                mush.add(dot);
              }
              pathPivot.add(mush);
            }
          } else {
            const dirs = getCritterlinkConnectors(tile.kind, 0);
            const armLen = tileUnit * 0.49;
            const bedMat = new THREE.MeshStandardMaterial({
              color: isBrook ? '#b58453' : biome.pathDry,
              roughness: 0.65,
            });
            pathMats.push(bedMat);

            const curbMat = new THREE.MeshStandardMaterial({
              color: isBrook ? '#6d4316' : '#7a6855',
              roughness: 0.8,
            });

            // Center hub stone / plank
            const hub = new THREE.Mesh(
              new THREE.CylinderGeometry(isBrook ? 0.21 : 0.22, isBrook ? 0.23 : 0.25, 0.08, 14),
              bedMat,
            );
            hub.position.y = 0.03;
            pathPivot.add(hub);

            flowerGroup = new THREE.Group();
            flowerGroup.visible = false;
            pathPivot.add(flowerGroup);

            for (const d of dirs) {
              const ang = ((d - 1) * Math.PI) / 2;
              const dx = Math.cos(ang);
              const dz = Math.sin(ang);

              // Base road/bridge bed
              const seg = new THREE.Mesh(
                makeRoundBoxGeo(armLen, isBrook ? 0.08 : 0.06, isBrook ? 0.42 : 0.4),
                bedMat,
              );
              seg.position.set(dx * armLen * 0.5, isBrook ? 0.035 : 0.025, dz * armLen * 0.5);
              seg.rotation.y = -ang;
              pathPivot.add(seg);

              if (isBrook) {
                // Raised wooden side rails for bridges
                const rail = new THREE.Mesh(
                  makeRoundBoxGeo(armLen, 0.07, 0.05),
                  curbMat,
                );
                const nx = -dz;
                const nz = dx;
                rail.position.set(dx * armLen * 0.5 + nx * 0.19, 0.085, dz * armLen * 0.5 + nz * 0.19);
                rail.rotation.y = -ang;
                pathPivot.add(rail);
              } else {
                // Raised 3D cobblestone pebbles
                for (const dist of [armLen * 0.45, armLen * 0.82]) {
                  const stone = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.125, 0.145, 0.06, 10),
                    bedMat,
                  );
                  stone.position.set(dx * dist, 0.05, dz * dist);
                  pathPivot.add(stone);
                }
                // Blooming pastel flower bud (visible when lit!)
                const nx = -dz;
                const nz = dx;
                const fl = new THREE.Mesh(
                  new THREE.SphereGeometry(0.055, 8, 8),
                  new THREE.MeshStandardMaterial({ color: '#ff9e64', emissive: '#ff9e64', emissiveIntensity: 0.2 }),
                );
                fl.position.set(dx * armLen * 0.6 + nx * 0.3, 0.08, dz * armLen * 0.6 + nz * 0.3);
                flowerGroup.add(fl);
              }
            }
          }

          // Optional 3D Waypoint marker
          const wp = z.waypoints.find((w) => w.r === r && w.c === c);
          let waypointGroup: THREE.Group | null = null;
          let waypointMat: THREE.MeshStandardMaterial | null = null;
          if (wp) {
            waypointGroup = new THREE.Group();
            waypointMat = new THREE.MeshStandardMaterial({
              color: wp.kind === 'chick' ? '#ffd166' : wp.kind === 'lantern' ? '#fff3a1' : '#ff5c77',
              emissive: wp.kind === 'lantern' ? '#f5a623' : '#000000',
              emissiveIntensity: 0.35,
              roughness: 0.4,
            });
            const orb = new THREE.Mesh(
              wp.kind === 'lantern'
                ? new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8)
                : new THREE.SphereGeometry(0.12, 12, 12),
              waypointMat,
            );
            orb.position.y = 0.36;
            waypointGroup.add(orb);
            tGroup.add(waypointGroup);
          }

          rowRefs.push({
            group: tGroup,
            hitMesh: topMesh,
            topMat,
            borderRing,
            borderMat,
            pathPivot,
            pathMats,
            flowerGroup,
            waterMesh: isBrook ? topMesh : null,
            waypointGroup,
            waypointMat,
            baseY: 0,
            isBrook,
          });
        }
        tileRefs.push(rowRefs);
      }

      // River Channel or Arched Timber Bridge connecting to the next zone (horizontal OR vertical!)
      let channelRoot: THREE.Group | null = null;
      let idleBoat: THREE.Group | null = null;
      let boatDepartPos: THREE.Vector3 | null = null;
      let boatArrivePos: THREE.Vector3 | null = null;
      const waterMeshes: THREE.Mesh[] = [];
      if (zi < stage.zones.length - 1 && (zl.channelAfterW > 0 || zl.channelAfterH > 0)) {
        const kind = z.transitionToNext?.kind ?? 'ferry';
        channelRoot = new THREE.Group();
        zRoot.add(channelRoot);

        if (zl.axis === 'vertical' && zl.channelAfterH > 0) {
          const chH = zl.channelAfterH * WORLD_SCALE;
          const chX = originX + zoneW * 0.5;
          const chZ = originZ - chH * 0.5;
          const riverDepth = kind === 'ferry' ? chH * 0.84 : chH * 0.54;
          const riverMesh = new THREE.Mesh(
            new THREE.BoxGeometry(zoneW + 0.8, 0.18, riverDepth),
            waterTopMat,
          );
          riverMesh.position.set(chX, -0.14, chZ);
          channelRoot.add(riverMesh);
          waterMeshes.push(riverMesh);

          const nextZ = stage.zones[zi + 1]!;
          const exitPierX = originX + z.exit.c * step + tileUnit * 0.5;
          const entryPierX = originX + nextZ.entry.c * step + tileUnit * 0.5;

          if (kind === 'bridge') {
            const bridgeDeck = new THREE.Mesh(
              new THREE.BoxGeometry(0.56, 0.12, chH + 0.18),
              dockMat,
            );
            bridgeDeck.position.set((exitPierX + entryPierX) * 0.5, 0.02, chZ);
            channelRoot.add(bridgeDeck);
          } else {
            const southPier = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.48), dockMat);
            southPier.position.set(exitPierX, -0.02, originZ - 0.18);
            channelRoot.add(southPier);
            const northPier = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.56), dockMat);
            northPier.position.set(entryPierX, -0.02, originZ - chH + 0.24);
            channelRoot.add(northPier);

            boatDepartPos = new THREE.Vector3(exitPierX, -0.06, originZ - 0.68);
            boatArrivePos = new THREE.Vector3(entryPierX, -0.06, originZ - chH + 0.68);
            idleBoat = this.buildBoatMesh();
            idleBoat.position.copy(boatDepartPos);
            channelRoot.add(idleBoat);
          }
        } else {
          const chW = zl.channelAfterW * WORLD_SCALE;
          const chX = originX + zoneW + chW * 0.5;
          const chZ = originZ + zoneW * 0.5;

          const riverW = kind === 'ferry' ? chW * 0.84 : chW * 0.52;
          const riverMesh = new THREE.Mesh(
            new THREE.BoxGeometry(riverW, 0.18, zoneW + 0.8),
            waterTopMat,
          );
          riverMesh.position.set(chX, -0.14, chZ);
          channelRoot.add(riverMesh);
          waterMeshes.push(riverMesh);

          if (kind === 'bridge') {
            const bridgeDeck = new THREE.Mesh(
              new THREE.BoxGeometry(chW + 0.18, 0.12, 0.54),
              dockMat,
            );
            bridgeDeck.position.set(chX, 0.02, chZ);
            channelRoot.add(bridgeDeck);
          } else {
            // Departure & generous Arrival wooden ferry piers aligned cleanly with exit/entry rows!
            const nextZ = stage.zones[zi + 1]!;
            const exitPierZ = originZ + z.exit.r * step + tileUnit * 0.5;
            const entryPierZ = originZ + nextZ.entry.r * step + tileUnit * 0.5;
            const leftPier = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.58), dockMat);
            leftPier.position.set(originX + zoneW + 0.18, -0.02, exitPierZ);
            channelRoot.add(leftPier);
            const rightPier = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.64), dockMat);
            rightPier.position.set(originX + zoneW + chW - 0.24, -0.02, entryPierZ);
            channelRoot.add(rightPier);

            boatDepartPos = new THREE.Vector3(originX + zoneW + 0.72, -0.06, exitPierZ);
            boatArrivePos = new THREE.Vector3(originX + zoneW + chW - 0.72, -0.06, entryPierZ);
            idleBoat = this.buildBoatMesh();
            idleBoat.position.copy(boatDepartPos);
            channelRoot.add(idleBoat);
          }
        }
      }

      this.zoneRefs.push({
        root: zRoot,
        tiles: tileRefs,
        channelRoot,
        idleBoat,
        boatDepartPos,
        boatArrivePos,
        waterMeshes,
      });
    }
  }

  private addDock(
    parent: THREE.Group,
    originX: number,
    originZ: number,
    step: number,
    tileUnit: number,
    port: { r: number; c: number; dir: CritterlinkDir },
    mat: THREE.Material,
    sideMat: THREE.Material,
    isExit: boolean,
  ): void {
    const cx = originX + port.c * step + tileUnit * 0.5;
    const cz = originZ + port.r * step + tileUnit * 0.5;
    const off = tileUnit * 0.5 + 0.2;
    const g = new THREE.Group();
    const dx = port.dir === 1 ? 1 : port.dir === 3 ? -1 : 0;
    const dz = port.dir === 2 ? 1 : port.dir === 0 ? -1 : 0;
    g.position.set(cx + dx * off, -0.04, cz + dz * off);
    if (port.dir === 0 || port.dir === 2) g.rotation.y = Math.PI / 2;

    const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.44), isExit ? new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.6 }) : mat);
    top.position.y = 0.02;
    const under = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.44), sideMat);
    under.position.y = -0.08;
    g.add(top, under);
    parent.add(g);
  }

  private getOrCreateFrameTexture(key: string, frameCanvas: HTMLCanvasElement | null): THREE.CanvasTexture | null {
    if (!frameCanvas) return null;
    const existing = this.texCache.get(key);
    if (existing) return existing;
    const tex = new THREE.CanvasTexture(frameCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.texCache.set(key, tex);
    return tex;
  }

  render(
    frame: RenderFrame3D,
    biome: CritterlinkWorldBiome,
    traveler: CritterProfile,
    travelerFrame: HTMLCanvasElement | null,
    dest: CritterProfile,
    destFrame: HTMLCanvasElement | null,
    layouts: ZoneLayout3D[],
  ): void {
    if (this.disposed) return;

    // 1. Aspect-aware 3/4 Miniature Diorama Camera (fits active zone OR full map overview cleanly!)
    const tx = frame.camX * WORLD_SCALE;
    const tz = frame.camY * WORLD_SCALE;
    const activeZl = layouts[frame.activeZoneIdx] ?? layouts[0];
    const isVert = frame.journeyAxis === 'vertical';
    const pitch = 0.84; // ~48 deg miniature diorama look-down angle
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const tanH = tanV * Math.max(0.36, this.camera.aspect);

    let dist: number;
    if (frame.mapPeek) {
      const wb = frame.worldBounds;
      const wSpan = (Math.max(300, wb.maxX - wb.minX) + (isVert ? 120 : 180)) * WORLD_SCALE;
      const hSpan = (Math.max(300, wb.maxY - wb.minY) + (isVert ? 240 : 140)) * WORLD_SCALE;
      dist = Math.max(6.8, (wSpan * 0.56) / tanH, (hSpan * 0.56 * Math.sin(pitch)) / tanV);
    } else {
      const spanW = ((activeZl?.sizePx ?? 360) + (isVert ? 180 : 255)) * WORLD_SCALE;
      const spanH = ((activeZl?.sizePx ?? 360) + (isVert ? 330 : 190)) * WORLD_SCALE;
      const reqDistW = (spanW * 0.54) / tanH;
      const reqDistH = (spanH * 0.54 * Math.sin(pitch)) / tanV;
      const fitDist = Math.max(6.4, reqDistW, reqDistH);
      const relZoom = Math.max(0.28, frame.camZoom / Math.max(0.22, frame.baseZoneZoom));
      dist = Math.max(4.6, Math.min(58, fitDist / relZoom));
    }
    const swayX = Math.sin(frame.time * 0.45) * (frame.phase === 'playing' ? 0.08 : 0.02);

    this.camera.position.set(
      tx + swayX,
      Math.sin(pitch) * dist,
      tz + Math.cos(pitch) * dist,
    );
    this.camera.lookAt(tx, 0.05, tz);

    // 2. Update tiles & cull far zones for silky 60fps even on 12-zone stages
    let foundHintPos: THREE.Vector3 | null = null;
    for (let zi = 0; zi < this.zoneRefs.length; zi++) {
      const zRef = this.zoneRefs[zi]!;
      const visible = frame.mapPeek || Math.abs(zi - frame.activeZoneIdx) <= 2;
      zRef.root.visible = visible;
      if (!visible) continue;

      if (zRef.idleBoat) {
        const sailingHere = frame.phase === 'sailing_ferry' && frame.activeZoneIdx === zi;
        zRef.idleBoat.visible = !sailingHere;
        if (!sailingHere) {
          const anchor =
            zi < frame.activeZoneIdx && zRef.boatArrivePos ? zRef.boatArrivePos : zRef.boatDepartPos;
          if (anchor) {
            zRef.idleBoat.position.set(
              anchor.x,
              anchor.y + Math.sin(frame.time * 2.5 + zi) * 0.04,
              anchor.z,
            );
          }
        }
      }

      const cellRows = frame.cells[zi];
      if (!cellRows) continue;
      for (let r = 0; r < zRef.tiles.length; r++) {
        for (let c = 0; c < zRef.tiles[r]!.length; c++) {
          const tRef = zRef.tiles[r]![c]!;
          const cState = cellRows[r]?.[c];
          if (!cState) continue;

          tRef.group.position.y = tRef.baseY + cState.elev * 0.14;
          tRef.pathPivot.rotation.y = -cState.visAngle;

          if (!tRef.isBrook) {
            tRef.topMat.color.set(cState.lit ? biome.islandConnectedTop : biome.islandTop);
          }
          for (const pMat of tRef.pathMats) {
            pMat.color.set(cState.lit ? biome.pathLit : tRef.isBrook ? '#b58453' : biome.pathDry);
            pMat.emissive.set(cState.lit ? biome.pathLit : '#000000');
            pMat.emissiveIntensity = cState.lit ? 0.28 : 0;
          }
          if (tRef.flowerGroup) tRef.flowerGroup.visible = cState.lit;
          if (tRef.waypointGroup) {
            tRef.waypointGroup.position.y = Math.sin(frame.time * 4.2 + c) * 0.06;
            if (tRef.waypointMat) {
              tRef.waypointMat.emissiveIntensity = cState.lit ? 0.95 : 0.2;
            }
          }

          if (cState.isHint) {
            tRef.borderMat.color.set('#ffd166');
            tRef.borderMat.opacity = 0.95;
            foundHintPos = new THREE.Vector3(tRef.group.position.x, tRef.group.position.y + 0.05, tRef.group.position.z);
          } else if (cState.isHover) {
            tRef.borderMat.color.set('#ff9e64');
            tRef.borderMat.opacity = 0.85;
          } else if (cState.lit) {
            tRef.borderMat.color.set('#ffe58a');
            tRef.borderMat.opacity = 0.65;
          } else {
            tRef.borderMat.color.set('#ffffff');
            tRef.borderMat.opacity = 0.0;
          }
        }
      }
    }

    if (foundHintPos) {
      this.hintRingMesh.visible = true;
      this.hintRingMesh.position.copy(foundHintPos);
      const pScale = 1 + Math.sin(frame.time * 7) * 0.08;
      this.hintRingMesh.scale.set(pScale, pScale, 1);
    } else {
      this.hintRingMesh.visible = false;
    }

    // 3. Update Traveler & Destination upright billboard sprites (supports walk-cycle frames!)
    const tKey = frame.travelerFrameKey ?? `${traveler.id}:${frame.travelerMood}`;
    if (travelerFrame && tKey !== this.lastTravelerKey) {
      const tex = this.getOrCreateFrameTexture(tKey, travelerFrame);
      if (tex) {
        this.travelerSprite.material.map = tex;
        this.travelerSprite.material.needsUpdate = true;
        this.lastTravelerKey = tKey;
      }
    }
    const dKey = `${dest.id}:${frame.destMood}`;
    if (destFrame && dKey !== this.lastDestKey) {
      const tex = this.getOrCreateFrameTexture(dKey, destFrame);
      if (tex) {
        this.destSprite.material.map = tex;
        this.destSprite.material.needsUpdate = true;
        this.lastDestKey = dKey;
      }
    }

    const txPos = frame.travelerPos.x * WORLD_SCALE;
    const tzPos = frame.travelerPos.y * WORLD_SCALE;
    const hopY = frame.travelerHopY * WORLD_SCALE * 1.4;
    const sailingBoat = frame.phase === 'sailing_ferry' && frame.sailKind === 'ferry';
    const baseSize = sailingBoat ? 0.96 : 1.24;
    const scaleX = baseSize * (1 / Math.sqrt(Math.max(0.6, frame.travelerSquash))) * frame.travelerFlipX;
    const scaleY = baseSize * frame.travelerSquash;

    this.activeBoatGroup.visible = sailingBoat;
    if (sailingBoat) {
      const bob = Math.sin(frame.time * 6) * 0.05;
      this.activeBoatGroup.position.set(txPos, -0.02 + bob, tzPos);
      this.travelerSprite.position.set(txPos, 0.08 + bob, tzPos + 0.04);
      this.travelerSprite.renderOrder = 5;
      this.travelerShadow.visible = false;
    } else {
      this.travelerSprite.position.set(txPos, 0.06 + hopY, tzPos);
      this.travelerSprite.renderOrder = 4;
      this.travelerShadow.visible = true;
      this.travelerShadow.position.set(txPos, 0.035, tzPos);
      const sFade = Math.max(0.5, 1 - hopY * 0.45);
      this.travelerShadow.scale.set(sFade, sFade, 1);
    }
    this.travelerSprite.scale.set(scaleX, scaleY, 1);
    this.travelerSprite.material.rotation = frame.travelerTilt;

    const dxPos = frame.destPos.x * WORLD_SCALE;
    const dzPos = frame.destPos.y * WORLD_SCALE;
    const destBounce =
      frame.destMood === 'celebrating'
        ? Math.abs(Math.sin(frame.time * 9)) * 0.22
        : frame.destMood === 'excited'
          ? Math.abs(Math.sin(frame.time * 6)) * 0.1
          : 0;
    this.destSprite.position.set(dxPos, 0.06 + destBounce, dzPos);
    this.destSprite.renderOrder = 4;
    this.destSprite.scale.set(1.28, 1.28, 1);
    this.destShadow.position.set(dxPos, 0.035, dzPos);

    this.renderer.render(this.scene, this.camera);
  }

  hitTest(clientX: number, clientY: number): { zoneIdx: number; r: number; c: number } | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return null;
    const ud = hits[0]!.object.userData as { zoneIdx?: number; r?: number; c?: number };
    if (typeof ud.zoneIdx === 'number' && typeof ud.r === 'number' && typeof ud.c === 'number') {
      return { zoneIdx: ud.zoneIdx, r: ud.r, c: ud.c };
    }
    return null;
  }

  projectToScreen(wx: number, wy: number, liftY = 0): { sx: number; sy: number } {
    const v = new THREE.Vector3(wx * WORLD_SCALE, liftY * WORLD_SCALE, wy * WORLD_SCALE);
    v.project(this.camera);
    return {
      sx: (v.x * 0.5 + 0.5) * this.cssW,
      sy: (-v.y * 0.5 + 0.5) * this.cssH,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearWorld();
    for (const tex of this.texCache.values()) tex.dispose();
    this.texCache.clear();
    if (this.boatTexture) this.boatTexture.dispose();
    this.renderer.dispose();
    this.domElement.remove();
  }
}
