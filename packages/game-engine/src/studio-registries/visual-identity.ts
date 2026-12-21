/**
 * Game Visual Studio — 3-Level Visual Identity & Prompt Recipe Compiler
 *
 * Level 1: Platform Identity (navigation, HUD ergonomics, polish standards)
 * Level 2: Game Visual Identity (`GameVisualIdentitySpec` Art Bible per game)
 * Level 3: Asset Identity (consistent characters, tiles, backdrops, FX, UI)
 *
 * Every asset-generation backend (local GTX 1080 Ti ComfyUI, local Ollama art-bible
 * drafter, cloud Gemini/OpenAI, or agent Nano Banana) consumes the exact same
 * compiled prompt specification.
 */

export type VisualArtDirection =
  | 'stylized_3d_diorama'
  | 'luminous_cosmic_3d'
  | 'pixel_crystal_arcade'
  | 'cozy_storybook_2d'
  | 'illustrated_vector'
  | 'low_poly_tactile';

export type VisualAssetRecipeKind =
  | 'concept_board'
  | 'character_reference'
  | 'expression_strip'
  | 'pose_strip'
  | 'walk_directional_sheet'
  | 'tileset_modular_platformer'
  | 'environment_tile'
  | 'world_backdrop'
  | 'fx_strip'
  | 'ui_badge';

export type AssetBackendKind =
  | 'local_comfyui'
  | 'local_ollama'
  | 'cloud_gemini'
  | 'cloud_openai'
  | 'nano_banana_agent';

export interface ApprovedAssetRef {
  id: string;
  label: string;
  recipe: VisualAssetRecipeKind;
  url: string;
  backend: AssetBackendKind;
  cols?: number;
  rows?: number;
  expressions?: readonly string[];
}

export interface GameVisualIdentitySpec {
  id: string;
  gameId: string;
  title: string;
  tagline: string;
  genre: string;
  audience: string;
  artDirection: VisualArtDirection;
  artDirectionLabel: string;
  mood: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    ink: string;
  };
  materials: string;
  lighting: string;
  cameraAndScale: string;
  characterLanguage: string;
  environmentLanguage: string;
  uiLanguage: string;
  consistencyRules: readonly string[];
  avoidList: readonly string[];
  approvedAssets: readonly ApprovedAssetRef[];
}

export interface CompilePromptOptions {
  identity: GameVisualIdentitySpec;
  recipe: VisualAssetRecipeKind;
  subject: string;
  frameCount?: number;
  expressions?: readonly string[];
  chromaKeyBg?: boolean;
  extraNotes?: string;
}

export interface LocalGpuComfySettings {
  targetGpu: string;
  architecture: string;
  comfyBuild: string;
  modelFamily: 'sd15' | 'sdxl';
  batchSize: number;
  vramBudgetGb: number;
  precision: 'fp16';
  avoidFlags: readonly string[];
  recommendedCheckpoint: string;
  width: number;
  height: number;
  upscaleNote: string;
  sampler: string;
  scheduler: string;
  steps: number;
  cfg: number;
}

export interface CompiledAssetPrompt {
  gameId: string;
  identityTitle: string;
  recipe: VisualAssetRecipeKind;
  subject: string;
  positivePrompt: string;
  negativePrompt: string;
  recommendedSize: { width: number; height: number };
  frameGrid: { cols: number; rows: number };
  chromaBackgroundHex: string | null;
  comfySettings: LocalGpuComfySettings;
}

