import type { GameCategory } from '../game-catalog';
import type { StudioWorldSpec } from '../studio-factory/types';

export type StudioProjectKind = 'factory_v2' | 'studio_v1' | 'adapted_native';

export type StudioAssetEditability =
  | 'native_editable'
  | 'adapted_editable'
  | 'reference_only';

export type StudioRegistryKind = 'world' | 'entity' | 'material' | 'fx' | 'ui_theme';

export type StudioRenderTarget = 'canvas2d' | 'three3d' | 'dom';

export type StudioRendererFamily = 'factory_dual' | 'canvas2d' | 'three3d' | 'dom_svg';

export interface StudioAssetRef {
  registry: StudioRegistryKind;
  assetId: string;
  version: number;
  overrides?: Record<string, unknown>;
}

export interface StudioVisualSlot {
  slotId: string;
  label: string;
  acceptedRegistries: readonly StudioRegistryKind[];
  editability: StudioAssetEditability;
  defaultRef: StudioAssetRef;
  activeRef?: StudioAssetRef;
  supports2D: boolean;
  supports3D: boolean;
  description?: string;
}

export interface StudioProjectProvenance {
  sourceGameId: string;
  parentProjectId?: string;
  author: string;
  isOfficialBaseline: boolean;
  pilotWave: 'mvp_pilot' | 'wave_a' | 'wave_b' | 'wave_c' | 'factory_native';
}

export interface StudioProjectManifest {
  schemaVersion: 1;
  projectId: string;
  baseGameId: string;
  kind: StudioProjectKind;
  title: string;
  category: GameCategory;
  subgenre: string;
  route: string;
  iconKey: string;
  gradient: readonly [string, string];
  rendererFamily: StudioRendererFamily;
  editability: StudioAssetEditability;
  provenance: StudioProjectProvenance;
  slots: readonly StudioVisualSlot[];
  pinnedSnapshots: Record<string, unknown>;
  summary: string;
}

export interface StudioWorldRegistryEntry {
  id: string;
  slug: string;
  version: number;
  name: string;
  description: string;
  sourceGameId: string;
  sourceGameName: string;
  environmentGroup: 'space' | 'urban' | 'nature' | 'underwater' | 'fantasy' | 'studio';
  editability: StudioAssetEditability;
  renderTargets: readonly StudioRenderTarget[];
  templateKind: 'system' | 'game_import' | 'user';
  tags: readonly string[];
  worldSpec: StudioWorldSpec;
}

export type StudioEntityKind =
  | 'sprite_sheet'
  | 'svg_actor'
  | 'pbr_material_preset'
  | 'cue_skin'
  | 'cosmetic_skin'
  | 'game_object';

export interface StudioEntityAsset {
  id: string;
  slug: string;
  version: number;
  registry: 'entity' | 'material';
  kind: StudioEntityKind;
  name: string;
  description: string;
  sourceGameId: string;
  sourceGameName: string;
  role: 'hero' | 'enemy' | 'collectible' | 'prop' | 'material' | 'skin';
  editability: StudioAssetEditability;
  renderTargets: readonly StudioRenderTarget[];
  tags: readonly string[];
  atlasUrl?: string;
  inlineSvg?: string;
  swatchHex: string;
  secondaryHex?: string;
  frameMeta?: { cols: number; rows: number; frameW: number; frameH: number; fps: number };
}

export interface StudioFxPreset {
  id: string;
  slug: string;
  version: number;
  registry: 'fx';
  fxSystem: 'ambient' | 'gameplay';
  category: 'weather' | 'ambience' | 'trail' | 'impact' | 'destruction' | 'shader_fx';
  name: string;
  description: string;
  sourceGameId: string;
  sourceGameName: string;
  editability: StudioAssetEditability;
  renderTargets: readonly StudioRenderTarget[];
  tags: readonly string[];
  primaryColor: string;
  secondaryColor?: string;
  triggerHint: string;
}

export interface StudioUiThemeSpec {
  id: string;
  slug: string;
  version: number;
  registry: 'ui_theme';
  category: 'theme' | 'lighting_preset' | 'hud' | 'overlay';
  name: string;
  description: string;
  sourceGameId: string;
  sourceGameName: string;
  editability: StudioAssetEditability;
  renderTargets: readonly StudioRenderTarget[];
  tags: readonly string[];
  swatches: readonly string[];
  tokens: Record<string, string | number>;
}

export interface StudioMigrationAuditEntry {
  id: string;
  gameId: string;
  gameName: string;
  componentFamily: string;
  examples: string;
  editability: StudioAssetEditability;
  rendererTargets: readonly StudioRenderTarget[];
  pilotWave: 'mvp_pilot' | 'wave_a' | 'wave_b' | 'wave_c' | 'factory_native';
  notes: string;
}

export interface StudioWorkspaceStats {
  totalProjects: number;
  nativeEditableProjects: number;
  adaptedEditableProjects: number;
  referenceOnlyProjects: number;
  worldCount: number;
  harvestedWorldCount: number;
  entityAndMaterialCount: number;
  fxCount: number;
  uiComponentCount: number;
  totalReusableAssets: number;
  needsMigrationCount: number;
}
