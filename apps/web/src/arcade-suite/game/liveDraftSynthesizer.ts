/**
 * Pure <16ms Deterministic Draft Synthesizer for the Split-Pane Game Director Studio.
 *
 * Converts staged left-pane wizard/studio selections into a fully playability-verified
 * GameSpecV1 locally with ZERO LLM API calls—gated behind the user's explicit
 * "Apply & Preview" action.
 *
 * Resolves Hero, Enemy, and Goal visuals strictly in isolation so every Cast option
 * produces a distinct, recognizable sprite or animated Vector Rig on stage.
 */
import {
  buildTemplateGameSpecFromPrompt,
  type GameSpecAudioProfile,
  type GameSpecBiomeAtmosphere,
  type GameSpecEnemyBehavior,
  type GameSpecEnvironment,
  type GameSpecHazardSprite,
  type GameSpecMechanic,
  type GameSpecPlayerSprite,
  type GameSpecPowerUpKind,
  type GameSpecRule,
  type GameSpecSecondaryEnemyConfig,
  type GameSpecSfxIntensity,
  type GameSpecSynthWave,
  type GameSpecTargetSprite,
  type GameSpecV1,
  MECHANIC_META,
  type SpriteSheetConfig,
  validateAndNormalizeGameSpec,
  type VectorRigPart,
} from './gameSpec';
import { verifyAndRepairGameSpec } from './gameSpecVerifier';
import { WIZARD_WORLD_PRESETS } from './wizardOntology';

export interface StudioDraftState {
  title: string;
  titleEdited?: boolean;
  worldId: GameSpecEnvironment | 'custom';
  customWorld: string;
  mechanic: GameSpecMechanic;
  hero: string;
  enemies: string;
  goal: string;
  twist: string;
  pacing: 'chill' | 'arcade' | 'turbo';
  lives: number;
  mazeSize: number;
  raceDistance: number;
  mazeKeys: boolean;
  patrolEnemies: boolean;
  nitroBoost: boolean;
  doubleJump: boolean;
  musicProfile: GameSpecAudioProfile;
  sfxIntensity: GameSpecSfxIntensity;
  customBgTop?: string;
  customBgBottom?: string;
  customAccent?: string;
  customPlayerColor?: string;
  customHazardColor?: string;
  customGridOpacity?: number;
  customBiomeAtmosphere?: GameSpecBiomeAtmosphere;
  customPlayerRig?: VectorRigPart[];
  customHazardRig?: VectorRigPart[];
  customPlayerSpriteSheet?: SpriteSheetConfig;
  customHazardSpriteSheet?: SpriteSheetConfig;
  customSynthWave?: GameSpecSynthWave;
  customTempoScale?: number;
  customReverbMix?: number;
  rules: GameSpecRule[];
  powerupsEnabled: boolean;
  powerupTypes: GameSpecPowerUpKind[];
  secondaryEnemyEnabled: boolean;
  secondaryEnemyName: string;
  secondaryEnemyBehavior: GameSpecEnemyBehavior;
}

interface ResolvedHeroVisual {
  playerSprite: GameSpecPlayerSprite;
  playerColor: string;
  playerSecondaryColor: string;
  playerRig?: VectorRigPart[];
}

interface ResolvedHazardVisual {
  hazardSprite: GameSpecHazardSprite;
  hazardColor: string;
  hazardSecondaryColor: string;
  hazardRig?: VectorRigPart[];
}

function buildSubmarineRig(primary: string): VectorRigPart[] {
  return [
    // Tail propeller
    { type: 'rect', x: -0.95, y: 0.05, w: 0.22, h: 0.65, color: '#F97316', anim: 'spin' },
    // Periscope stem + lens
    { type: 'rect', x: 0.05, y: -0.78, w: 0.16, h: 0.48, color: '#F59E0B' },
    { type: 'rect', x: 0.2, y: -0.96, w: 0.34, h: 0.16, color: '#38BDF8' },
    // Conning tower
    { type: 'rect', x: -0.05, y: -0.45, w: 0.52, h: 0.42, color: primary },
    // Main submarine hull
    { type: 'ellipse', x: 0, y: 0.08, w: 1.75, h: 0.96, color: primary },
    // Glass portholes
    { type: 'circle', x: 0.38, y: 0.05, w: 0.42, h: 0.42, color: '#7DD3FC', anim: 'pulse' },
    { type: 'circle', x: -0.22, y: 0.05, w: 0.32, h: 0.32, color: '#BAE6FD' },
  ];
}