export const VISUAL_ASSET_RECIPES: ReadonlyArray<{
  kind: VisualAssetRecipeKind;
  label: string;
  description: string;
  defaultSize: { width: number; height: number };
  defaultGrid: { cols: number; rows: number };
  needsChromaKey: boolean;
}> = [
  {
    kind: 'concept_board',
    label: 'Concept & Mood Board',
    description: 'Explore overall style, palette harmony, lighting, and miniature scene tone.',
    defaultSize: { width: 1280, height: 720 },
    defaultGrid: { cols: 1, rows: 1 },
    needsChromaKey: false,
  },
  {
    kind: 'character_reference',
    label: 'Character Master Reference',
    description: 'Approved single hero/critter turnaround reference for locking proportions & palette.',
    defaultSize: { width: 1024, height: 1024 },
    defaultGrid: { cols: 1, rows: 1 },
    needsChromaKey: true,
  },
  {
    kind: 'expression_strip',
    label: '4-Frame Expression Strip',
    description: 'Horizontal emotion sheet (stranded → hopeful → excited → celebrating).',
    defaultSize: { width: 1280, height: 512 },
    defaultGrid: { cols: 4, rows: 1 },
    needsChromaKey: true,
  },
  {
    kind: 'pose_strip',
    label: 'Action / Walk Pose Strip',
    description: 'Horizontal 4-frame idle/walk/jump/celebrate movement cycle.',
    defaultSize: { width: 1280, height: 512 },
    defaultGrid: { cols: 4, rows: 1 },
    needsChromaKey: true,
  },
  {
    kind: 'walk_directional_sheet',
    label: '3-Direction Walk Sheet (Side / Up / Down)',
    description:
      'Single 3×4 chroma-key sheet (Row 1: Side-Right mirrored for Left, Row 2: Up/Away, Row 3: Down/Toward) for multi-directional top-down/3/4 journeys in 1 generation call.',
    defaultSize: { width: 1280, height: 960 },
    defaultGrid: { cols: 4, rows: 3 },
    needsChromaKey: true,
  },
  {
    kind: 'tileset_modular_platformer',
    label: 'Modular Platformer Tileset (Autotile Pack)',
    description:
      'Orthographic modular terrain & bridge tiles (mossy grass cap, cliff body, left/mid/right edges, timber planks, spring toadstool, pier) for side-scroller stages.',
    defaultSize: { width: 768, height: 512 },
    defaultGrid: { cols: 4, rows: 2 },
    needsChromaKey: true,
  },
  {
    kind: 'environment_tile',
    label: 'Environment Tile / Prop',
    description: 'Isolated island tile, bridge, tree, mushroom, obstacle, or collectible prop.',
    defaultSize: { width: 768, height: 768 },
    defaultGrid: { cols: 1, rows: 1 },
    needsChromaKey: true,
  },
  {
    kind: 'world_backdrop',
    label: 'World Backdrop (16:9)',
    description: 'Calm, atmospheric wide backdrop keeping the central 60% clear for the playfield.',
    defaultSize: { width: 1280, height: 720 },
    defaultGrid: { cols: 1, rows: 1 },
    needsChromaKey: false,
  },
  {
    kind: 'fx_strip',
    label: 'FX / Particle Strip',
    description: 'Isolated burst, sparkle, petal, ripple, or impact sequence frames.',
    defaultSize: { width: 1024, height: 256 },
    defaultGrid: { cols: 4, rows: 1 },
    needsChromaKey: true,
  },
  {
    kind: 'ui_badge',
    label: 'UI Icon / Reward Badge',
    description: 'Tactile beveled 3D icon, sanctuary medal, or trophy badge with zero text.',
    defaultSize: { width: 512, height: 512 },
    defaultGrid: { cols: 1, rows: 1 },
    needsChromaKey: true,
  },
];

export const ASSET_BACKEND_OPTIONS: ReadonlyArray<{
  id: AssetBackendKind;
  label: string;
  cost: string;
  role: string;
}> = [
  {
    id: 'local_comfyui',
    label: 'Local GPU (ComfyUI · GTX 1080 Ti 11 GB)',
    cost: 'Free / Local',
    role: 'Primary batch asset & iteration backend (FP16 SDXL, Pascal-safe)',
  },
  {
    id: 'local_ollama',
    label: 'Local Ollama (qwen2.5 / qwen3.5)',
    cost: 'Free / Local',
    role: 'Drafts Art Bibles, prompt recipes, and critter lore JSON locally',
  },
  {
    id: 'nano_banana_agent',
    label: 'Nano Banana (Agent Image Generator)',
    cost: 'Agent built-in',
    role: 'High-polish hero sheets & side-by-side quality benchmark vs local GPU',
  },
  {
    id: 'cloud_gemini',
    label: 'Cloud Gemini Flash Image',
    cost: 'API quota',
    role: 'Serverless reference-conditioned generation from Studio API',
  },
  {
    id: 'cloud_openai',
    label: 'Cloud OpenAI gpt-image-1',
    cost: 'API quota',
    role: 'Transparent PNG hero edits from Studio API',
  },
];

