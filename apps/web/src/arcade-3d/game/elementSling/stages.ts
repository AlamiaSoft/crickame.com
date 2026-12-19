import {
  BlockBlueprint,
  BlockMaterial,
  ElementSaveProfile,
  ElementStageSpec,
  GROUND_Y,
} from './types';

const PROFILE_KEY = 'gamepad_element_sling_profile_v1';
export const BEST_SCORE_KEY = 'gamepad_element_sling_best';

/** Helper to place a block with its bottom edge sitting cleanly at `bottomY` */
function blk(
  cx: number,
  bottomY: number,
  w: number,
  h: number,
  material: BlockMaterial
): BlockBlueprint {
  return {
    x: cx,
    y: bottomY - h / 2,
    w,
    h,
    material,
  };
}

/** Builds a clean frame bay: two pillars + lintel beam on top, returns new top Y */
function addBay(
  out: BlockBlueprint[],
  cx: number,
  baseY: number,
  span: number,
  pillarH: number,
  pillarW: number,
  pillarMat: BlockMaterial,
  beamMat: BlockMaterial,
  beamH = 22
): number {
  const half = span / 2 - pillarW / 2;
  out.push(blk(cx - half, baseY, pillarW, pillarH, pillarMat));
  out.push(blk(cx + half, baseY, pillarW, pillarH, pillarMat));
  const beamBottom = baseY - pillarH;
  out.push(blk(cx, beamBottom, span + 12, beamH, beamMat));
  return beamBottom - beamH;
}

function makeStage1(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 860;
  // Wooden base bay with TNT tucked inside + golden core
  const y1 = addBay(b, cx, GROUND_Y, 170, 92, 24, 'wood', 'wood', 22);
  b.push(blk(cx - 28, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx + 30, GROUND_Y, 40, 40, 'target'));
  // Second tier stone weight waiting to fall on the wood/TNT below
  const y2 = addBay(b, cx, y1, 146, 78, 22, 'wood', 'stone', 28);
  b.push(blk(cx, y1, 44, 44, 'target'));
  b.push(blk(cx - 38, y2, 46, 34, 'stone'));
  b.push(blk(cx + 38, y2, 46, 34, 'stone'));
  return {
    id: 'es-01',
    index: 0,
    name: 'Timber & TNT',
    subtitle: 'Fireball Ignition Chain',
    hint: 'Fireball ignites wooden legs → triggers TNT → drops heavy stone roof for instant 3-step Fever!',
    recommendedOrder: ['fire', 'fire', 'ice'],
    ammo: 4,
    starThresholds: [1800, 3200, 4800],
    blocks: b,
  };
}

function makeStage2(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 875;
  // Brittle glass conservatory supporting heavy stone & TNT
  const y1 = addBay(b, cx, GROUND_Y, 190, 96, 22, 'glass', 'stone', 26);
  b.push(blk(cx, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx - 50, GROUND_Y, 38, 38, 'target'));
  b.push(blk(cx + 50, GROUND_Y, 38, 38, 'target'));

  const y2 = addBay(b, cx, y1, 150, 84, 22, 'glass', 'ice', 22);
  b.push(blk(cx, y1, 46, 38, 'stone'));
  b.push(blk(cx, y2, 40, 40, 'target'));
  b.push(blk(cx - 46, y2, 36, 36, 'ice'));
  b.push(blk(cx + 46, y2, 36, 36, 'ice'));

  return {
    id: 'es-02',
    index: 1,
    name: 'Frost Pavilion',
    subtitle: 'Cryo Shatter Cascade',
    hint: 'Select Ice (2) to freeze & shatter the glass pillars—bringing the stone deck crashing onto the TNT!',
    recommendedOrder: ['ice', 'fire', 'ice'],
    ammo: 4,
    starThresholds: [2200, 3900, 5600],
    blocks: b,
  };
}