function buildSeaTurtleRig(primary: string): VectorRigPart[] {
  return [
    // Front & back flapping flippers
    { type: 'ellipse', x: 0.28, y: -0.62, w: 0.44, h: 0.85, rot: 0.45, color: '#4ADE80', anim: 'flap' },
    { type: 'ellipse', x: 0.28, y: 0.62, w: 0.44, h: 0.85, rot: -0.45, color: '#4ADE80', anim: 'flap' },
    { type: 'ellipse', x: -0.68, y: -0.42, w: 0.34, h: 0.5, rot: -0.4, color: '#22C55E', anim: 'wag' },
    { type: 'ellipse', x: -0.68, y: 0.42, w: 0.34, h: 0.5, rot: 0.4, color: '#22C55E', anim: 'wag' },
    // Head + eye
    { type: 'circle', x: 0.84, y: 0, w: 0.56, h: 0.56, color: '#4ADE80' },
    { type: 'circle', x: 0.96, y: -0.1, w: 0.15, h: 0.15, color: '#0F172A' },
    // Domed shell
    { type: 'ellipse', x: -0.05, y: 0, w: 1.38, h: 1.12, color: primary },
    { type: 'ellipse', x: -0.05, y: 0, w: 0.82, h: 0.66, color: '#86EFAC' },
  ];
}

function buildBunnyRig(primary: string): VectorRigPart[] {
  return [
    // Tall bobbing ears
    { type: 'ellipse', x: -0.22, y: -0.82, w: 0.34, h: 0.95, rot: -0.15, color: primary, anim: 'wag' },
    { type: 'ellipse', x: 0.22, y: -0.82, w: 0.34, h: 0.95, rot: 0.15, color: primary, anim: 'wag' },
    { type: 'ellipse', x: -0.22, y: -0.8, w: 0.16, h: 0.62, rot: -0.15, color: '#FDA4AF', anim: 'wag' },
    { type: 'ellipse', x: 0.22, y: -0.8, w: 0.16, h: 0.62, rot: 0.15, color: '#FDA4AF', anim: 'wag' },
    // Cotton tail
    { type: 'circle', x: -0.78, y: 0.28, w: 0.42, h: 0.42, color: '#FFFFFF', anim: 'bob' },
    // Round body + head
    { type: 'ellipse', x: -0.1, y: 0.26, w: 1.24, h: 0.98, color: primary },
    { type: 'circle', x: 0.22, y: -0.18, w: 0.88, h: 0.88, color: primary },
    // Cute eye + pink nose
    { type: 'circle', x: 0.42, y: -0.24, w: 0.16, h: 0.16, color: '#0F172A' },
    { type: 'circle', x: 0.62, y: -0.12, w: 0.16, h: 0.16, color: '#FB7185' },
  ];
}

function buildFrogRig(primary: string): VectorRigPart[] {
  return [
    // Hind bouncy legs
    { type: 'ellipse', x: -0.58, y: 0.38, w: 0.56, h: 0.44, rot: -0.3, color: '#15803D', anim: 'bob' },
    { type: 'ellipse', x: 0.58, y: 0.38, w: 0.56, h: 0.44, rot: 0.3, color: '#15803D', anim: 'bob' },
    // Body + belly
    { type: 'ellipse', x: 0, y: 0.14, w: 1.36, h: 0.98, color: primary },
    { type: 'ellipse', x: 0.08, y: 0.26, w: 0.84, h: 0.54, color: '#BBF7D0' },
    // Big perched frog eyes
    { type: 'circle', x: -0.32, y: -0.48, w: 0.52, h: 0.52, color: primary },
    { type: 'circle', x: 0.32, y: -0.48, w: 0.52, h: 0.52, color: primary },
    { type: 'circle', x: -0.32, y: -0.48, w: 0.34, h: 0.34, color: '#FFFFFF' },
    { type: 'circle', x: 0.32, y: -0.48, w: 0.34, h: 0.34, color: '#FFFFFF' },
    { type: 'circle', x: -0.26, y: -0.48, w: 0.16, h: 0.16, color: '#0F172A' },
    { type: 'circle', x: 0.38, y: -0.48, w: 0.16, h: 0.16, color: '#0F172A' },
  ];
}

function buildHedgehogRig(primary: string): VectorRigPart[] {
  return [
    // Spiky quill crown
    { type: 'star', x: -0.2, y: -0.08, w: 1.58, h: 1.58, color: primary, anim: 'bob' },
    // Warm tan body & snout
    { type: 'ellipse', x: 0.24, y: 0.12, w: 1.04, h: 0.86, color: '#FDE68A' },
    { type: 'triangle', x: 0.84, y: 0.16, w: 0.5, h: 0.44, rot: Math.PI / 2, color: '#FDE68A' },
    // Eye + dark nose tip
    { type: 'circle', x: 0.5, y: -0.04, w: 0.16, h: 0.16, color: '#0F172A' },
    { type: 'circle', x: 1.0, y: 0.16, w: 0.18, h: 0.18, color: '#1E293B' },
  ];
}