export const STUDIO_VISUAL_IDENTITIES: readonly GameVisualIdentitySpec[] = [
  {
    id: 'vi-critterlink',
    gameId: 'critterlink',
    title: 'Critterlink',
    tagline: 'Every connection brings someone closer.',
    genre: 'Cozy Connection Puzzle',
    audience: 'All ages, families & casual puzzle lovers',
    artDirection: 'stylized_3d_diorama',
    artDirectionLabel: 'Stylized 3D Miniature Woodland Diorama',
    mood: 'Warm, comforting, playful, emotionally engaging, sunlit wonder',
    palette: {
      primary: '#6BBF7B',
      secondary: '#FF7E67',
      accent: '#FFD166',
      background: '#FFF7E8',
      surface: '#EBF7EE',
      ink: '#2F4838',
    },
    materials: 'Soft matte clay/vinyl miniature surfaces, velvety moss, rounded river stones, carved warm wood',
    lighting: 'Warm diffused golden-hour daylight from top-left, gentle ambient occlusion, soft sunlit rims',
    cameraAndScale: 'Friendly front/three-quarter diorama view, chunky toy proportions, crisp silhouette readability at small tile sizes',
    characterLanguage: 'Adorable round chibi woodland critters with expressive eyes, cozy fabric accessories (scarf, hood, flower), clear emotional readability',
    environmentLanguage: 'Floating mossy woodland islands, pastel sage clouds, miniature rounded trees, tiny toadstools, coral wildflowers, sunlit stepping stones',
    uiLanguage: 'Cream parchment capsules, rounded sage borders, soft drop shadows, warm forest typography',
    consistencyRules: [
      'Keep identical character proportions, accessory colors, and matte clay shading across every expression frame',
      'Always keep bright diffused daylight — never crush shadows to black',
      'Leave center 60% of 16:9 backdrops serene and uncluttered behind puzzle tiles',
    ],
    avoidList: [
      'dark cyberpunk backgrounds',
      'excessive neon cyan/magenta glow',
      'black comic ink outlines',
      'photorealistic fur or photography',
      'scary or aggressive expressions',
      'text, letters, logos, UI boxes, or gridlines',
      'shadows or gradients on chroma background',
    ],
    approvedAssets: [
      {
        id: 'critter-fox',
        label: 'Pip the Woodland Fox (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/critterlink/critter-fox-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stranded', 'hopeful', 'excited', 'celebrating'],
      },
      {
        id: 'critter-owl',
        label: 'Bramble the Baby Owl (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/critterlink/critter-owl-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stranded', 'hopeful', 'excited', 'celebrating'],
      },
      {
        id: 'critter-bunny',
        label: 'Clover the Meadow Bunny (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/critterlink/critter-bunny-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stranded', 'hopeful', 'excited', 'celebrating'],
      },
      {
        id: 'critter-backdrop',
        label: 'Woodland Sanctuary Diorama Backdrop',
        recipe: 'world_backdrop',
        url: '/assets/critterlink/woodland-diorama-backdrop.jpg',
        backend: 'nano_banana_agent',
        cols: 1,
        rows: 1,
      },
      {
        id: 'critter-hen',
        label: 'Hazel the Mother Hen (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/critterlink/critter-hen-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stranded', 'hopeful', 'excited', 'celebrating'],
      },
      {
        id: 'critter-chicks-nest',
        label: 'Baby Chicks in Woven Nest (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/critterlink/chicks-nest-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['lonely', 'peeking', 'flapping', 'celebrating'],
      },
      {
        id: 'critter-hedgehog',
        label: 'Barnaby the Woodland Hedgehog (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/critterlink/critter-hedgehog-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stranded', 'hopeful', 'excited', 'celebrating'],
      },
      {
        id: 'critter-wooden-ferry',
        label: 'Wooden Woodland Riverboat / Ferry',
        recipe: 'environment_tile',
        url: '/assets/critterlink/wooden-ferry-boat.jpg',
        backend: 'nano_banana_agent',
        cols: 1,
        rows: 1,
      },
      {
        id: 'critter-backdrop-brook',
        label: 'Mushroom Hollow & Brook Backdrop',
        recipe: 'world_backdrop',
        url: '/assets/critterlink/brook-hollow-backdrop.jpg',
        backend: 'nano_banana_agent',
        cols: 1,
        rows: 1,
      },
      {
        id: 'critter-backdrop-blossom',
        label: 'Blossom Canopy & River Backdrop',
        recipe: 'world_backdrop',
        url: '/assets/critterlink/blossom-river-backdrop.jpg',
        backend: 'nano_banana_agent',
        cols: 1,
        rows: 1,
      },
      {
        id: 'critter-backdrop-lantern',
        label: 'Golden Lantern Grove Backdrop',
        recipe: 'world_backdrop',
        url: '/assets/critterlink/golden-lantern-backdrop.jpg',
        backend: 'nano_banana_agent',
        cols: 1,
        rows: 1,
      },
      {
        id: 'critter-hen-walk',
        label: 'Hazel the Mother Hen (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/critterlink/critter-hen-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stride_l', 'passing', 'stride_r', 'trot_bounce'],
      },
      {
        id: 'critter-fox-walk',
        label: 'Pip the Woodland Fox (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/critterlink/critter-fox-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
        expressions: ['stride_l', 'passing', 'stride_r', 'trot_bounce'],
      },
    ],
  },
  {
    id: 'vi-orbitlink',
    gameId: 'orbitlink',
    title: 'OrbitLink',
    tagline: 'Precision cosmic conduit mastery.',
    genre: 'Abstract Sci-Fi Circuit Puzzle',
    audience: 'Strategy & logic puzzle fans',
    artDirection: 'luminous_cosmic_3d',
    artDirectionLabel: 'Outline-Free Luminous Cosmic 3D',
    mood: 'Sleek, focused, high-tech, luminous calm',
    palette: {
      primary: '#2BE4FF',
      secondary: '#B24BF3',
      accent: '#FFB81C',
      background: '#070B1E',
      surface: '#101733',
      ink: '#F8FAFF',
    },
    materials: 'Glossy anodized sapphire glass, translucent plasma conduits, brushed titanium bevels, zero outlines',
    lighting: 'Studio cosmic top-left rim light with cyan/violet bounce and amber relay bloom',
    cameraAndScale: 'Planar 2.5D top-down with crisp tile elevation skirts',
    characterLanguage: 'Geometric energy nodes, teardrop beacon pins, crystalline relay cores',
    environmentLanguage: 'Deep sapphire, violet pulsar, emerald aurora, and solar gold nebulae',
    uiLanguage: 'Cosmic Sapphire frosted HUD capsules, DM Mono numeric readouts',
    consistencyRules: [
      'Maintain outline-free luminous bevel geometry',
      'Reserve amber strictly for par targets, hints, and the Relay core',
    ],
    avoidList: [
      'pastel woodland imagery',
      'cute cartoon faces',
      'thick black comic outlines',
      'flat low-contrast vector art',
      'text or watermarks',
    ],
    approvedAssets: [],
  },
  {
    id: 'vi-brickit',
    gameId: 'brickit',
    title: 'BrickIt',
    tagline: 'Shatter pixel-art citadels in musical combos.',
    genre: 'Arcade Brick Breaker',
    audience: 'All-ages quick-session arcade players',
    artDirection: 'pixel_crystal_arcade',
    artDirectionLabel: 'Luminous Pixel-Crystal Arcade',
    mood: 'Energetic, rhythmic, crunchy, nostalgic yet modern',
    palette: {
      primary: '#08BCEB',
      secondary: '#A855F7',
      accent: '#FFC21C',
      background: '#060A18',
      surface: '#0E1838',
      ink: '#F8FAFF',
    },
    materials: 'Translucent faceted arcade crystals, glossy bumper orbs, glowing laser glass bars',
    lighting: 'Crisp arcade rim glow, energetic combo flares, high foreground contrast',
    cameraAndScale: 'Clean orthographic front view tuned for fast projectile readability',
    characterLanguage: 'Iconic pixel-art bitmap silhouettes (hearts, cats, invaders, rockets, crowns)',
    environmentLanguage: 'Blueprint grid stage framed in dark sapphire glass',
    uiLanguage: 'Crisp monospace HUD pills, vibrant color-coded magic glyphs',
    consistencyRules: [
      'Every magic brick keeps an unmistakable silhouette and emblem',
      'High contrast between dark arena and luminous projectiles',
    ],
    avoidList: [
      'muddy low-contrast backgrounds',
      'photorealistic textures',
      'cluttered background noise behind bricks',
      'text or watermarks',
    ],
    approvedAssets: [],
  },
  {
    id: 'vi-cat-jump',
    gameId: 'cat-jump',
    title: 'Cat Jump',
    tagline: 'Bound across sliding sky bars to the rooftop summit.',
    genre: 'Precision Platformer',
    audience: 'Casual mobile & arcade fans',
    artDirection: 'cozy_storybook_2d',
    artDirectionLabel: 'Tactile Golden-Hour Stylized Sprite',
    mood: 'Playful, nimble, sunny, upbeat',
    palette: {
      primary: '#F97316',
      secondary: '#38BDF8',
      accent: '#FACC15',
      background: '#1E293B',
      surface: '#334155',
      ink: '#F8FAFC',
    },
    materials: 'Soft cel-shaded fur tufts, painted rooftop girders, breezy sky clouds',
    lighting: 'Warm sunset rim light with crisp readable jump silhouettes',
    cameraAndScale: 'Clean side-view 4×2 sprite grid with foot-anchor alignment',
    characterLanguage: 'Agile orange tabby hero wearing a bright cyan bandana, expressive squash-and-stretch poses',
    environmentLanguage: 'Sunlit skyline tower with sliding steel-and-neon platforms',
    uiLanguage: 'Clean rounded score pill with minimal distraction',
    consistencyRules: [
      'Keep identical cyan bandana and tabby stripe count across all 8 frames',
      'Align bottom foot anchor cleanly across idle/move/jump/fall frames',
    ],
    avoidList: [
      'dark horror tones',
      'heavy motion blur',
      'inconsistent proportions across frames',
      'text or watermarks',
    ],
    approvedAssets: [],
  },
  {
    id: 'vi-woodland-trail',
    gameId: 'woodland-trail',
    title: 'Woodland Trail',
    tagline: 'Bound across mossy cliffs, toadstools, and riverboats.',
    genre: 'Cozy Side-Scroller Puzzle-Platformer',
    audience: 'All ages, families & casual platformer fans',
    artDirection: 'stylized_3d_diorama',
    artDirectionLabel: 'Stylized 3D Miniature Woodland Side-Scroller',
    mood: 'Warm, sunlit, joyful, adventurous, tactile wonder',
    palette: {
      primary: '#6BBF7B',
      secondary: '#FF9E64',
      accent: '#FFD166',
      background: '#FFF7E8',
      surface: '#EBF7EE',
      ink: '#2F4838',
    },
    materials: 'Matte clay critters, warm pebbled earth cliffs, overhanging moss caps, carved cedar bridges',
    lighting: 'Diffused golden-hour daylight from top-left with gentle parallax horizon haze',
    cameraAndScale: 'Orthographic side-scroller with multi-layer parallax sky backdrops and crisp foreground silhouette contrast',
    characterLanguage: 'Shared Critterlink cast with 4-frame side walk cycles and ability poses',
    environmentLanguage: 'Modular mossy cliffs, timber plank bridges, spring toadstools, flowing rivers, wooden ferry docks',
    uiLanguage: 'Warm parchment HUD v2 pills, circular i/gear buttons, soft forest shadows',
    consistencyRules: [
      'Use painted 16:9 Critterlink backdrops strictly as far parallax sky layers',
      'Tile foreground cliffs with cohesive warm clay-pebble earth textures and grass overhang caps',
    ],
    avoidList: ['dark neon cyberpunk', 'black comic ink outlines', 'text or watermarks'],
    approvedAssets: [
      {
        id: 'wt-cliff-earth',
        label: 'Seamless Clay Earth & Pebble Cliff Texture',
        recipe: 'environment_tile',
        url: '/assets/woodland-trail/cliff-earth-tex.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-hen-walk',
        label: 'Hazel the Mother Hen (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/critterlink/critter-hen-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-fox-walk',
        label: 'Pip the Woodland Fox (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/critterlink/critter-fox-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-clover-walk',
        label: 'Clover the Meadow Bunny (4-frame hop cycle)',
        recipe: 'pose_strip',
        url: '/assets/woodland-trail/clover-bunny-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-barnaby-walk',
        label: 'Barnaby the Hedgehog (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/woodland-trail/barnaby-hedgehog-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-willow-walk',
        label: 'Willow the Climbing Squirrel (4-frame bound cycle)',
        recipe: 'pose_strip',
        url: '/assets/woodland-trail/willow-squirrel-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-koko-walk',
        label: 'Koko the Climbing Monkey (4-frame bound cycle)',
        recipe: 'pose_strip',
        url: '/assets/woodland-trail/koko-monkey-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-koko-expressions',
        label: 'Koko the Climbing Monkey (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/woodland-trail/koko-monkey-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-mochi-walk',
        label: 'Mochi the Red Panda (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/woodland-trail/mochi-panda-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-mochi-expressions',
        label: 'Mochi the Red Panda (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/woodland-trail/mochi-panda-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-milo-walk',
        label: 'Milo the River Otter (4-frame walk cycle)',
        recipe: 'pose_strip',
        url: '/assets/woodland-trail/milo-otter-walk.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-milo-expressions',
        label: 'Milo the River Otter (4-frame expressions)',
        recipe: 'expression_strip',
        url: '/assets/woodland-trail/milo-otter-expressions.jpg',
        backend: 'nano_banana_agent',
        cols: 4,
        rows: 1,
      },
      {
        id: 'wt-biome-emerald-waterfall',
        label: 'Emerald Waterfall Canyon Backdrop (16:9)',
        recipe: 'world_backdrop',
        url: '/assets/woodland-trail/emerald-waterfall-bg.webp',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-biome-ancient-banyan',
        label: 'Ancient Banyan Canopy Backdrop (16:9)',
        recipe: 'world_backdrop',
        url: '/assets/woodland-trail/ancient-banyan-canopy-bg.webp',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-biome-autumn-maple',
        label: 'Autumn Maple Gorge Backdrop (16:9)',
        recipe: 'world_backdrop',
        url: '/assets/woodland-trail/autumn-maple-gorge-bg.webp',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-biome-starlit-firefly',
        label: 'Starlit Firefly Glade Backdrop (16:9)',
        recipe: 'world_backdrop',
        url: '/assets/woodland-trail/starlit-firefly-glade-bg.webp',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-enemy-river-crab',
        label: 'Snappy River Crab Enemy',
        recipe: 'character_reference',
        url: '/assets/woodland-trail/enemy-river-crab.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-enemy-bramble-beetle',
        label: 'Bramble Beetle Enemy',
        recipe: 'character_reference',
        url: '/assets/woodland-trail/enemy-bramble-beetle.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-enemy-splash-frog',
        label: 'Splash River Frog Enemy',
        recipe: 'character_reference',
        url: '/assets/woodland-trail/enemy-splash-frog.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-enemy-dusk-bat',
        label: 'Dusk Bat Enemy',
        recipe: 'character_reference',
        url: '/assets/woodland-trail/enemy-dusk-bat.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-friend-baby-fawn',
        label: 'Baby Woodland Fawn Friend',
        recipe: 'character_reference',
        url: '/assets/woodland-trail/friend-baby-fawn.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
      {
        id: 'wt-friend-ducklings',
        label: 'Ducklings Nest Friend',
        recipe: 'character_reference',
        url: '/assets/woodland-trail/friend-ducklings.jpg',
        backend: 'local_comfyui',
        cols: 1,
        rows: 1,
      },
    ],
  },
];