function makeStage3(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 885;
  // Tall metal girder frame surrounding a TNT & core atrium
  const y1 = addBay(b, cx, GROUND_Y, 200, 108, 22, 'metal', 'metal', 22);
  b.push(blk(cx, GROUND_Y, 46, 46, 'tnt'));
  b.push(blk(cx - 56, GROUND_Y, 38, 38, 'target'));
  b.push(blk(cx + 56, GROUND_Y, 38, 38, 'target'));

  const y2 = addBay(b, cx, y1, 166, 94, 22, 'metal', 'stone', 28);
  b.push(blk(cx, y1, 44, 44, 'tnt'));
  b.push(blk(cx, y2, 40, 40, 'target'));
  b.push(blk(cx - 48, y2, 40, 34, 'stone'));
  b.push(blk(cx + 48, y2, 40, 34, 'stone'));

  return {
    id: 'es-03',
    index: 2,
    name: 'Iron Implosion',
    subtitle: 'Magnetic Singularity',
    hint: 'Select Magnet (3) and fire into the center—steel girders rip inward to implode the tower and crush the TNT!',
    recommendedOrder: ['magnet', 'fire', 'magnet'],
    ammo: 4,
    starThresholds: [2400, 4300, 6200],
    blocks: b,
  };
}

function makeStage4(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  // Left wood tower
  const lx = 740;
  const ly1 = addBay(b, lx, GROUND_Y, 138, 92, 22, 'wood', 'wood', 20);
  b.push(blk(lx, GROUND_Y, 44, 44, 'tnt'));
  const ly2 = addBay(b, lx, ly1, 114, 74, 20, 'wood', 'stone', 24);
  b.push(blk(lx, ly1, 38, 38, 'target'));
  b.push(blk(lx, ly2, 48, 32, 'stone'));

  // Right glass tower
  const rx = 995;
  const ry1 = addBay(b, rx, GROUND_Y, 138, 92, 22, 'glass', 'ice', 20);
  b.push(blk(rx, GROUND_Y, 44, 44, 'tnt'));
  const ry2 = addBay(b, rx, ry1, 114, 74, 20, 'glass', 'stone', 24);
  b.push(blk(rx, ry1, 38, 38, 'target'));
  b.push(blk(rx, ry2, 48, 32, 'stone'));

  // Bridge linking both with a central target
  b.push(blk(868, ly1, 128, 18, 'wood'));
  b.push(blk(868, ly1 - 18, 38, 38, 'target'));

  return {
    id: 'es-04',
    index: 3,
    name: 'Glass & Ember',
    subtitle: 'Twin Elemental Wings',
    hint: 'Burn the wooden left wing, then shatter the glass right wing—or trigger Fever on one side and blitz both!',
    recommendedOrder: ['fire', 'ice', 'fire'],
    ammo: 5,
    starThresholds: [2800, 4800, 6800],
    blocks: b,
  };
}

function makeStage5(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 885;
  // Wide twin-vault foundry with steel crane pillars
  const y1L = addBay(b, cx - 108, GROUND_Y, 132, 98, 22, 'metal', 'metal', 20);
  const y1R = addBay(b, cx + 108, GROUND_Y, 132, 98, 22, 'metal', 'metal', 20);
  b.push(blk(cx - 108, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx + 108, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx, GROUND_Y, 42, 42, 'target'));

  // Glass & stone gantry spanning across the top
  b.push(blk(cx, y1L, 260, 22, 'wood'));
  const deckY = y1L - 22;
  const y2 = addBay(b, cx, deckY, 174, 82, 20, 'glass', 'stone', 28);
  b.push(blk(cx - 42, deckY, 38, 38, 'target'));
  b.push(blk(cx + 42, deckY, 38, 38, 'target'));
  b.push(blk(cx, y2, 44, 44, 'tnt'));
  b.push(blk(cx - 56, y2, 42, 30, 'stone'));
  b.push(blk(cx + 56, y2, 42, 30, 'stone'));
  void y1R;

  return {
    id: 'es-05',
    index: 4,
    name: 'Magnetic Foundry',
    subtitle: 'Steel Gantry Implosion',
    hint: 'Implode the twin steel bases with Magnet (3) to yank both vaults inward and crash the upper deck!',
    recommendedOrder: ['magnet', 'ice', 'fire'],
    ammo: 5,
    starThresholds: [3200, 5600, 8000],
    blocks: b,
  };
}