function buildSuperbikeRig(primary: string): VectorRigPart[] {
  return [
    // Glowing wheels
    { type: 'circle', x: 0, y: -0.74, w: 0.44, h: 0.56, color: '#0F172A' },
    { type: 'circle', x: 0, y: 0.74, w: 0.48, h: 0.58, color: '#0F172A' },
    { type: 'circle', x: 0, y: -0.74, w: 0.22, h: 0.22, color: '#22D3EE', anim: 'pulse' },
    { type: 'circle', x: 0, y: 0.74, w: 0.22, h: 0.22, color: '#22D3EE', anim: 'pulse' },
    // Sleek fairing chassis
    { type: 'ellipse', x: 0, y: 0, w: 0.72, h: 1.72, color: primary },
    // Windshield & rider helmet
    { type: 'triangle', x: 0, y: -0.44, w: 0.54, h: 0.5, color: '#38BDF8' },
    { type: 'circle', x: 0, y: 0.08, w: 0.46, h: 0.46, color: '#F8FAFC' },
    // Exhaust flare
    { type: 'ellipse', x: 0, y: 0.96, w: 0.24, h: 0.34, color: '#FACC15', anim: 'pulse' },
  ];
}

function buildOrbitDroneRig(primary: string): VectorRigPart[] {
  return [
    { type: 'star', x: 0, y: 0, w: 1.65, h: 1.65, color: '#38BDF8', anim: 'spin' },
    { type: 'circle', x: 0, y: 0, w: 1.1, h: 1.1, color: primary },
    { type: 'circle', x: 0, y: 0, w: 0.54, h: 0.54, color: '#E0F2FE', anim: 'pulse' },
    { type: 'circle', x: 0.12, y: 0, w: 0.24, h: 0.24, color: '#0284C7' },
  ];
}

function buildPantherRig(primary: string): VectorRigPart[] {
  return [
    { type: 'ellipse', x: -0.82, y: 0.14, w: 0.64, h: 0.22, rot: -0.35, color: primary, anim: 'wag' },
    { type: 'triangle', x: 0.14, y: -0.64, w: 0.34, h: 0.42, rot: -0.2, color: primary },
    { type: 'triangle', x: 0.52, y: -0.64, w: 0.34, h: 0.42, rot: 0.2, color: primary },
    { type: 'ellipse', x: -0.1, y: 0.2, w: 1.32, h: 0.88, color: primary },
    { type: 'circle', x: 0.34, y: -0.18, w: 0.86, h: 0.86, color: primary },
    { type: 'circle', x: 0.24, y: -0.22, w: 0.18, h: 0.18, color: '#FACC15' },
    { type: 'circle', x: 0.54, y: -0.22, w: 0.18, h: 0.18, color: '#FACC15' },
  ];
}

function buildJellyfishRig(primary: string): VectorRigPart[] {
  return [
    { type: 'rect', x: -0.4, y: 0.48, w: 0.14, h: 0.86, color: '#67E8F9', anim: 'wag' },
    { type: 'rect', x: 0, y: 0.54, w: 0.14, h: 0.96, color: '#F472B6', anim: 'wag' },
    { type: 'rect', x: 0.4, y: 0.48, w: 0.14, h: 0.86, color: '#67E8F9', anim: 'wag' },
    { type: 'ellipse', x: 0, y: -0.15, w: 1.48, h: 1.02, color: primary, anim: 'pulse' },
    { type: 'ellipse', x: 0, y: -0.24, w: 0.92, h: 0.56, color: '#F5D0FE', anim: 'pulse' },
  ];
}

function buildOrcaRig(primary: string): VectorRigPart[] {
  return [
    { type: 'triangle', x: -0.08, y: -0.72, w: 0.44, h: 0.62, rot: -0.2, color: primary },
    { type: 'triangle', x: -0.98, y: 0, w: 0.54, h: 0.78, rot: Math.PI / 2, color: primary, anim: 'wag' },
    { type: 'ellipse', x: 0, y: 0, w: 1.8, h: 0.96, color: primary },
    { type: 'ellipse', x: 0.22, y: 0.24, w: 1.15, h: 0.42, color: '#F8FAFC' },
    { type: 'ellipse', x: 0.48, y: -0.16, w: 0.34, h: 0.18, color: '#F8FAFC' },
  ];
}

function buildFoxRig(primary: string): VectorRigPart[] {
  return [
    { type: 'ellipse', x: -0.82, y: 0.18, w: 0.74, h: 0.34, rot: -0.25, color: primary, anim: 'wag' },
    { type: 'circle', x: -1.06, y: 0.08, w: 0.28, h: 0.28, color: '#FFFFFF', anim: 'wag' },
    { type: 'triangle', x: 0.05, y: -0.68, w: 0.4, h: 0.56, rot: -0.2, color: primary },
    { type: 'triangle', x: 0.48, y: -0.68, w: 0.4, h: 0.56, rot: 0.2, color: primary },
    { type: 'ellipse', x: -0.08, y: 0.18, w: 1.25, h: 0.88, color: primary },
    { type: 'circle', x: 0.3, y: -0.14, w: 0.88, h: 0.88, color: primary },
    { type: 'ellipse', x: 0.42, y: 0.04, w: 0.62, h: 0.38, color: '#FFFFFF' },
    { type: 'circle', x: 0.46, y: -0.2, w: 0.15, h: 0.15, color: '#0F172A' },
    { type: 'circle', x: 0.72, y: -0.02, w: 0.16, h: 0.16, color: '#0F172A' },
  ];
}