export function listVisualIdentities(): readonly GameVisualIdentitySpec[] {
  return STUDIO_VISUAL_IDENTITIES;
}

export function getVisualIdentityByGameId(gameId: string): GameVisualIdentitySpec | undefined {
  const clean = (gameId || '').trim().toLowerCase();
  return STUDIO_VISUAL_IDENTITIES.find((v) => v.gameId === clean || v.id === clean);
}

/**
 * Compiles a structured, style-consistent asset prompt (plus negative prompt
 * and GTX 1080 Ti Pascal FP16 ComfyUI settings) from any GameVisualIdentitySpec
 * and reusable recipe.
 */
export function compileVisualAssetPrompt(opts: CompilePromptOptions): CompiledAssetPrompt {
  const recipeDef =
    VISUAL_ASSET_RECIPES.find((r) => r.kind === opts.recipe) ?? VISUAL_ASSET_RECIPES[2]!;
  const id = opts.identity;
  const frameCount =
    opts.recipe === 'expression_strip' ||
    opts.recipe === 'pose_strip' ||
    opts.recipe === 'fx_strip' ||
    opts.recipe === 'walk_directional_sheet' ||
    opts.recipe === 'tileset_modular_platformer'
      ? Math.max(2, Math.min(6, Math.round(opts.frameCount ?? recipeDef.defaultGrid.cols)))
      : 1;
  const frameRows =
    opts.recipe === 'walk_directional_sheet' || opts.recipe === 'tileset_modular_platformer'
      ? recipeDef.defaultGrid.rows
      : 1;
  const needsChroma = opts.chromaKeyBg ?? recipeDef.needsChromaKey;
  const cleanSubject = (opts.subject || 'main game asset').trim().slice(0, 260);
  const exprList =
    opts.expressions && opts.expressions.length > 0
      ? opts.expressions.slice(0, frameCount)
      : ['worried/stranded', 'peeking/hopeful', 'waving/excited', 'jumping/celebrating'].slice(
          0,
          frameCount,
        );

  const layoutParts: string[] = [];
  if (opts.recipe === 'expression_strip') {
    layoutParts.push(
      `Horizontal game character expression sprite sheet strip of ${frameCount} equal side-by-side poses left-to-right with generous clear spacing between every frame: ${exprList
        .map((e, i) => `frame ${i + 1} ${e}`)
        .join(', ')}.`,
    );
  } else if (opts.recipe === 'pose_strip') {
    layoutParts.push(
      `Horizontal game sprite animation strip of ${frameCount} distinct side-by-side poses left-to-right (idle, walk, jump, celebrate) with generous spacing between every frame.`,
    );
  } else if (opts.recipe === 'walk_directional_sheet') {
    layoutParts.push(
      '3-row by 4-column directional walk-cycle sprite sheet on one canvas with wide uniform blank spacing between every row and column: Row 1 (top) side three-quarter profile facing RIGHT (mirrored in-engine for Left) — contact left, passing, contact right, trot bounce; Row 2 (middle) walking UP/AWAY facing away from camera — 4 stride frames; Row 3 (bottom) walking DOWN/TOWARD camera — 4 stride frames. Identical character height, proportions, and accessory colors across all 12 frames.',
    );
  } else if (opts.recipe === 'tileset_modular_platformer') {
    layoutParts.push(
      'Orthographic 2D side-scroller modular platformer tileset arranged in a clean 4-column by 2-row grid with wide blank spacing between every tile (zero perspective tilt): Row 1 left-to-right — mossy grass top-left corner cap, mossy grass top-middle tile, mossy grass top-right corner cap, solid cliff earth fill block; Row 2 left-to-right — carved wooden plank bridge segment, bouncy red-spotted toadstool spring pad, calm teal water surface strip, wooden riverboat ferry dock pier. Cohesive stylized matte toy shading across all 8 tiles.',
    );
  } else if (opts.recipe === 'character_reference') {
    layoutParts.push(
      'Centered single full-body master character reference pose, crystal-clear silhouette, balanced front three-quarter view.',
    );
  } else if (opts.recipe === 'environment_tile') {
    layoutParts.push(
      'Single isolated game environment prop/tile centered cleanly in frame with soft complete silhouette and padding around all edges.',
    );
  } else if (opts.recipe === 'world_backdrop') {
    layoutParts.push(
      'Widescreen 16:9 game world backdrop placing detailed scenery around the outer frame and keeping the central 60% calm, open, and uncluttered for gameplay tiles.',
    );
  } else if (opts.recipe === 'fx_strip') {
    layoutParts.push(
      `Horizontal ${frameCount}-frame particle/effect animation strip progressing left-to-right from ignition to burst to gentle fade.`,
    );
  } else if (opts.recipe === 'ui_badge') {
    layoutParts.push('Centered tactile beveled 3D game icon/badge with generous margin and crisp silhouette.');
  } else {
    layoutParts.push(
      'Cohesive game visual identity mood board showing cohesive world, palette harmony, materials, and lighting direction.',
    );
  }

  const positiveParts = [
    ...layoutParts,
    `Subject: ${cleanSubject}.`,
    `Art direction: ${id.artDirectionLabel}.`,
    `Mood: ${id.mood}.`,
    `Palette: primary ${id.palette.primary}, secondary ${id.palette.secondary}, accent ${id.palette.accent}, background ${id.palette.background}.`,
    `Materials: ${id.materials}.`,
    `Lighting: ${id.lighting}.`,
    `Camera & scale: ${id.cameraAndScale}.`,
    opts.recipe === 'world_backdrop' || opts.recipe === 'tileset_modular_platformer'
      ? `Environment: ${id.environmentLanguage}.`
      : `Design language: ${id.characterLanguage}.`,
    opts.extraNotes?.trim() ? `Extra direction: ${opts.extraNotes.trim().slice(0, 200)}.` : '',
    needsChroma
      ? 'CRITICAL BACKGROUND: solid uniform flat pure magenta #FF00FF chroma-key background, zero shadows, zero ground plane, zero gradients, zero sparkles on the background.'
      : '',
  ].filter(Boolean);

  const negativeParts = [
    ...id.avoidList,
    'overlapping frames',
    'cut-off limbs',
    'blurry low resolution',
    'duplicate watermark',
    'signature',
  ];

  // Tuned specifically for NVIDIA GeForce GTX 1080 Ti (11 GB Pascal sm_61):
  // Legacy CUDA 12.6 portable ComfyUI + SD 1.5 FP16 + batch_size=1 — no BF16/FP8 flags!
  const sd15Size =
    opts.recipe === 'walk_directional_sheet'
      ? { width: 768, height: 576 }
      : opts.recipe === 'tileset_modular_platformer' ||
          opts.recipe === 'world_backdrop' ||
          opts.recipe === 'concept_board' ||
          opts.recipe === 'expression_strip' ||
          opts.recipe === 'pose_strip' ||
          opts.recipe === 'fx_strip'
        ? { width: 768, height: 512 }
        : { width: 512, height: 512 };

  const comfySettings: LocalGpuComfySettings = {
    targetGpu: 'NVIDIA GeForce GTX 1080 Ti (11 GB)',
    architecture: 'Pascal (sm_61)',
    comfyBuild: 'ComfyUI_windows_portable_nvidia_cu126 (Legacy CUDA 12.6 for Pascal sm_61)',
    modelFamily: 'sd15',
    batchSize: 1,
    vramBudgetGb: 11,
    precision: 'fp16',
    avoidFlags: ['--fp8', '--bf16', '--nvfp4'],
    recommendedCheckpoint:
      'dreamshaper_8.safetensors (SD 1.5 primary; revAnimated_v122 for characters; DreamShaperXL_Turbo experimental)',
    width: sd15Size.width,
    height: sd15Size.height,
    upscaleNote: 'Generate at SD 1.5 native size with batch_size=1, then 2x upscale & compress < 150 KB',
    sampler: 'dpmpp_2m_sde',
    scheduler: 'karras',
    steps: 24,
    cfg: 6.5,
  };

  return {
    gameId: id.gameId,
    identityTitle: id.title,
    recipe: opts.recipe,
    subject: cleanSubject,
    positivePrompt: positiveParts.join(' '),
    negativePrompt: Array.from(new Set(negativeParts)).join(', '),
    recommendedSize: { ...recipeDef.defaultSize },
    frameGrid: { cols: frameCount, rows: frameRows },
    chromaBackgroundHex: needsChroma ? '#FF00FF' : null,
    comfySettings,
  };
}