function makeStage6(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 900;
  // Tall 3-story cryo spire
  const y1 = addBay(b, cx, GROUND_Y, 200, 88, 22, 'glass', 'stone', 24);
  b.push(blk(cx - 48, GROUND_Y, 42, 42, 'tnt'));
  b.push(blk(cx + 48, GROUND_Y, 40, 40, 'target'));

  const y2 = addBay(b, cx, y1, 166, 84, 22, 'ice', 'wood', 22);
  b.push(blk(cx, y1, 40, 40, 'target'));
  b.push(blk(cx - 46, y1, 34, 34, 'glass'));
  b.push(blk(cx + 46, y1, 34, 34, 'glass'));

  const y3 = addBay(b, cx, y2, 130, 76, 20, 'glass', 'stone', 26);
  b.push(blk(cx, y2, 44, 44, 'tnt'));
  b.push(blk(cx, y3, 40, 40, 'target'));

  return {
    id: 'es-06',
    index: 5,
    name: 'Cryo Spire',
    subtitle: 'Three-Tier Glass Tower',
    hint: 'Shatter the lower glass story with Ice (2) so the upper TNT & stone floors telescope straight down.',
    recommendedOrder: ['ice', 'fire', 'ice'],
    ammo: 4,
    starThresholds: [3200, 5500, 7800],
    blocks: b,
  };
}

function makeStage7(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const xs = [690, 875, 1060];
  xs.forEach((cx, idx) => {
    const pMat: BlockMaterial = idx === 0 ? 'wood' : idx === 1 ? 'glass' : 'metal';
    const y1 = addBay(b, cx, GROUND_Y, 126, 94, 20, pMat, 'wood', 20);
    b.push(blk(cx, GROUND_Y, 42, 42, 'tnt'));
    const y2 = addBay(b, cx, y1, 102, 74, 18, pMat, 'stone', 24);
    b.push(blk(cx, y1, 38, 38, 'target'));
    b.push(blk(cx, y2, 46, 30, 'stone'));
  });
  // Connecting wooden fire fuses between towers
  b.push(blk(782, GROUND_Y - 94, 72, 16, 'wood'));
  b.push(blk(968, GROUND_Y - 94, 72, 16, 'wood'));

  return {
    id: 'es-07',
    index: 6,
    name: 'Domino Bastion',
    subtitle: 'Tri-Material Relay',
    hint: 'Three towers — Wood, Glass, and Steel — bridged by timber fuses. Chain the left fire into Fever rapid-fire!',
    recommendedOrder: ['fire', 'ice', 'magnet'],
    ammo: 5,
    starThresholds: [3800, 6500, 9200],
    blocks: b,
  };
}

function makeStage8(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 890;
  // Glass basement holding TNT + cores under a heavy metal cage
  const y1 = addBay(b, cx, GROUND_Y, 224, 92, 22, 'glass', 'metal', 24);
  b.push(blk(cx - 58, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx + 58, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx, GROUND_Y, 40, 40, 'target'));

  const y2 = addBay(b, cx, y1, 184, 94, 22, 'metal', 'metal', 22);
  b.push(blk(cx - 44, y1, 38, 38, 'target'));
  b.push(blk(cx + 44, y1, 38, 38, 'target'));
  b.push(blk(cx, y1, 42, 42, 'ice'));

  const y3 = addBay(b, cx, y2, 140, 72, 20, 'wood', 'stone', 26);
  b.push(blk(cx, y2, 44, 44, 'tnt'));
  b.push(blk(cx, y3, 46, 32, 'stone'));

  return {
    id: 'es-08',
    index: 7,
    name: 'Pendulum Vault',
    subtitle: 'Steel Cage Over Glass',
    hint: 'Either implode the mid-tier steel cage with Magnet (3) or shatter the glass foundation with Ice (2)!',
    recommendedOrder: ['magnet', 'ice', 'fire'],
    ammo: 5,
    starThresholds: [3800, 6400, 9200],
    blocks: b,
  };
}