function buildScorpionRig(primary: string): VectorRigPart[] {
  return [
    { type: 'ellipse', x: -0.72, y: -0.45, w: 0.44, h: 0.68, rot: -0.4, color: primary, anim: 'wag' },
    { type: 'triangle', x: -0.58, y: -0.88, w: 0.3, h: 0.36, color: '#FACC15', anim: 'wag' },
    { type: 'ellipse', x: 0, y: 0.12, w: 1.38, h: 0.74, color: primary },
    { type: 'circle', x: 0.78, y: -0.26, w: 0.4, h: 0.4, color: '#F97316', anim: 'flap' },
    { type: 'circle', x: 0.78, y: 0.38, w: 0.4, h: 0.4, color: '#F97316', anim: 'flap' },
  ];
}

function resolveHeroVisual(
  heroText: string,
  mechanic: GameSpecMechanic,
  worldId: GameSpecEnvironment | 'custom',
  customPlayerColor?: string
): ResolvedHeroVisual {
  const h = heroText.trim().toLowerCase();
  let visual: ResolvedHeroVisual;

  if (/duck/.test(h)) {
    visual = { playerSprite: 'duck', playerColor: '#FDE047', playerSecondaryColor: '#F97316' };
  } else if (/parrot|macaw/.test(h)) {
    visual = { playerSprite: 'parrot', playerColor: '#22C55E', playerSecondaryColor: '#EF4444' };
  } else if (/starfish/.test(h)) {
    visual = { playerSprite: 'starfish', playerColor: '#FB923C', playerSecondaryColor: '#FED7AA' };
  } else if (/sub|submarine/.test(h)) {
    const col = customPlayerColor || '#FACC15';
    visual = {
      playerSprite: 'ship',
      playerColor: col,
      playerSecondaryColor: '#38BDF8',
      playerRig: buildSubmarineRig(col),
    };
  } else if (/turtle/.test(h)) {
    const col = customPlayerColor || '#15803D';
    visual = {
      playerSprite: 'fish',
      playerColor: col,
      playerSecondaryColor: '#86EFAC',
      playerRig: buildSeaTurtleRig(col),
    };
  } else if (/clownfish|fish|dolphin/.test(h)) {
    const isDolphin = /dolphin/.test(h);
    visual = {
      playerSprite: 'fish',
      playerColor: isDolphin ? '#38BDF8' : '#FF6B35',
      playerSecondaryColor: '#FFFFFF',
    };
  } else if (/bunny|rabbit/.test(h)) {
    const col = customPlayerColor || '#F8FAFC';
    visual = {
      playerSprite: 'hero',
      playerColor: col,
      playerSecondaryColor: '#FDA4AF',
      playerRig: buildBunnyRig(col),
    };
  } else if (/frog/.test(h)) {
    const col = customPlayerColor || '#22C55E';
    visual = {
      playerSprite: 'hero',
      playerColor: col,
      playerSecondaryColor: '#BBF7D0',
      playerRig: buildFrogRig(col),
    };
  } else if (/hedgehog/.test(h)) {
    const col = customPlayerColor || '#92400E';
    visual = {
      playerSprite: 'hero',
      playerColor: col,
      playerSecondaryColor: '#FDE68A',
      playerRig: buildHedgehogRig(col),
    };
  } else if (/superbike|bike|motorcycle/.test(h)) {
    const col = customPlayerColor || '#EC4899';
    visual = {
      playerSprite: 'car',
      playerColor: col,
      playerSecondaryColor: '#22D3EE',
      playerRig: buildSuperbikeRig(col),
    };
  } else if (/drift/.test(h)) {
    visual = { playerSprite: 'car', playerColor: '#A855F7', playerSecondaryColor: '#22D3EE' };
  } else if (/muscle/.test(h)) {
    visual = { playerSprite: 'car', playerColor: '#F97316', playerSecondaryColor: '#FDE047' };
  } else if (/buggy/.test(h)) {
    visual = { playerSprite: 'car', playerColor: '#F59E0B', playerSecondaryColor: '#1E293B' };
  } else if (/coupe|car|racer/.test(h)) {
    visual = { playerSprite: 'car', playerColor: '#EF4444', playerSecondaryColor: '#F8FAFC' };
  } else if (/phoenix/.test(h)) {
    visual = { playerSprite: 'bird', playerColor: '#F97316', playerSecondaryColor: '#FDE047' };
  } else if (/falcon|hawk|bird|owl/.test(h)) {
    visual = { playerSprite: 'bird', playerColor: '#F59E0B', playerSecondaryColor: '#FEF3C7' };
  } else if (/biplane/.test(h)) {
    visual = { playerSprite: 'jet', playerColor: '#EF4444', playerSecondaryColor: '#FEF3C7' };
  } else if (/glider|skimmer/.test(h)) {
    visual = { playerSprite: 'jet', playerColor: '#14B8A6', playerSecondaryColor: '#F0FDFA' };
  } else if (/jet|starfighter|fighter|plane/.test(h)) {
    visual = { playerSprite: 'jet', playerColor: '#38BDF8', playerSecondaryColor: '#E0F2FE' };
  } else if (/rocket|spaceship/.test(h)) {
    visual = { playerSprite: 'rocket', playerColor: '#F8FAFC', playerSecondaryColor: '#F97316' };
  } else if (/drone/.test(h)) {
    const col = customPlayerColor || '#0EA5E9';
    visual = {
      playerSprite: 'ship',
      playerColor: col,
      playerSecondaryColor: '#E0F2FE',
      playerRig: buildOrbitDroneRig(col),
    };
  } else if (/dragon/.test(h)) {
    visual = { playerSprite: 'dragon', playerColor: '#EF4444', playerSecondaryColor: '#FACC15' };
  } else if (/panther|cat|tiger|lion/.test(h)) {
    const col = customPlayerColor || '#312E81';
    visual = {
      playerSprite: 'hero',
      playerColor: col,
      playerSecondaryColor: '#FACC15',
      playerRig: buildPantherRig(col),
    };
  } else if (/wizard|mage|witch/.test(h)) {
    visual = { playerSprite: 'wizard', playerColor: '#A855F7', playerSecondaryColor: '#FDE047' };
  } else if (/knight/.test(h)) {
    visual = { playerSprite: 'hero', playerColor: '#F97316', playerSecondaryColor: '#FDE047' };
  } else if (/explorer|scout|runner|hero|ninja/.test(h)) {
    visual = {
      playerSprite: 'hero',
      playerColor: worldId === 'space' ? '#38BDF8' : worldId === 'desert' ? '#F59E0B' : '#22D3EE',
      playerSecondaryColor: '#FDE047',
    };
  } else {
    // Fallback by mechanic & world
    const fallbackSprite: GameSpecPlayerSprite =
      mechanic === 'road_racer' || mechanic === 'lane_runner'
        ? 'car'
        : mechanic === 'brick_breaker'
        ? 'paddle'
        : worldId === 'ocean'
        ? 'starfish'
        : worldId === 'space'
        ? 'rocket'
        : 'hero';
    visual = {
      playerSprite: fallbackSprite,
      playerColor: '#38BDF8',
      playerSecondaryColor: '#FDE047',
    };
  }

  if (customPlayerColor) {
    visual = { ...visual, playerColor: customPlayerColor };
  }
  return visual;
}

