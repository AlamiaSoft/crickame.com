declare module '@alamiasoft/juicekit-art/procedural' {
  export type ActorRole = 'hero' | 'enemy' | 'boss' | 'prop' | 'fx';
  export type StudioConfigValue = string | number | boolean;
  export type StudioConfigMap = Record<string, StudioConfigValue>;

  export interface StudioColorField {
    key: string;
    label: string;
    swatches: string[];
  }

  export interface StudioSliderField {
    key: string;
    label: string;
    min: number;
    max: number;
    step: number;
    unit?: string;
  }

  export interface StudioChoiceField {
    key: string;
    label: string;
    options: Array<{
      id: string;
      label: string;
    }>;
  }

  export interface StudioPreset {
    id: string;
    name: string;
    swatch: string;
    values: StudioConfigMap;
  }

  export interface StudioAnimation {
    id: string;
    label: string;
  }

  export interface StudioRenderOptions {
    time: number;
    anim: string;
    dir: 1 | -1;
    silhouette: boolean;
  }

  export interface StudioActorManifest {
    id: string;
    name: string;
    subtitle: string;
    role: ActorRole;
    storageKey: string;
    storageSlot?: 'hero' | 'enemy' | 'boss';
    defaults: StudioConfigMap;
    colorFields: StudioColorField[];
    sliderFields: StudioSliderField[];
    choiceFields: StudioChoiceField[];
    animations: StudioAnimation[];
    presets: StudioPreset[];
    render: (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      scale: number,
      config: StudioConfigMap,
      opts: StudioRenderOptions
    ) => void;
  }

  export type ProceduralSpriteManifest = StudioActorManifest;

  export interface StudioGameManifest {
    id: string;
    name: string;
    shortName: string;
    tagline: string;
    genre: string;
    accent: string;
    gameUrl: string;
    downloadUrl?: string;
    downloadName?: string;
    studioDownloadUrl?: string;
    liveSync: boolean;
    actors: StudioActorManifest[];
  }

  export type ProceduralSpritePackManifest = StudioGameManifest;

  export interface AssetManifestSpriteEntry {
    id: string;
    rendererId: string;
    packId: string;
    packName: string;
    name: string;
    subtitle: string;
    role: ActorRole;
    kind: 'procedural';
    storageKey: string;
    storageSlot?: 'hero' | 'enemy' | 'boss';
    liveSync: boolean;
    defaults: StudioConfigMap;
    colorFields: StudioColorField[];
    sliderFields: StudioSliderField[];
    choiceFields: StudioChoiceField[];
    animations: StudioAnimation[];
    presets: StudioPreset[];
  }

  export interface ProceduralSpritePackIndex {
    version: '1.0';
    packId: string;
    sprites: AssetManifestSpriteEntry[];
  }

  export interface ProceduralSpriteRegistry {
    registerPack(pack: StudioGameManifest): void;
    getPack(packId: string): StudioGameManifest | undefined;
    listPacks(): StudioGameManifest[];
    getSprite(packId: string, actorId: string): StudioActorManifest | undefined;
    getSpriteByRendererId(rendererId: string): StudioActorManifest | undefined;
    listSprites(): Array<{
      pack: StudioGameManifest;
      actor: StudioActorManifest;
      rendererId: string;
    }>;
    toManifest(packId: string): ProceduralSpritePackIndex;
  }

  export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  }

  export interface StudioSyncPayload {
    type: 'juicekit:studio-sync';
    gameId: string;
    hero?: StudioConfigMap;
    enemy?: StudioConfigMap;
    aegis?: Record<string, unknown>;
    [key: string]: unknown;
  }

  export interface ExportSpritePngOptions {
    size?: number;
    scale?: number;
    anim?: string;
    dir?: 1 | -1;
    time?: number;
    silhouette?: boolean;
    background?: string;
  }

  export interface ExportSpriteSheetOptions {
    frameSize?: number;
    scale?: number;
    dir?: 1 | -1;
    time?: number;
    silhouette?: boolean;
    animations?: string[];
    background?: string;
  }

  export interface ExportSpriteSheetResult {
    dataUrl: string;
    width: number;
    height: number;
    frameSize: number;
    frames: string[];
  }

  export function makeSpriteRendererId(packId: string, actorId: string): string;
  export function toAssetManifestSprites(pack: StudioGameManifest): AssetManifestSpriteEntry[];
  export function buildProceduralSpriteManifest(
    packId: string,
    packs: readonly StudioGameManifest[]
  ): ProceduralSpritePackIndex;
  export function createProceduralSpriteRegistry(
    initialPacks?: readonly StudioGameManifest[]
  ): ProceduralSpriteRegistry;
  export function loadActorConfig(
    actor: StudioActorManifest,
    storage?: StorageLike | null
  ): StudioConfigMap;
  export function saveActorConfig(
    actor: StudioActorManifest,
    config: StudioConfigMap,
    storage?: StorageLike | null
  ): void;
  export function resetActorConfig(
    actor: StudioActorManifest,
    storage?: StorageLike | null
  ): StudioConfigMap;
  export function buildStudioSyncPayload(
    gameId: string,
    actor: StudioActorManifest,
    config: StudioConfigMap,
    storage?: StorageLike | null
  ): StudioSyncPayload;
  export function postStudioSyncToFrame(
    targetWindow: { postMessage(message: unknown, targetOrigin: string): void } | null | undefined,
    gameId: string,
    actor: StudioActorManifest,
    config: StudioConfigMap,
    storage?: StorageLike | null
  ): void;
  export function renderProceduralSprite(
    ctx: CanvasRenderingContext2D,
    actor: StudioActorManifest,
    cx: number,
    cy: number,
    scale: number,
    config?: StudioConfigMap,
    opts?: Partial<StudioRenderOptions>
  ): void;
  export function exportSpritePngDataUrl(
    actor: StudioActorManifest,
    config?: StudioConfigMap,
    opts?: ExportSpritePngOptions
  ): string;
  export function exportSpriteSheetDataUrl(
    actor: StudioActorManifest,
    config?: StudioConfigMap,
    opts?: ExportSpriteSheetOptions
  ): ExportSpriteSheetResult;
}