function makeStage9(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 880;
  // Protective front stone shield forcing arc shots or fire spread
  b.push(blk(650, GROUND_Y, 34, 148, 'stone'));
  b.push(blk(650, GROUND_Y - 148, 34, 62, 'glass'));

  // Layered wood scaffolding inside
  const y1L = addBay(b, cx - 76, GROUND_Y, 128, 86, 20, 'wood', 'wood', 20);
  const y1R = addBay(b, cx + 76, GROUND_Y, 128, 86, 20, 'wood', 'wood', 20);
  b.push(blk(cx - 76, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx + 76, GROUND_Y, 40, 40, 'target'));

  const y2 = addBay(b, cx, y1L, 198, 84, 22, 'wood', 'stone', 26);
  b.push(blk(cx - 48, y1L, 40, 40, 'target'));
  b.push(blk(cx + 48, y1R, 44, 44, 'tnt'));

  const y3 = addBay(b, cx, y2, 134, 72, 20, 'wood', 'stone', 24);
  b.push(blk(cx, y2, 40, 40, 'target'));
  b.push(blk(cx, y3, 46, 30, 'stone'));

  return {
    id: 'es-09',
    index: 8,
    name: 'Pyro Citadel',
    subtitle: 'Arc Over Stone Bulwark',
    hint: 'Lob a high Fireball over the front stone shield—or shatter its top glass cap with Ice first.',
    recommendedOrder: ['fire', 'ice', 'fire'],
    ammo: 5,
    starThresholds: [4000, 6800, 9600],
    blocks: b,
  };
}

function makeStage10(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 890;
  // Wide glass lattice conservatory with 4 cores
  const y1L = addBay(b, cx - 102, GROUND_Y, 130, 86, 20, 'glass', 'glass', 18);
  const y1R = addBay(b, cx + 102, GROUND_Y, 130, 86, 20, 'glass', 'glass', 18);
  b.push(blk(cx - 102, GROUND_Y, 40, 40, 'target'));
  b.push(blk(cx + 102, GROUND_Y, 40, 40, 'target'));
  b.push(blk(cx, GROUND_Y, 44, 44, 'tnt'));

  const y2 = addBay(b, cx, y1L, 210, 88, 22, 'glass', 'stone', 26);
  b.push(blk(cx - 56, y1L, 44, 44, 'tnt'));
  b.push(blk(cx + 56, y1R, 44, 44, 'tnt'));
  b.push(blk(cx, y1L, 40, 40, 'target'));

  const y3 = addBay(b, cx, y2, 136, 74, 20, 'ice', 'stone', 24);
  b.push(blk(cx, y2, 40, 40, 'target'));
  b.push(blk(cx, y3, 48, 30, 'stone'));

  return {
    id: 'es-10',
    index: 9,
    name: 'Shatter Reactor',
    subtitle: 'Crystal Lattice Cascade',
    hint: 'One well-placed Cryo Orb in the heart of the glass lattice unleashes a shattering chain reaction!',
    recommendedOrder: ['ice', 'fire', 'ice'],
    ammo: 4,
    starThresholds: [4200, 7200, 10200],
    blocks: b,
  };
}

function makeStage11(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 895;
  // Twin steel truss towers flanking a TNT chimney
  const y1L = addBay(b, cx - 122, GROUND_Y, 118, 102, 22, 'metal', 'metal', 20);
  const y1R = addBay(b, cx + 122, GROUND_Y, 118, 102, 22, 'metal', 'metal', 20);
  b.push(blk(cx - 122, GROUND_Y, 38, 38, 'target'));
  b.push(blk(cx + 122, GROUND_Y, 38, 38, 'target'));

  // Center TNT chimney
  b.push(blk(cx, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx, GROUND_Y - 44, 44, 44, 'wood'));
  b.push(blk(cx, GROUND_Y - 88, 44, 44, 'tnt'));

  // Upper catwalk
  b.push(blk(cx, y1L, 286, 22, 'metal'));
  const deckY = y1L - 22;
  const y2L = addBay(b, cx - 78, deckY, 114, 78, 20, 'metal', 'stone', 24);
  const y2R = addBay(b, cx + 78, deckY, 114, 78, 20, 'metal', 'stone', 24);
  b.push(blk(cx - 78, deckY, 38, 38, 'target'));
  b.push(blk(cx + 78, deckY, 38, 38, 'target'));
  b.push(blk(cx, y2L, 48, 32, 'stone'));
  void y1R;
  void y2R;

  return {
    id: 'es-11',
    index: 10,
    name: 'Tesla Catwalk',
    subtitle: 'Double-Truss Implosion',
    hint: 'Fire Magnet (3) into the central chimney—both steel trusses slam inward onto the stacked TNT!',
    recommendedOrder: ['magnet', 'fire', 'magnet'],
    ammo: 5,
    starThresholds: [4500, 7600, 10800],
    blocks: b,
  };
}