function resolveHazardVisual(
  enemyText: string,
  mechanic: GameSpecMechanic,
  worldId: GameSpecEnvironment | 'custom',
  customHazardColor?: string
): ResolvedHazardVisual {
  const e = enemyText.trim().toLowerCase();
  let visual: ResolvedHazardVisual;

  if (/octopus|squid|kraken/.test(e)) {
    visual = { hazardSprite: 'octopus', hazardColor: '#A855F7', hazardSecondaryColor: '#F472B6' };
  } else if (/orca|whale/.test(e)) {
    const col = customHazardColor || '#0F172A';
    visual = {
      hazardSprite: 'shark',
      hazardColor: col,
      hazardSecondaryColor: '#F8FAFC',
      hazardRig: buildOrcaRig(col),
    };
  } else if (/shark|piranha/.test(e)) {
    visual = { hazardSprite: 'shark', hazardColor: '#64748B', hazardSecondaryColor: '#E2E8F0' };
  } else if (/jellyfish/.test(e)) {
    const col = customHazardColor || '#D946EF';
    visual = {
      hazardSprite: 'ghost',
      hazardColor: col,
      hazardSecondaryColor: '#67E8F9',
      hazardRig: buildJellyfishRig(col),
    };
  } else if (/fox/.test(e)) {
    const col = customHazardColor || '#EA580C';
    visual = {
      hazardSprite: 'ghost',
      hazardColor: col,
      hazardSecondaryColor: '#FFFFFF',
      hazardRig: buildFoxRig(col),
    };
  } else if (/scorpion/.test(e)) {
    const col = customHazardColor || '#B45309';
    visual = {
      hazardSprite: 'spike',
      hazardColor: col,
      hazardSecondaryColor: '#FACC15',
      hazardRig: buildScorpionRig(col),
    };
  } else if (/police|cruiser|cop/.test(e)) {
    visual = { hazardSprite: 'police', hazardColor: '#2563EB', hazardSecondaryColor: '#F43F5E' };
  } else if (/traffic|rival|bandit|car/.test(e)) {
    visual = { hazardSprite: 'car', hazardColor: '#F97316', hazardSecondaryColor: '#F8FAFC' };
  } else if (/eagle|crow|hawk|wasp|hornet/.test(e)) {
    const isCrow = /crow/.test(e);
    const isWasp = /wasp|hornet/.test(e);
    visual = {
      hazardSprite: 'eagle',
      hazardColor: isCrow ? '#1E293B' : isWasp ? '#EAB308' : '#92400E',
      hazardSecondaryColor: isWasp ? '#0F172A' : '#F8FAFC',
    };
  } else if (/missile|torpedo/.test(e)) {
    visual = { hazardSprite: 'missile', hazardColor: '#EF4444', hazardSecondaryColor: '#F97316' };
  } else if (/meteor|boulder|rock|asteroid/.test(e)) {
    visual = { hazardSprite: 'meteor', hazardColor: '#B45309', hazardSecondaryColor: '#F97316' };
  } else if (/fireball|fire|flame|lava|magma/.test(e)) {
    visual = { hazardSprite: 'fireball', hazardColor: '#EF4444', hazardSecondaryColor: '#FDE047' };
  } else if (/drone|ufo|alien|robot|golem/.test(e)) {
    visual = { hazardSprite: 'drone', hazardColor: '#F43F5E', hazardSecondaryColor: '#FDE047' };
  } else if (/pillar|barricade|wall|pipe/.test(e)) {
    visual = { hazardSprite: 'pillar', hazardColor: '#F43F5E', hazardSecondaryColor: '#FCA5A5' };
  } else if (/ghost|mummy|spirit|dust/.test(e)) {
    visual = { hazardSprite: 'ghost', hazardColor: '#E2E8F0', hazardSecondaryColor: '#94A3B8' };
  } else if (/spike|trap|bramble|snake|turtle/.test(e)) {
    visual = { hazardSprite: 'spike', hazardColor: '#EF4444', hazardSecondaryColor: '#FDE047' };
  } else {
    const fallbackHazard: GameSpecHazardSprite =
      mechanic === 'road_racer'
        ? 'police'
        : worldId === 'ocean'
        ? 'octopus'
        : worldId === 'sky'
        ? 'eagle'
        : 'spike';
    visual = { hazardSprite: fallbackHazard, hazardColor: '#F43F5E', hazardSecondaryColor: '#FDE047' };
  }

  if (customHazardColor) {
    visual = { ...visual, hazardColor: customHazardColor };
  }
  return visual;
}