function makeStage12(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 900;
  // Thick ice/glass outer shield around a wooden TNT core bunker
  b.push(blk(676, GROUND_Y, 28, 128, 'ice'));
  b.push(blk(676, GROUND_Y - 128, 28, 96, 'glass'));
  b.push(blk(712, GROUND_Y, 26, 128, 'glass'));

  const y1 = addBay(b, cx, GROUND_Y, 210, 96, 22, 'wood', 'stone', 26);
  b.push(blk(cx - 56, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx, GROUND_Y, 40, 40, 'target'));
  b.push(blk(cx + 56, GROUND_Y, 44, 44, 'tnt'));

  const y2 = addBay(b, cx, y1, 168, 86, 22, 'glass', 'metal', 22);
  b.push(blk(cx - 42, y1, 38, 38, 'target'));
  b.push(blk(cx + 42, y1, 38, 38, 'target'));

  const y3 = addBay(b, cx, y2, 128, 72, 20, 'metal', 'stone', 26);
  b.push(blk(cx, y2, 40, 40, 'target'));
  b.push(blk(cx, y3, 46, 30, 'stone'));

  return {
    id: 'es-12',
    index: 11,
    name: 'Glacier Bunker',
    subtitle: 'Breach & Detonate',
    hint: 'Breach the front cryo wall with Ice (2), then send Fire (1) or Magnet (3) straight into the vault!',
    recommendedOrder: ['ice', 'fire', 'magnet'],
    ammo: 5,
    starThresholds: [4600, 7800, 11200],
    blocks: b,
  };
}

function makeStage13(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  // Multi-span viaduct bridge with 3 piers (Wood, Metal, Glass)
  const pXs = [680, 860, 1040];
  const mats: BlockMaterial[] = ['wood', 'metal', 'glass'];
  const tops: number[] = [];
  pXs.forEach((px, i) => {
    const top = addBay(b, px, GROUND_Y, 124, 108, 22, mats[i], mats[i], 20);
    b.push(blk(px, GROUND_Y, 44, 44, 'tnt'));
    b.push(blk(px, GROUND_Y - 44, 38, 38, 'target'));
    tops.push(top);
  });
  const deckY = tops[0];
  // Span beams across viaduct
  b.push(blk(770, deckY, 170, 22, 'wood'));
  b.push(blk(950, deckY, 170, 22, 'metal'));
  const upperY = deckY - 22;
  b.push(blk(770, upperY, 44, 44, 'tnt'));
  b.push(blk(860, upperY, 40, 40, 'target'));
  b.push(blk(950, upperY, 40, 40, 'target'));
  b.push(blk(770, upperY - 44, 52, 30, 'stone'));
  b.push(blk(950, upperY - 40, 52, 30, 'stone'));

  return {
    id: 'es-13',
    index: 12,
    name: 'Crucible Viaduct',
    subtitle: 'Three-Span Demolition',
    hint: 'Take out the central metal pier with Magnet (3) or burn the wood span to collapse the whole bridge!',
    recommendedOrder: ['magnet', 'fire', 'ice'],
    ammo: 5,
    starThresholds: [5000, 8400, 12000],
    blocks: b,
  };
}

function makeStage14(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  const cx = 890;
  // 4-story Alchemist Keep combining all materials
  const y1L = addBay(b, cx - 108, GROUND_Y, 134, 88, 22, 'wood', 'stone', 22);
  const y1R = addBay(b, cx + 108, GROUND_Y, 134, 88, 22, 'glass', 'stone', 22);
  b.push(blk(cx - 108, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx + 108, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx, GROUND_Y, 40, 40, 'target'));

  const y2 = addBay(b, cx, y1L, 226, 86, 22, 'metal', 'metal', 22);
  b.push(blk(cx - 60, y1L, 38, 38, 'target'));
  b.push(blk(cx + 60, y1R, 38, 38, 'target'));
  b.push(blk(cx, y1L, 44, 44, 'tnt'));

  const y3 = addBay(b, cx, y2, 166, 78, 20, 'glass', 'wood', 20);
  b.push(blk(cx - 38, y2, 38, 38, 'target'));
  b.push(blk(cx + 38, y2, 38, 38, 'target'));

  const y4 = addBay(b, cx, y3, 118, 66, 18, 'wood', 'stone', 24);
  b.push(blk(cx, y3, 44, 44, 'tnt'));
  b.push(blk(cx, y4, 46, 30, 'stone'));

  return {
    id: 'es-14',
    index: 13,
    name: 'Alchemist Keep',
    subtitle: 'Four-Story Crucible',
    hint: 'Combine Magnet on the 2nd floor steel and Ice/Fire on the base to ignite an unstoppable 5-step Fever cascade!',
    recommendedOrder: ['magnet', 'ice', 'fire'],
    ammo: 5,
    starThresholds: [5600, 9400, 13500],
    blocks: b,
  };
}