function resolveGoalVisual(goalText: string): {
  targetSprite: GameSpecTargetSprite;
  goalSprite: GameSpecTargetSprite;
} {
  const g = goalText.trim().toLowerCase();
  const targetSprite: GameSpecTargetSprite = /key/.test(g)
    ? 'key'
    : /feather/.test(g)
    ? 'feather'
    : /fruit|mango|berry|seed|apple/.test(g)
    ? 'fruit'
    : /pearl|gem|crystal|scarab|chest|idol|treasure/.test(g)
    ? 'gem'
    : /nitro|bolt|energy/.test(g)
    ? 'bolt'
    : /star|core|portal/.test(g)
    ? 'star'
    : 'coin';

  const goalSprite: GameSpecTargetSprite = /nest|cave|home|shrine/.test(g) ? 'nest' : 'flag';
  return { targetSprite, goalSprite };
}

export function createDraftFromSpec(spec: GameSpecV1): StudioDraftState {
  const speed = spec.physics.speedScale;
  const pacing: StudioDraftState['pacing'] =
    speed >= 1.18 ? 'turbo' : speed <= 0.88 ? 'chill' : 'arcade';

  const preset = WIZARD_WORLD_PRESETS.find((w) => w.id === spec.visuals.environment);
  return {
    title: spec.title,
    titleEdited: false,
    worldId: preset ? preset.id : 'ocean',
    customWorld: '',
    mechanic: spec.mechanic,
    hero: spec.visuals.playerSprite.charAt(0).toUpperCase() + spec.visuals.playerSprite.slice(1),
    enemies:
      spec.visuals.hazardSprite.charAt(0).toUpperCase() + spec.visuals.hazardSprite.slice(1),
    goal:
      (spec.visuals.goalSprite ?? spec.visuals.targetSprite).charAt(0).toUpperCase() +
      (spec.visuals.goalSprite ?? spec.visuals.targetSprite).slice(1),
    twist: spec.tagline,
    pacing,
    lives: spec.player.lives,
    mazeSize: spec.abilities.mazeSize,
    raceDistance: spec.abilities.raceDistance,
    mazeKeys: spec.abilities.mazeKeys,
    patrolEnemies: spec.abilities.patrolEnemies,
    nitroBoost: spec.abilities.nitroBoost,
    doubleJump: spec.abilities.doubleJump,
    musicProfile: spec.audio?.musicProfile ?? 'auto',
    sfxIntensity: spec.audio?.sfxIntensity ?? 'arcade',
    // Leave custom color overrides undefined until user actively tweaks a color picker
    customBgTop: undefined,
    customBgBottom: undefined,
    customAccent: undefined,
    customPlayerColor: undefined,
    customHazardColor: undefined,
    customGridOpacity: spec.theme.gridOpacity,
    customBiomeAtmosphere: spec.visuals.biomeAtmosphere ?? 'default',
    customPlayerRig: spec.visuals.playerRig ? spec.visuals.playerRig.map((p) => ({ ...p })) : undefined,
    customHazardRig: spec.visuals.hazardRig ? spec.visuals.hazardRig.map((p) => ({ ...p })) : undefined,
    customPlayerSpriteSheet: spec.visuals.playerSpriteSheet,
    customHazardSpriteSheet: spec.visuals.hazardSpriteSheet,
    customSynthWave: spec.audio?.synthWave ?? 'default',
    customTempoScale: spec.audio?.tempoScale,
    customReverbMix: spec.audio?.reverbMix,
    rules: spec.rules ? spec.rules.map((r) => ({ ...r })) : [],
    powerupsEnabled: spec.powerups?.enabled ?? false,
    powerupTypes:
      spec.powerups?.types && spec.powerups.types.length > 0
        ? [...spec.powerups.types]
        : ['shield', 'magnet', 'freeze'],
    secondaryEnemyEnabled: spec.secondaryEnemy?.enabled ?? false,
    secondaryEnemyName: spec.secondaryEnemy?.name || 'Rival',
    secondaryEnemyBehavior: spec.secondaryEnemy?.behavior ?? 'chaser',
  };
}