function makeStage15(): ElementStageSpec {
  const b: BlockBlueprint[] = [];
  // Grand finale: outer glass/wood guard tower + monumental central citadel
  const gx = 685;
  const gy1 = addBay(b, gx, GROUND_Y, 120, 92, 20, 'glass', 'wood', 20);
  b.push(blk(gx, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(gx, gy1, 38, 38, 'target'));
  b.push(blk(gx, gy1 - 38, 44, 28, 'stone'));

  const cx = 965;
  const y1L = addBay(b, cx - 106, GROUND_Y, 132, 92, 22, 'wood', 'metal', 22);
  const y1R = addBay(b, cx + 106, GROUND_Y, 132, 92, 22, 'metal', 'metal', 22);
  b.push(blk(cx - 106, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx + 106, GROUND_Y, 44, 44, 'tnt'));
  b.push(blk(cx, GROUND_Y, 40, 40, 'target'));

  const y2 = addBay(b, cx, y1L, 224, 88, 22, 'metal', 'stone', 24);
  b.push(blk(cx - 58, y1L, 38, 38, 'target'));
  b.push(blk(cx + 58, y1R, 38, 38, 'target'));
  b.push(blk(cx, y1L, 44, 44, 'tnt'));

  const y3 = addBay(b, cx, y2, 174, 80, 20, 'glass', 'wood', 22);
  b.push(blk(cx - 42, y2, 38, 38, 'target'));
  b.push(blk(cx + 42, y2, 38, 38, 'target'));

  const y4 = addBay(b, cx, y3, 122, 68, 20, 'wood', 'stone', 26);
  b.push(blk(cx, y3, 44, 44, 'tnt'));
  b.push(blk(cx, y4, 40, 40, 'target'));

  return {
    id: 'es-15',
    index: 14,
    name: 'Grand Chain Citadel',
    subtitle: 'Master Demolition Finale',
    hint: 'Shatter the vanguard tower to spark Fever, then rain Fire, Ice, and Magnet orbs across the Citadel!',
    recommendedOrder: ['ice', 'magnet', 'fire'],
    ammo: 6,
    starThresholds: [6500, 11000, 15800],
    blocks: b,
  };
}

export const CAMPAIGN_STAGES: ElementStageSpec[] = [
  makeStage1(),
  makeStage2(),
  makeStage3(),
  makeStage4(),
  makeStage5(),
  makeStage6(),
  makeStage7(),
  makeStage8(),
  makeStage9(),
  makeStage10(),
  makeStage11(),
  makeStage12(),
  makeStage13(),
  makeStage14(),
  makeStage15(),
];

/** Seeded PRNG for Daily & Endless procedural towers */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function buildProceduralStage(
  seed: number,
  id: string,
  index: number,
  name: string,
  subtitle: string,
  difficulty: number
): ElementStageSpec {
  const rng = mulberry32(seed);
  const b: BlockBlueprint[] = [];
  const mats: BlockMaterial[] = ['wood', 'glass', 'metal', 'ice'];
  const pickMat = () => mats[Math.floor(rng() * mats.length)];

  const towerCount = difficulty >= 3 && rng() > 0.35 ? 2 : 1;
  const centers = towerCount === 2 ? [755, 1005] : [885];
  let coreCount = 0;

  centers.forEach((cx, tIdx) => {
    const stories = Math.min(4, 2 + Math.floor((difficulty + tIdx) / 2));
    let curY = GROUND_Y;
    let span = towerCount === 2 ? 154 : 210;

    for (let s = 0; s < stories; s++) {
      const pMat = pickMat();
      const bMat: BlockMaterial = s === stories - 1 ? 'stone' : pickMat();
      const pH = 82 + Math.floor(rng() * 14);
      const nextY = addBay(b, cx, curY, span, pH, 22, pMat, bMat, s === stories - 1 ? 26 : 20);

      if (s === 0 || rng() > 0.45) {
        b.push(blk(cx - span * 0.2, curY, 44, 44, 'tnt'));
      }
      if (coreCount < 5) {
        b.push(blk(cx + (s % 2 === 0 ? span * 0.2 : 0), curY, 38, 38, 'target'));
        coreCount++;
      }

      curY = nextY;
      span = Math.max(110, span - 30);
    }

    b.push(blk(cx, curY, 48, 30, 'stone'));
  });

  if (towerCount === 2) {
    b.push(blk(880, GROUND_Y - 90, 104, 18, 'wood'));
    b.push(blk(880, GROUND_Y - 108, 38, 38, 'target'));
    coreCount++;
  }

  const baseStar = 2400 + difficulty * 650;
  return {
    id,
    index,
    name,
    subtitle,
    hint: 'Chain Fire, Ice, and Magnet reactions across materials to trigger 3-step Fever rapid-fire!',
    recommendedOrder: ['fire', 'ice', 'magnet'],
    ammo: Math.min(6, 4 + Math.floor(difficulty / 2)),
    starThresholds: [baseStar, Math.round(baseStar * 1.65), Math.round(baseStar * 2.35)],
    blocks: b,
  };
}

export function generateDailyStage(): ElementStageSpec {
  const key = getTodayKey();
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return buildProceduralStage(
    hash,
    `daily-${key}`,
    0,
    `Daily Crucible · ${key}`,
    'Global Daily Seed',
    3
  );
}

export function generateEndlessStage(wave: number): ElementStageSpec {
  const seed = 918273 + wave * 7919;
  const names = [
    'Obsidian Rig',
    'Cryo Bastion',
    'Ember Scaffold',
    'Magnet Spire',
    'Volatile Foundry',
    'Crystal Keep',
  ];
  return buildProceduralStage(
    seed,
    `endless-${wave}`,
    wave - 1,
    `Wave ${wave} · ${names[(wave - 1) % names.length]}`,
    'Endless Escalation',
    Math.min(6, wave)
  );
}

const DEFAULT_PROFILE: ElementSaveProfile = {
  unlockedStage: 0,
  starsByStage: {},
  bestScoreByStage: {},
  bestOverallScore: 0,
  bestEndlessWave: 1,
  maxChainEver: 0,
  dailyCompletedDate: '',
  dailyBestScore: 0,
};

export function loadElementProfile(): ElementSaveProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<ElementSaveProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      starsByStage: parsed.starsByStage ?? {},
      bestScoreByStage: parsed.bestScoreByStage ?? {},
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveElementProfile(profile: ElementSaveProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    const prevBest = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
    if (profile.bestOverallScore > prevBest) {
      localStorage.setItem(BEST_SCORE_KEY, String(profile.bestOverallScore));
    }
  } catch {
    // ignore storage errors
  }
}