export function synthesizeStudioDraftSpec(
  draft: StudioDraftState,
  author: string,
  previousSpec?: GameSpecV1 | null
): { spec: GameSpecV1; verifiedChecks: string[] } {
  const worldPreset =
    draft.worldId !== 'custom'
      ? WIZARD_WORLD_PRESETS.find((w) => w.id === draft.worldId)
      : undefined;
  const worldLabel =
    draft.worldId === 'custom' && draft.customWorld.trim()
      ? draft.customWorld.trim()
      : worldPreset?.label ?? 'Arcade World';

  const syntheticPrompt = [
    worldLabel,
    MECHANIC_META[draft.mechanic].label,
    draft.twist,
    draft.pacing,
    `${draft.lives} lives`,
  ]
    .filter(Boolean)
    .join(' ');

  const base = buildTemplateGameSpecFromPrompt(syntheticPrompt, author);

  const speedScale =
    draft.pacing === 'turbo' ? 1.24 : draft.pacing === 'chill' ? 0.84 : 1.0;
  const tempoScale =
    draft.pacing === 'turbo' ? 1.14 : draft.pacing === 'chill' ? 0.91 : 1.0;

  const resolvedEnv: GameSpecEnvironment =
    draft.worldId !== 'custom' ? draft.worldId : base.visuals.environment;

  // Strictly isolate Hero, Enemy, and Goal visual resolution so selecting a different
  // hero/enemy in Cast ALWAYS visibly updates the stage sprite / Vector Rig & palette!
  const heroVis = resolveHeroVisual(draft.hero, draft.mechanic, draft.worldId, draft.customPlayerColor);
  const hazardVis = resolveHazardVisual(
    draft.enemies,
    draft.mechanic,
    draft.worldId,
    draft.customHazardColor
  );
  const goalVis = resolveGoalVisual(draft.goal);

  const heroWord =
    draft.hero
      .trim()
      .split(/\s+/)
      .find((w) => !/^(the|a|an|little|mini|flying|golden|sly|giant|great|electric|turbo|midnight|neon|tropical|canopy|crimson|volcanic|sand|dune|pyramid|getaway|stunt)$/i.test(w)) ||
    draft.hero.trim().split(/\s+/)[0] ||
    worldLabel.split(/\s+/)[0];

  const autoTitle = `${heroWord} ${
    draft.mechanic === 'tile_maze'
      ? 'Maze'
      : draft.mechanic === 'road_racer'
      ? 'Drift'
      : draft.mechanic === 'platformer'
      ? 'Jump'
      : draft.mechanic === 'arena_shooter'
      ? 'Blast'
      : 'Dash'
  }`;

  const cleanTitle =
    draft.titleEdited && draft.title.trim() ? draft.title.trim() : autoTitle;

  const merged = validateAndNormalizeGameSpec(
    {
      ...base,
      id: previousSpec?.id ?? base.id,
      title: cleanTitle.slice(0, 32),
      tagline:
        `${draft.hero} vs ${draft.enemies} · ${draft.goal}`.slice(0, 80),
      mechanic: draft.mechanic,
      theme: {
        ...base.theme,
        ...(worldPreset
          ? {
              bgTop: worldPreset.swatchTop,
              bgBottom: worldPreset.swatchBottom,
            }
          : {}),
        playerColor: heroVis.playerColor,
        hazardColor: hazardVis.hazardColor,
        ...(draft.customBgTop ? { bgTop: draft.customBgTop } : {}),
        ...(draft.customBgBottom ? { bgBottom: draft.customBgBottom } : {}),
        ...(draft.customAccent ? { accent: draft.customAccent } : {}),
        ...(draft.customGridOpacity !== undefined ? { gridOpacity: draft.customGridOpacity } : {}),
      },
      visuals: {
        ...base.visuals,
        environment: resolvedEnv,
        biomeAtmosphere: draft.customBiomeAtmosphere ?? 'default',
        playerSprite: heroVis.playerSprite,
        playerSecondaryColor: heroVis.playerSecondaryColor,
        playerRig:
          draft.customPlayerRig && draft.customPlayerRig.length > 0
            ? draft.customPlayerRig
            : heroVis.playerRig,
        playerSpriteSheet: draft.customPlayerSpriteSheet,
        hazardSprite: hazardVis.hazardSprite,
        hazardSecondaryColor: hazardVis.hazardSecondaryColor,
        hazardRig:
          draft.customHazardRig && draft.customHazardRig.length > 0
            ? draft.customHazardRig
            : hazardVis.hazardRig,
        hazardSpriteSheet: draft.customHazardSpriteSheet,
        targetSprite: goalVis.targetSprite,
        goalSprite: goalVis.goalSprite,
      },
      abilities: {
        ...base.abilities,
        mazeSize: draft.mazeSize,
        raceDistance: draft.raceDistance,
        mazeKeys: draft.mazeKeys,
        patrolEnemies: draft.patrolEnemies,
        nitroBoost: draft.mechanic === 'road_racer' ? draft.nitroBoost : base.abilities.nitroBoost,
        doubleJump: draft.mechanic === 'platformer' ? draft.doubleJump : base.abilities.doubleJump,
      },
      player: {
        ...base.player,
        lives: draft.lives,
        speed: draft.pacing === 'turbo' ? 430 : draft.pacing === 'chill' ? 310 : 370,
      },
      physics: {
        ...base.physics,
        speedScale,
        gravity:
          draft.mechanic === 'platformer'
            ? 1150
            : draft.mechanic === 'tap_fly'
            ? 840
            : 0,
      },
      scoring: {
        ...base.scoring,
        winScore:
          draft.mechanic === 'tile_maze' ||
          draft.mechanic === 'road_racer' ||
          draft.mechanic === 'platformer'
            ? 0
            : base.scoring.winScore || 2500,
      },
      controls: {
        gestureLabel: MECHANIC_META[draft.mechanic].defaultGesture,
      },
      audio: {
        musicProfile: draft.musicProfile,
        tempoScale: draft.customTempoScale ?? tempoScale,
        sfxIntensity: draft.sfxIntensity,
        synthWave: draft.customSynthWave ?? 'default',
        reverbMix: draft.customReverbMix,
        audioTier: 'procedural',
      },
      rules: draft.rules.slice(0, 4),
      powerups: {
        enabled: draft.powerupsEnabled,
        types:
          draft.powerupTypes.length > 0
            ? draft.powerupTypes
            : (['shield', 'magnet', 'freeze'] as GameSpecPowerUpKind[]),
        spawnIntervalSec: draft.pacing === 'turbo' ? 7 : draft.pacing === 'chill' ? 11 : 9,
        durationSec: 5,
      },
      secondaryEnemy: draft.secondaryEnemyEnabled
        ? (() => {
            const secName = draft.secondaryEnemyName.trim() || 'Rival';
            const secVis = resolveHazardVisual(secName, draft.mechanic, draft.worldId);
            const config: GameSpecSecondaryEnemyConfig = {
              enabled: true,
              name: secName.slice(0, 28),
              sprite: secVis.hazardSprite,
              color: secVis.hazardColor,
              secondaryColor: secVis.hazardSecondaryColor,
              rig: secVis.hazardRig,
              behavior: draft.secondaryEnemyBehavior,
              speedScale: 1.08,
              spawnShare: 0.32,
            };
            return config;
          })()
        : undefined,
    },
    author
  );

  const verified = verifyAndRepairGameSpec(merged);
  return {
    spec: verified.spec,
    verifiedChecks: verified.checks,
  };
}
