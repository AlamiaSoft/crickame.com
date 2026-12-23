/**
 * GAMEPAD — Complete 15-Game Luminous 3D Isometric SVG Icon Collection
 *
 * Art-directed directly from GAMEPAD's marketing artwork:
 * - Zero thick black comic/emoji outlines
 * - True sculpted 3D isometric lighting, rim-lit glass/neon edges & SVG bloom filters
 * - Signature sweeping cyan → violet → molten-gold kinetic energy ribbons & star flares
 * - Subtle dark-indigo radial backdrop aura so every icon pops cleanly on Obsidian Dark,
 *   vibrant gradient game cards, and Daylight Paper surfaces at 26px–128px.
 */

export type GameIconId =
  | 'gridlock'
  | 'merge-rush'
  | 'daily-flip'
  | 'target-six'
  | 'word-ladder'
  | 'number-steps'
  | 'circuit-run'
  | 'courtyard-craft'
  | 'bhaabi'
  | 'rung'
  | 'cosmic-dash'
  | 'codebreak'
  | 'minefield'
  | 'brickit'
  | 'floodit'
  | 'galaxy-invaders'
  | 'kids-zone'
  | 'piano-safari'
  | 'melody-bubbles'
  | 'slice-balance'
  | 'snack-drop'
  | 'orbit-snap'
  | 'tiny-horde'
  | 'stack-crush'
  | 'flip-stick'
  | 'pocket-golf'
  | 'ricochet-shot'
  | 'carrom-strike'
  | 'turbo-ludo'
  | 'classic-ludo'
  | 'thumb-duel'
  | 'orbitlink'
  | 'critterlink'
  | 'woodland-trail'
  | 'prism-pulse'
  | 'ludo-arena'
  | 'hellfire-rider'
  | 'prism-break'
  | 'stack-snap'
  | 'ramp-runner'
  | 'ricochet-heist'
  | 'domino-spark'
  | 'solo-pocket'
  | 'ring-out'
  | 'pac-quest'
  | 'aqua-arcade'
  | 'eight-ball-legend'
  | 'rhythm-wrecking-ball'
  | 'element-sling'
  | 'ricochet-vault'
  | 'orbit-cannon'
  | 'cat-jump'
  | 'melashot'
  | 'splash-buster'
  | 'skyburst'
  | 'orbital-defense'
  | 'ricochet-sniper'
  | 'tower-toppler'
  | 'orbit-blaster'
  | 'magnet-slingshot'
  | 'dual-thumb-crossfire'
  | 'whistle-arrow'
  | 'prism-splitter'
  | 'portal-bankshot'
  | 'boomerang-shot'
  | 'blade-boomerang'
  | 'pinball-escalator'
  | 'sonar-sniper'
  | 'milo-boomerang-run';

export type GameIconStyle = 'studio-3d-svg' | 'material-flat';

export interface GameIconMeta {
  id: GameIconId;
  title: string;
  subtitle: string;
  cardGradient: string;
  motifId:
    | 'iso-cubes'
    | 'flip-tiles'
    | 'letter-steps'
    | 'circuit-traces'
    | 'fanned-cards'
    | 'orbital-rings'
    | 'hex-gems'
    | 'arcade-ribbons';
  hrefMatchers: readonly string[];
}

export const ALL_GAME_ICON_META: readonly GameIconMeta[] = [
  {
    id: 'gridlock',
    title: 'GridLock',
    subtitle: 'Luminous Isometric Board',
    cardGradient: 'linear-gradient(135deg, #4C8DFF, #1E3A8A)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/puzzles/gridlock', 'gridlock'],
  },
  {
    id: 'merge-rush',
    title: 'Merge Rush',
    subtitle: 'Fusing 3D Energy Cubes',
    cardGradient: 'linear-gradient(135deg, #34D399, #047857)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/puzzles/merge-rush', 'merge-rush'],
  },
  {
    id: 'daily-flip',
    title: 'Daily Flip',
    subtitle: 'Mid-Flip Holographic Tiles',
    cardGradient: 'linear-gradient(135deg, #FFC857, #D97706)',
    motifId: 'flip-tiles',
    hrefMatchers: ['/puzzles/daily-flip', 'daily-flip'],
  },
  {
    id: 'target-six',
    title: 'Target Six',
    subtitle: 'Orbital Bullseye Prism',
    cardGradient: 'linear-gradient(135deg, #60A5FA, #2563EB)',
    motifId: 'letter-steps',
    hrefMatchers: ['/puzzles/target-six', 'target-six'],
  },
  {
    id: 'word-ladder',
    title: 'Word Ladder',
    subtitle: 'Ascending Letter Prisms',
    cardGradient: 'linear-gradient(135deg, #A78BFA, #5B21B6)',
    motifId: 'letter-steps',
    hrefMatchers: ['/puzzles/word-ladder', 'word-ladder'],
  },
  {
    id: 'number-steps',
    title: 'Number Steps',
    subtitle: 'Crystal Staircase Steps',
    cardGradient: 'linear-gradient(135deg, #38BDF8, #0369A1)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/kids/number-steps', 'number-steps'],
  },
  {
    id: 'circuit-run',
    title: 'Circuit Run',
    subtitle: 'Neon Blueprint & Bolt',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #B45309)',
    motifId: 'circuit-traces',
    hrefMatchers: ['/puzzles/circuit-run', 'circuit-run'],
  },
  {
    id: 'courtyard-craft',
    title: 'Courtyard Craft',
    subtitle: 'Botanical Crystal Lotus',
    cardGradient: 'linear-gradient(135deg, #65A30D, #2F5D3A)',
    motifId: 'hex-gems',
    hrefMatchers: ['/puzzles/courtyard-craft', 'courtyard-craft'],
  },
  {
    id: 'bhaabi',
    title: 'Bhabi Thulla',
    subtitle: 'Holographic Ace & Swirl',
    cardGradient: 'linear-gradient(135deg, #FF5A5F, #9F1239)',
    motifId: 'fanned-cards',
    hrefMatchers: ['cards.gamepad.win', 'getaway.gamepad.win', '/cards/bhaabi', 'bhaabi'],
  },
  {
    id: 'rung',
    title: 'Rung (Court Piece)',
    subtitle: 'Royal Trump Crown & Cards',
    cardGradient: 'linear-gradient(135deg, #10B981, #064E3B)',
    motifId: 'fanned-cards',
    hrefMatchers: ['cards.gamepad.win/rung', '/cards/rung', 'rung'],
  },
  {
    id: 'cosmic-dash',
    title: 'Cosmic Dash',
    subtitle: 'Warp Starfighter Rocket',
    cardGradient: 'linear-gradient(135deg, #0284C7, #1E1B4B)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/cosmic-dash', 'cosmic-dash'],
  },
  {
    id: 'codebreak',
    title: 'CodeBreak',
    subtitle: 'Cipher Vault & Jewel Orbs',
    cardGradient: 'linear-gradient(135deg, #6366F1, #1E1B4B)',
    motifId: 'circuit-traces',
    hrefMatchers: ['/puzzles/codebreak', 'codebreak'],
  },
  {
    id: 'minefield',
    title: 'SweepIt',
    subtitle: 'Radar Tile & Crimson Flag',
    cardGradient: 'linear-gradient(135deg, #F43F5E, #4C0519)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/puzzles/sweepit', 'sweepit', '/puzzles/minefield', 'minefield'],
  },
  {
    id: 'brickit',
    title: 'BrickIt',
    subtitle: 'Neon Paddle & Plasma Bricks',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #1E3A8A)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/brickit', 'brickit'],
  },
  {
    id: 'floodit',
    title: 'FloodIt',
    subtitle: 'Chromatic Wave Mosaic',
    cardGradient: 'linear-gradient(135deg, #10B981, #4338CA)',
    motifId: 'flip-tiles',
    hrefMatchers: ['/puzzles/floodit', 'floodit'],
  },
  {
    id: 'galaxy-invaders',
    title: 'Galaxy Invaders',
    subtitle: 'Neon Swarm & Plasma Fighter',
    cardGradient: 'linear-gradient(135deg, #8B5CF6, #0F172A)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/galaxy-invaders', 'galaxy-invaders'],
  },
  {
    id: 'kids-zone',
    title: 'Kids Zone',
    subtitle: 'Luminous Orbital Star',
    cardGradient: 'linear-gradient(135deg, #FFA94D, #C2410C)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/kids"', '/kids'],
  },
  {
    id: 'piano-safari',
    title: 'Piano Safari',
    subtitle: 'Glowing 3D Keys & Note',
    cardGradient: 'linear-gradient(135deg, #EC4899, #6D28D9)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/piano', 'piano'],
  },
  {
    id: 'melody-bubbles',
    title: 'Melody Bubbles',
    subtitle: 'Iridescent Glass Spheres',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #7C3AED)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/bubbles', 'bubbles'],
  },
  {
    id: 'slice-balance',
    title: 'Slice & Balance',
    subtitle: 'Luminous Precision Blade',
    cardGradient: 'linear-gradient(135deg, #F43F5E, #881337)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/slice-balance', '/slice-balance'],
  },
  {
    id: 'snack-drop',
    title: 'Snack Drop',
    subtitle: 'Glossy Merge Orbs',
    cardGradient: 'linear-gradient(135deg, #FB923C, #9A3412)',
    motifId: 'hex-gems',
    hrefMatchers: ['/arcade/snack-drop', '/snack-drop'],
  },
  {
    id: 'orbit-snap',
    title: 'Orbit Snap',
    subtitle: 'Slingshot Orbital Ring',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #1E3A8A)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/orbit-snap', '/orbit-snap'],
  },
  {
    id: 'tiny-horde',
    title: 'Tiny Horde',
    subtitle: 'Survivor Starfighter',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #7C2D12)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/tiny-horde', '/tiny-horde'],
  },
  {
    id: 'stack-crush',
    title: 'Stack & Crush',
    subtitle: 'Isometric Prism Tower',
    cardGradient: 'linear-gradient(135deg, #6366F1, #312E81)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/stack-crush', '/stack-crush'],
  },
  {
    id: 'flip-stick',
    title: 'Flip & Stick',
    subtitle: 'Gravity Neon Runner',
    cardGradient: 'linear-gradient(135deg, #22D3EE, #0F766E)',
    motifId: 'circuit-traces',
    hrefMatchers: ['/arcade/flip-stick', '/flip-stick'],
  },
  {
    id: 'pocket-golf',
    title: 'Pocket Golf',
    subtitle: 'Neon Portal Trickshot',
    cardGradient: 'linear-gradient(135deg, #10B981, #064E3B)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/pocket-golf', '/pocket-golf'],
  },
  {
    id: 'ricochet-shot',
    title: 'Ricochet Shot',
    subtitle: 'Tactical Bank Laser',
    cardGradient: 'linear-gradient(135deg, #38BDF8, #312E81)',
    motifId: 'circuit-traces',
    hrefMatchers: ['/arcade/ricochet-shot', '/ricochet-shot'],
  },
  {
    id: 'carrom-strike',
    title: 'Carrom Strike',
    subtitle: 'Walnut Tabletop Striker',
    cardGradient: 'linear-gradient(135deg, #10B981, #064E3B)',
    motifId: 'hex-gems',
    hrefMatchers: ['/board/carrom-strike', '/arcade/carrom-strike', '/carrom-strike'],
  },
  {
    id: 'turbo-ludo',
    title: 'Turbo Ludo',
    subtitle: 'Neon 2-Pawn Sprint',
    cardGradient: 'linear-gradient(135deg, #22D3EE, #1E3A8A)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/board/turbo-ludo', '/arcade/turbo-ludo', '/turbo-ludo'],
  },
  {
    id: 'classic-ludo',
    title: 'Classic Ludo',
    subtitle: 'Heirloom 4-Color Board',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #78350F)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/board/classic-ludo', '/arcade/classic-ludo', '/classic-ludo'],
  },
  {
    id: 'thumb-duel',
    title: 'Thumb Duel',
    subtitle: 'Neon Reflex Showdown',
    cardGradient: 'linear-gradient(135deg, #22C55E, #0F172A)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/thumb-duel', '/thumb-duel'],
  },
  {
    id: 'orbitlink',
    title: 'Orbitlink',
    subtitle: 'Planar 2.5D Circuit Routing',
    cardGradient: 'linear-gradient(135deg, #2BE4FF, #FFB81C)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/puzzles/orbitlink', '/orbitlink'],
  },
  {
    id: 'critterlink',
    title: 'Critterlink',
    subtitle: 'Cozy Woodland Connection',
    cardGradient: 'linear-gradient(135deg, #7CB37A, #FFD166)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/puzzles/critterlink', '/critterlink'],
  },
  {
    id: 'woodland-trail',
    title: 'Woodland Trail',
    subtitle: 'Cozy Side-Scroller Platformer',
    cardGradient: 'linear-gradient(135deg, #6BBF7B, #FF9E64)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/woodland-trail', '/woodland-trail'],
  },
  {
    id: 'prism-pulse',
    title: 'Prism Pulse',
    subtitle: 'Optical Cascade Matrix',
    cardGradient: 'linear-gradient(135deg, #2BE4FF, #B24BF3)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/puzzles/prism-pulse', '/prism-pulse'],
  },
  {
    id: 'ludo-arena',
    title: 'Ludo Arena 3D',
    subtitle: '3D Isometric Classic & Turbo Ludo',
    cardGradient: 'linear-gradient(135deg, #2BE4FF, #B24BF3)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/board/ludo-arena', '/ludo-arena'],
  },
  {
    id: 'hellfire-rider',
    title: 'Hellfire Rider',
    subtitle: 'Blazing Chopper & Chain',
    cardGradient: 'linear-gradient(135deg, #F97316, #7F1D1D)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/hellfire-rider', '/hellfire-rider', 'hellfire'],
  },
  {
    id: 'prism-break',
    title: 'Prism Break 3D',
    subtitle: 'Crystal Polygon Slingshot',
    cardGradient: 'linear-gradient(135deg, #22D3EE, #4F46E5)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/prism-break', '/prism-break'],
  },
  {
    id: 'stack-snap',
    title: 'Stack Snap 3D',
    subtitle: 'Physics Tower Demolition',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #0EA5E9)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/stack-snap', '/stack-snap'],
  },
  {
    id: 'ramp-runner',
    title: 'Ramp Runner 3D',
    subtitle: 'Neon Stunt Supercar',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #A855F7)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/ramp-runner', '/ramp-runner'],
  },
  {
    id: 'ricochet-heist',
    title: 'Ricochet Heist 3D',
    subtitle: '1-Shot Bank-Shot Stealth',
    cardGradient: 'linear-gradient(135deg, #2BE4FF, #10B981)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/ricochet-heist', '/ricochet-heist'],
  },
  {
    id: 'domino-spark',
    title: 'Domino Spark 3D',
    subtitle: 'Musical Chain-Reaction Board',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #B45309)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/puzzles/domino-spark', '/domino-spark'],
  },
  {
    id: 'solo-pocket',
    title: 'Solo Pocket 3D',
    subtitle: '1-Vortex Trick-Shot Billiards',
    cardGradient: 'linear-gradient(135deg, #10B981, #065F46)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/solo-pocket', '/solo-pocket'],
  },
  {
    id: 'ring-out',
    title: 'Ring Out',
    subtitle: 'Polygon Arena Knockout',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #B91C1C)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/ring-out', '/ring-out'],
  },
  {
    id: 'pac-quest',
    title: 'Pac Quest',
    subtitle: 'Neon Maze Overdrive',
    cardGradient: 'linear-gradient(135deg, #FACC15, #2563EB)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/pac-quest', '/pac-quest'],
  },
  {
    id: 'aqua-arcade',
    title: 'Aqua Arcade',
    subtitle: 'Hydro Jet Pinball & Rings',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #1D4ED8)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/aqua-arcade', '/aqua-arcade'],
  },
  {
    id: 'eight-ball-legend',
    title: '8-Ball Legend 3D',
    subtitle: 'Trick-Shots, Golf & Table Editor',
    cardGradient: 'linear-gradient(135deg, #0D9488, #3B82F6)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/eight-ball-legend', '/eight-ball-legend', '/8-ball-legend'],
  },
  {
    id: 'rhythm-wrecking-ball',
    title: 'Rhythm Wrecking Ball',
    subtitle: 'Beat-Synced Conveyor Demolition',
    cardGradient: 'linear-gradient(135deg, #EC4899, #08BCEB)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/rhythm-wrecking-ball', '/rhythm-wrecking-ball'],
  },
  {
    id: 'element-sling',
    title: 'Element Sling',
    subtitle: 'Fire, Ice & Magnet Chain Demolition',
    cardGradient: 'linear-gradient(135deg, #F97316, #38BDF8)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/element-sling', '/element-sling'],
  },
  {
    id: 'ricochet-vault',
    title: 'Ricochet Vault',
    subtitle: 'Bank-Shot 1×→8× Growth Knockdown',
    cardGradient: 'linear-gradient(135deg, #2BE4FF, #8B5CF6)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/ricochet-vault', '/ricochet-vault'],
  },
  {
    id: 'orbit-cannon',
    title: 'Orbit Cannon 3D',
    subtitle: '360° 3D Tower Blaster & Laser',
    cardGradient: 'linear-gradient(135deg, #3B82F6, #F59E0B)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/orbit-cannon', '/orbit-cannon'],
  },
  {
    id: 'cat-jump',
    title: 'Cat Jump',
    subtitle: 'Tower Climber & Sliding Bars',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #06B6D4)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/cat-jump', '/cat-jump'],
  },
  {
    id: 'melashot',
    title: 'MelaShot',
    subtitle: 'Carnival Balloon Shooting Gallery',
    cardGradient: 'linear-gradient(135deg, #F97316, #9D174D)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/melashot', '/melashot'],
  },
  {
    id: 'splash-buster',
    title: 'Splash Buster 3D',
    subtitle: '3D Cannon & Rubber Ducks',
    cardGradient: 'linear-gradient(135deg, #0EA5E9, #1D4ED8)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/splash-buster', '/splash-buster'],
  },
  {
    id: 'skyburst',
    title: 'Skyburst',
    subtitle: 'Alpine Watchtower Turret',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #B45309)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/skyburst', '/skyburst'],
  },
  {
    id: 'orbital-defense',
    title: 'Orbital Defense',
    subtitle: 'Starfall Planetary Turret',
    cardGradient: 'linear-gradient(135deg, #38BDF8, #4338CA)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/orbital-defense', '/orbital-defense'],
  },
  {
    id: 'ricochet-sniper',
    title: 'Ricochet Sniper',
    subtitle: 'Laser Bank-Shot Puzzle',
    cardGradient: 'linear-gradient(135deg, #F43F5E, #881337)',
    motifId: 'circuit-traces',
    hrefMatchers: ['/arcade/ricochet-sniper', '/ricochet-sniper'],
  },
  {
    id: 'tower-toppler',
    title: 'Tower Toppler 3D',
    subtitle: 'Rotating Stack Demolition',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #0F766E)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/tower-toppler', '/tower-toppler'],
  },
  {
    id: 'orbit-blaster',
    title: 'Orbit Blaster',
    subtitle: 'Spinning Core Shooter',
    cardGradient: 'linear-gradient(135deg, #38BDF8, #1E3A8A)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/orbit-blaster', '/orbit-blaster'],
  },
  {
    id: 'magnet-slingshot',
    title: 'Magnet Slingshot',
    subtitle: 'Polarity Curve & Daily',
    cardGradient: 'linear-gradient(135deg, #3B82F6, #EC4899)',
    motifId: 'hex-gems',
    hrefMatchers: ['/arcade/magnet-slingshot', '/magnet-slingshot'],
  },
  {
    id: 'dual-thumb-crossfire',
    title: 'Dual-Thumb Crossfire',
    subtitle: 'Twin-Turret Rhythm Arcade',
    cardGradient: 'linear-gradient(135deg, #D946EF, #06B6D4)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/dual-thumb-crossfire', '/dual-thumb-crossfire', '/crossfire'],
  },
  {
    id: 'whistle-arrow',
    title: 'Whistle Arrow',
    subtitle: 'Mid-Flight Bend & Overdrive',
    cardGradient: 'linear-gradient(135deg, #F43F5E, #F59E0B)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/whistle-arrow', '/whistle-arrow'],
  },
  {
    id: 'prism-splitter',
    title: 'Prism Splitter',
    subtitle: 'RGB Crystal Laser Split',
    cardGradient: 'linear-gradient(135deg, #8B5CF6, #06B6D4)',
    motifId: 'hex-gems',
    hrefMatchers: ['/arcade/prism-splitter', '/prism-splitter'],
  },
  {
    id: 'portal-bankshot',
    title: 'Portal Bankshot',
    subtitle: 'Live Wormhole Portal Gun',
    cardGradient: 'linear-gradient(135deg, #06B6D4, #F97316)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/portal-bankshot', '/portal-bankshot'],
  },
  {
    id: 'boomerang-shot',
    title: 'Boomerang Shot',
    subtitle: 'Curved Return-Sweep Shot',
    cardGradient: 'linear-gradient(135deg, #F59E0B, #B45309)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/boomerang-shot', '/boomerang-shot'],
  },
  {
    id: 'blade-boomerang',
    title: 'Blade Boomerang',
    subtitle: 'Split & Shred Barricades',
    cardGradient: 'linear-gradient(135deg, #FB7185, #475569)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/blade-boomerang', '/blade-boomerang'],
  },
  {
    id: 'pinball-escalator',
    title: 'Pinball Escalator',
    subtitle: 'Bumper Power Charge Shot',
    cardGradient: 'linear-gradient(135deg, #EC4899, #F59E0B)',
    motifId: 'iso-cubes',
    hrefMatchers: ['/arcade/pinball-escalator', '/pinball-escalator'],
  },
  {
    id: 'sonar-sniper',
    title: 'Sonar Sniper',
    subtitle: 'Stealth Radar Ping Shot',
    cardGradient: 'linear-gradient(135deg, #10B981, #0F172A)',
    motifId: 'orbital-rings',
    hrefMatchers: ['/arcade/sonar-sniper', '/sonar-sniper'],
  },
  {
    id: 'milo-boomerang-run',
    title: "Milo's Boomerang Run",
    subtitle: '2.5D Pogo & Zip Platformer',
    cardGradient: 'linear-gradient(135deg, #FBBF24, #0EA5E9)',
    motifId: 'arcade-ribbons',
    hrefMatchers: ['/arcade/milo-boomerang-run', '/milo-boomerang-run'],
  },
] as const;

export const FLAGSHIP_GAME_ICON_META = ALL_GAME_ICON_META;

export function encodeGameIconDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  return `data:image/svg+xml,${encodeURIComponent(compact)}`;
}

// Shared luminous isometric 3D cube primitive (zero black outlines)
function isoCube(
  cx: number,
  cy: number,
  w: number,
  d: number,
  h: number,
  t: string,
  l: string,
  r: string,
  e: string
): string {
  return `<polygon points="${cx - w},${cy} ${cx},${cy + d} ${cx},${cy + d + h} ${cx - w},${cy + h}" fill="${l}"/><polygon points="${cx + w},${cy} ${cx},${cy + d} ${cx},${cy + d + h} ${cx + w},${cy + h}" fill="${r}"/><polygon points="${cx},${cy - d} ${cx + w},${cy} ${cx},${cy + d} ${cx - w},${cy}" fill="${t}"/><polyline points="${cx - w},${cy} ${cx},${cy + d} ${cx + w},${cy}" fill="none" stroke="${e}" stroke-opacity=".9" stroke-width="1.2" stroke-linejoin="round"/><line x1="${cx}" y1="${cy + d}" x2="${cx}" y2="${cy + d + h}" stroke="${e}" stroke-opacity=".48" stroke-width=".95"/><polyline points="${cx - w},${cy} ${cx},${cy - d} ${cx + w},${cy}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".95" stroke-linejoin="round"/>`;
}

// Shared SVG filter + backdrop aura block (unique prefix `p` avoids ID collision if inlined)
function studioDefs(p: string): string {
  return `
    <filter id="${p}B" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${p}S" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="${p}Bg" cx="50%" cy="54%" r="48%"><stop offset="0%" stop-color="#09102A" stop-opacity=".76"/><stop offset="60%" stop-color="#1A1744" stop-opacity=".44"/><stop offset="100%" stop-color="#09102A" stop-opacity="0"/></radialGradient>
    <linearGradient id="${p}St" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="45%" stop-color="#FDE047"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>`;
}

// Shared 4-point star flare primitive
function star4(cx: number, cy: number, r: number, fill: string): string {
  const ir = (r * 0.28).toFixed(1);
  return `<path d="M${cx} ${cy - r}L${cx + Number(ir)} ${cy - Number(ir)}L${cx + r} ${cy}L${cx + Number(ir)} ${cy + Number(ir)}L${cx} ${cy + r}L${cx - Number(ir)} ${cy + Number(ir)}L${cx - r} ${cy}L${cx - Number(ir)} ${cy - Number(ir)}Z" fill="${fill}"/>`;
}

/** 1. GridLock — Luminous Isometric 3×3 Board with Hovering Locking Cyan Cube */
function buildGridLockIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('gl')}
    <linearGradient id="glR" x1="0%" y1="40%" x2="100%" y2="60%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="48%" stop-color="#4F8DFF"/><stop offset="100%" stop-color="#E879F9"/></linearGradient>
    <linearGradient id="glSL" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#19D8FF"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="glSR" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#A855F7"/><stop offset="100%" stop-color="#31105E"/></linearGradient>
    <linearGradient id="glD" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#172554"/><stop offset="55%" stop-color="#0C132E"/><stop offset="100%" stop-color="#1D1247"/></linearGradient>
    <linearGradient id="cCT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#B8FAFF"/><stop offset="100%" stop-color="#22D3EE"/></linearGradient>
    <linearGradient id="cCL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>
    <linearGradient id="cCR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="cMT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F7B3FF"/><stop offset="100%" stop-color="#C026D3"/></linearGradient>
    <linearGradient id="cML" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#A855F7"/><stop offset="100%" stop-color="#581C87"/></linearGradient>
    <linearGradient id="cMR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#7E22CE"/><stop offset="100%" stop-color="#3B0764"/></linearGradient>
    <linearGradient id="cGT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF7B2"/><stop offset="100%" stop-color="#FBBF24"/></linearGradient>
    <linearGradient id="cGL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
    <linearGradient id="cGR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#EA580C"/><stop offset="100%" stop-color="#7C2D12"/></linearGradient>
    <linearGradient id="cBT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#93C5FD"/><stop offset="100%" stop-color="#3B82F6"/></linearGradient>
    <linearGradient id="cBL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="cBR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#1D4ED8"/><stop offset="100%" stop-color="#172554"/></linearGradient>
    <linearGradient id="glBm" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#38F2FF" stop-opacity=".75"/><stop offset="65%" stop-color="#38BDF8" stop-opacity=".22"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></linearGradient>
    <linearGradient id="glSB" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="52%" stop-color="#6366F1"/><stop offset="100%" stop-color="#D946EF"/></linearGradient>
    <linearGradient id="glSF" x1="0%" y1="60%" x2="100%" y2="20%"><stop offset="0%" stop-color="#22F2FF" stop-opacity=".95"/><stop offset="48%" stop-color="#A855F7" stop-opacity=".96"/><stop offset="100%" stop-color="#FFC83D"/></linearGradient>
  </defs>
  <circle cx="64" cy="67" r="53" fill="url(#glBg)"/>
  <path d="M16 74C12 36 42 14 78 20 98 23 112 37 112 54 106 39 92 29 73 27 43 24 21 44 23 74Z" fill="url(#glSB)" opacity=".84" filter="url(#glB)"/>
  <polygon points="64,52 114,80 64,108 14,80" fill="#04081A" fill-opacity=".62" filter="url(#glS)"/>
  <polygon points="15,74 64,102 64,111 15,83" fill="url(#glSL)"/><polygon points="113,74 64,102 64,111 113,83" fill="url(#glSR)"/>
  <polygon points="64,46 113,74 64,102 15,74" fill="url(#glD)"/>
  <polygon points="64,46 113,74 64,102 15,74" fill="none" stroke="url(#glR)" stroke-width="2.7" stroke-linejoin="round" filter="url(#glB)"/>
  <g stroke="#38BDF8" stroke-opacity=".34" stroke-width="1.15"><line x1="49.5" y1="57.7" x2="93" y2="82.2"/><line x1="35" y1="65.8" x2="78.5" y2="90.3"/><line x1="78.5" y1="57.7" x2="35" y2="82.2"/><line x1="93" y1="65.8" x2="49.5" y2="90.3"/></g>
  <polygon points="64,63 77.5,70.6 64,78.2 50.5,70.6" fill="#22F2FF" fill-opacity=".32" stroke="#67E8F9" stroke-opacity=".88" stroke-width="1.1" filter="url(#glB)"/>
  ${isoCube(64, 53.5, 13.5, 7.6, 11.5, 'url(#cMT)', 'url(#cML)', 'url(#cMR)', '#F5D0FE')}
  ${isoCube(78.5, 61.7, 13.5, 7.6, 11.5, 'url(#cMT)', 'url(#cML)', 'url(#cMR)', '#F0ABFC')}
  ${isoCube(49.5, 61.7, 13.5, 7.6, 11.5, 'url(#cBT)', 'url(#cBL)', 'url(#cBR)', '#BFDBFE')}
  ${isoCube(35, 69.8, 13.5, 7.6, 11.5, 'url(#cCT)', 'url(#cCL)', 'url(#cCR)', '#CCFBF1')}
  ${isoCube(49.5, 78, 13.5, 7.6, 12.5, 'url(#cGT)', 'url(#cGL)', 'url(#cGR)', '#FEF08A')}
  ${isoCube(93, 69.8, 13.5, 7.6, 11.5, 'url(#cCT)', 'url(#cCL)', 'url(#cCR)', '#A5F3FC')}
  ${isoCube(64, 86, 13.5, 7.6, 12.5, 'url(#cGT)', 'url(#cGL)', 'url(#cGR)', '#FEF9C3')}
  <polygon points="50.5,39 77.5,39 77.5,70.6 64,78.2 50.5,70.6" fill="url(#glBm)"/>
  <g filter="url(#glB)">${isoCube(64, 34, 14.5, 8.2, 13.5, 'url(#cCT)', 'url(#cCL)', 'url(#cCR)', '#FFFFFF')}</g>
  <circle cx="64" cy="33.2" r="2.7" fill="#fff"/><path d="M62.6 34.4h2.8l-.5 2.8h-1.8Z" fill="#fff" fill-opacity=".92"/>
  <path d="M22 86C40 112 88 112 110 82 117 72 119 56 114 44 115 58 109 73 98 83 77 102 44 102 25 84Z" fill="url(#glSF)" filter="url(#glB)"/>
  <path d="M32 95C54 108 86 105 104 86" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.35" stroke-linecap="round"/>
  <g filter="url(#glB)">${star4(96, 26, 11, 'url(#glSt)')}</g>
  ${star4(26, 37, 6, '#7DD3FC')}
  <polygon points="109,38 115,43 107,46" fill="#E879F9" fill-opacity=".9"/>
  <polygon points="15,54 22,50 20,58" fill="#38F2FF" fill-opacity=".88"/>
  <circle cx="84" cy="19" r="1.8" fill="#FDE047"/><circle cx="106" cy="94" r="1.9" fill="#F472B6"/>
</svg>`;
}

/** 2. Merge Rush — Sculpted Emerald/Cyan/Gold Isometric Tiles Fusing Along Energy Wave */
function buildMergeRushIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('mr')}
    <linearGradient id="mrET" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#A7F3D0"/><stop offset="100%" stop-color="#10B981"/></linearGradient>
    <linearGradient id="mrEL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#059669"/><stop offset="100%" stop-color="#064E3B"/></linearGradient>
    <linearGradient id="mrER" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#047857"/><stop offset="100%" stop-color="#022C22"/></linearGradient>
    <linearGradient id="mrCT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#BAE6FD"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient>
    <linearGradient id="mrCL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="mrCR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0369A1"/><stop offset="100%" stop-color="#172554"/></linearGradient>
    <linearGradient id="mrGT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF9C4"/><stop offset="45%" stop-color="#FDE047"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
    <linearGradient id="mrGL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
    <linearGradient id="mrGR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#EA580C"/><stop offset="100%" stop-color="#7C2D12"/></linearGradient>
    <linearGradient id="mrMT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F5D0FE"/><stop offset="100%" stop-color="#C026D3"/></linearGradient>
    <linearGradient id="mrML" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#9333EA"/><stop offset="100%" stop-color="#4C1D95"/></linearGradient>
    <linearGradient id="mrMR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#7E22CE"/><stop offset="100%" stop-color="#3B0764"/></linearGradient>
    <linearGradient id="mrArc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#34D399" stop-opacity=".1"/><stop offset="45%" stop-color="#38F2FF"/><stop offset="80%" stop-color="#FDE047"/><stop offset="100%" stop-color="#F97316"/></linearGradient>
    <linearGradient id="mrRing" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#10B981"/><stop offset="50%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#FBBF24"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#mrBg)"/>
  <!-- Orbiting merge energy ribbon -->
  <path d="M18 82C16 44 48 16 90 22 104 24 114 34 114 48 106 34 94 28 78 27 46 25 24 48 26 82Z" fill="url(#mrRing)" opacity=".8" filter="url(#mrB)"/>
  <!-- Glowing kinetic merge comet trail curving bottom-left to top-right -->
  <path d="M22 92C44 92 64 78 86 46L96 54C74 88 50 104 20 98Z" fill="url(#mrArc)" filter="url(#mrB)"/>
  <!-- Lower-left Cyan "2" isometric tile sliding in -->
  ${isoCube(33, 73, 18, 10.5, 13, 'url(#mrCT)', 'url(#mrCL)', 'url(#mrCR)', '#BAE6FD')}
  <text x="33" y="76" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#082F49" transform="rotate(-14 33 73)">2</text>
  <!-- Upper-left Emerald "4" isometric tile sliding in -->
  ${isoCube(46, 44, 17, 9.8, 12.5, 'url(#mrET)', 'url(#mrEL)', 'url(#mrER)', '#A7F3D0')}
  <text x="46" y="47.2" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="10.5" fill="#022C22">4</text>
  <!-- Lower-right Magenta "8" tile -->
  ${isoCube(89, 75, 17, 9.8, 12.5, 'url(#mrMT)', 'url(#mrML)', 'url(#mrMR)', '#F5D0FE')}
  <text x="89" y="78" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="10.5" fill="#FFFFFF">8</text>
  <!-- Hero elevated radiant Gold "16" fused crystal cube -->
  <g filter="url(#mrB)">${isoCube(72, 48, 22, 12.6, 17, 'url(#mrGT)', 'url(#mrGL)', 'url(#mrGR)', '#FFFBEB')}</g>
  <text x="72" y="52.5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="13.5" fill="#451A03">16</text>
  <!-- Sweeping foreground gold-emerald ribbon -->
  <path d="M26 94C52 114 96 106 112 76 104 94 68 106 34 92Z" fill="url(#mrRing)" filter="url(#mrB)"/>
  <!-- Impact starbursts & shards -->
  <g filter="url(#mrB)">${star4(94, 24, 11, 'url(#mrSt)')}</g>
  ${star4(26, 46, 6.5, '#6EE7B7')}
  ${star4(58, 86, 5.5, '#FDE047')}
  <polygon points="107,46 114,42 111,51" fill="#FBBF24" fill-opacity=".9"/>
  <circle cx="22" cy="64" r="2" fill="#38BDF8"/><circle cx="104" cy="96" r="1.8" fill="#E879F9"/>
</svg>`;
}

/** 3. Daily Flip — Two Luminous 3D Holographic Tiles Mid-Flip with Energy Vortex */
function buildDailyFlipIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('df')}
    <linearGradient id="dfBack" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="52%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#4C1D95"/></linearGradient>
    <linearGradient id="dfFront" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF7B2"/><stop offset="48%" stop-color="#FFC83D"/><stop offset="100%" stop-color="#EA580C"/></linearGradient>
    <linearGradient id="dfEdgeB" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient>
    <linearGradient id="dfEdgeF" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#D97706"/><stop offset="100%" stop-color="#7C2D12"/></linearGradient>
    <linearGradient id="dfArc" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="50%" stop-color="#A855F7"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#dfBg)"/>
  <!-- Orbiting flip-motion ring behind cards -->
  <ellipse cx="64" cy="68" rx="48" ry="22" transform="rotate(-18 64 68)" fill="none" stroke="url(#dfArc)" stroke-width="3.2" stroke-dasharray="62 18" filter="url(#dfB)"/>
  <!-- Back-left Sapphire Tile (tilted away) -->
  <g transform="translate(22, 26) rotate(-14)">
    <rect x="4" y="6" width="44" height="58" rx="11" fill="url(#dfEdgeB)"/>
    <rect x="0" y="0" width="44" height="58" rx="11" fill="url(#dfBack)" stroke="#93C5FD" stroke-opacity=".85" stroke-width="1.4"/>
    <rect x="6" y="6" width="32" height="46" rx="7" fill="none" stroke="#E0F2FE" stroke-opacity=".42" stroke-width="1.2"/>
    <path d="M22 18L29 29L22 40L15 29Z" fill="#BAE6FD" fill-opacity=".85" filter="url(#dfB)"/>
  </g>
  <!-- Foreground-right Radiant Gold Revealed Tile (flipping forward) -->
  <g transform="translate(56, 30) rotate(11)" filter="url(#dfB)">
    <rect x="-4" y="6" width="48" height="62" rx="12" fill="url(#dfEdgeF)"/>
    <rect x="0" y="0" width="48" height="62" rx="12" fill="url(#dfFront)" stroke="#FFFBEB" stroke-opacity=".92" stroke-width="1.5"/>
    <path d="M4 4H44V26Q24 34 4 26Z" fill="#FFFFFF" fill-opacity=".28"/>
    ${star4(24, 31, 14, '#FFFFFF')}
  </g>
  <!-- Luminous directional flip-arrow ribbon sweeping underneath -->
  <path d="M24 94C46 112 88 108 106 84L98 81C83 99 50 102 31 89Z" fill="url(#dfArc)" filter="url(#dfB)"/>
  <polygon points="109,78 107,90 98,82" fill="#FDE047"/>
  <!-- Sparkles -->
  <g filter="url(#dfB)">${star4(26, 28, 8, '#7DD3FC')}</g>
  ${star4(104, 30, 7, 'url(#dfSt)')}
  <circle cx="102" cy="96" r="2" fill="#F472B6"/><circle cx="22" cy="76" r="1.8" fill="#38BDF8"/>
</svg>`;
}

/** 4. Target Six — 3D Concentric Luminous Bullseye Rings & Crystalline "6" Core */
function buildTargetSixIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ts')}
    <linearGradient id="tsOut" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="50%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#6D28D9"/></linearGradient>
    <linearGradient id="tsMid" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
    <linearGradient id="tsCore" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF7B2"/><stop offset="48%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#EA580C"/></linearGradient>
    <linearGradient id="tsBeam" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="50%" stop-color="#38F2FF"/><stop offset="100%" stop-color="#38F2FF" stop-opacity="0"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#tsBg)"/>
  <!-- Outer 3D tilted holographic bullseye disc -->
  <ellipse cx="62" cy="70" rx="45" ry="43" fill="#0B1330" filter="url(#tsS)"/>
  <circle cx="62" cy="66" r="44" fill="url(#tsMid)" stroke="url(#tsOut)" stroke-width="5.5" filter="url(#tsB)"/>
  <!-- Inner glowing target rings -->
  <circle cx="62" cy="66" r="32" fill="none" stroke="#38BDF8" stroke-opacity=".72" stroke-width="3.2"/>
  <circle cx="62" cy="66" r="22" fill="#172554" stroke="#E879F9" stroke-opacity=".85" stroke-width="2.2"/>
  <!-- Crosshair precision ticks -->
  <g stroke="#7DD3FC" stroke-opacity=".75" stroke-width="2" stroke-linecap="round">
    <line x1="62" y1="18" x2="62" y2="28"/><line x1="62" y1="104" x2="62" y2="114"/>
    <line x1="14" y1="66" x2="24" y2="66"/><line x1="100" y1="66" x2="110" y2="66"/>
  </g>
  <!-- Radiant 3D Gold Center Jewel with bold "6" -->
  <circle cx="62" cy="69" r="18" fill="#7C2D12"/>
  <circle cx="62" cy="66" r="18" fill="url(#tsCore)" stroke="#FFFBEB" stroke-opacity=".9" stroke-width="1.6" filter="url(#tsB)"/>
  <path d="M47 58A16 16 0 0 1 77 58Q62 66 47 58Z" fill="#FFFFFF" fill-opacity=".35"/>
  <text x="62" y="73.5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="22" fill="#2A1200">6</text>
  <!-- Kinetic neon arrow dart piercing from top-right -->
  <line x1="108" y1="20" x2="77" y2="51" stroke="url(#tsBeam)" stroke-width="4.5" stroke-linecap="round" filter="url(#tsB)"/>
  <polygon points="103,15 113,15 107,25 99,23" fill="#22F2FF"/>
  <polygon points="113,25 113,15 103,21 105,29" fill="#E879F9"/>
  <g filter="url(#tsB)">${star4(104, 88, 8.5, 'url(#tsSt)')}</g>
  ${star4(22, 30, 6.5, '#67E8F9')}
</svg>`;
}

/** 5. Word Ladder — Ascending Sculpted 3D Lilac/Cyan/Gold Letter Cubes on Spiral Glow */
function buildWordLadderIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('wl')}
    <linearGradient id="wlPT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F5D0FE"/><stop offset="100%" stop-color="#A855F7"/></linearGradient>
    <linearGradient id="wlPL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#7E22CE"/><stop offset="100%" stop-color="#3B0764"/></linearGradient>
    <linearGradient id="wlPR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#6B21A8"/><stop offset="100%" stop-color="#2E1065"/></linearGradient>
    <linearGradient id="wlCT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#BAE6FD"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient>
    <linearGradient id="wlCL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="wlCR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0369A1"/><stop offset="100%" stop-color="#172554"/></linearGradient>
    <linearGradient id="wlGT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF9C4"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
    <linearGradient id="wlGL" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#D97706"/><stop offset="100%" stop-color="#7C2D12"/></linearGradient>
    <linearGradient id="wlGR" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#B45309"/><stop offset="100%" stop-color="#451A03"/></linearGradient>
    <linearGradient id="wlRib" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#C084FC"/><stop offset="50%" stop-color="#38F2FF"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#wlBg)"/>
  <!-- Rising spiral mutation ribbon -->
  <path d="M24 102C52 108 98 94 102 64 105 42 84 24 58 22 80 28 94 44 92 64 89 88 52 98 28 95Z" fill="url(#wlRib)" opacity=".88" filter="url(#wlB)"/>
  <!-- Step 1 (Bottom-Left): Lilac "A" Tile -->
  ${isoCube(40, 82, 20, 11.5, 14, 'url(#wlPT)', 'url(#wlPL)', 'url(#wlPR)', '#F5D0FE')}
  <text x="40" y="85.8" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="13" fill="#2E1065">A</text>
  <!-- Step 2 (Center): Cyan "W" Tile -->
  ${isoCube(62, 58, 20, 11.5, 14, 'url(#wlCT)', 'url(#wlCL)', 'url(#wlCR)', '#E0F2FE')}
  <text x="62" y="61.8" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="12" fill="#082F49">W</text>
  <!-- Step 3 (Top-Right): Radiant Gold "Z" Tile -->
  <g filter="url(#wlB)">${isoCube(82, 34, 21, 12, 15, 'url(#wlGT)', 'url(#wlGL)', 'url(#wlGR)', '#FFFBEB')}</g>
  <text x="82" y="38" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="13" fill="#451A03">Z</text>
  <!-- Glowing upward mutation chevron connecting steps -->
  <path d="M24 58L42 34L48 40" fill="none" stroke="url(#wlRib)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" filter="url(#wlB)"/>
  <g filter="url(#wlB)">${star4(32, 30, 9, 'url(#wlSt)')}</g>
  ${star4(102, 82, 6.5, '#E879F9')}
  <circle cx="104" cy="48" r="2" fill="#38BDF8"/>
</svg>`;
}

/** 6. Number Steps — Sculpted 3D Ascending Crystal Staircase (1 → 2 → 3 → ★) */
function buildNumberStepsIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ns')}
    <linearGradient id="ns1T" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#93C5FD"/><stop offset="100%" stop-color="#2563EB"/></linearGradient>
    <linearGradient id="ns1L" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#1D4ED8"/><stop offset="100%" stop-color="#172554"/></linearGradient>
    <linearGradient id="ns2T" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#A5F8FF"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient>
    <linearGradient id="ns2L" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#0C4A6E"/></linearGradient>
    <linearGradient id="ns3T" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF7B2"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
    <linearGradient id="ns3L" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#D97706"/><stop offset="100%" stop-color="#7C2D12"/></linearGradient>
    <linearGradient id="nsArc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="55%" stop-color="#34D399"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#nsBg)"/>
  <!-- Rising glowing bounce arc over stairs -->
  <path d="M22 72Q40 44 58 54Q74 26 94 34" fill="none" stroke="url(#nsArc)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="6 5" filter="url(#nsB)"/>
  <!-- Pillar 1 (Shortest) -->
  ${isoCube(32, 76, 15, 8.8, 20, 'url(#ns1T)', 'url(#ns1L)', '#1E3A8A', '#BFDBFE')}
  <text x="32" y="79.5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11.5" fill="#EFF6FF">1</text>
  <!-- Pillar 2 (Medium) -->
  ${isoCube(62, 60, 16, 9.2, 34, 'url(#ns2T)', 'url(#ns2L)', '#0369A1', '#CCFBF1')}
  <text x="62" y="63.5" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="12" fill="#082F49">2</text>
  <!-- Pillar 3 (Tallest Hero Gold) -->
  <g filter="url(#nsB)">${isoCube(92, 42, 17, 9.8, 50, 'url(#ns3T)', 'url(#ns3L)', '#9A3412', '#FFFBEB')}</g>
  <text x="92" y="45.8" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="12.5" fill="#451A03">3</text>
  <!-- Radiant summit star above Pillar 3 -->
  <g filter="url(#nsB)">${star4(92, 22, 10, 'url(#nsSt)')}</g>
  <path d="M20 98C46 112 86 112 108 94 92 104 52 106 24 94Z" fill="url(#nsArc)" opacity=".85" filter="url(#nsB)"/>
  ${star4(26, 38, 6, '#7DD3FC')}
</svg>`;
}

/** 7. Circuit Run — Isometric Neon Blueprint Slab + Glowing Ember Bolt & Plasma Nodes */
function buildCircuitRunIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cr')}
    <linearGradient id="crDeck" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#060B18"/></linearGradient>
    <linearGradient id="crRim" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="50%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#FF8A4C"/></linearGradient>
    <linearGradient id="crBolt" x1="30%" y1="0%" x2="70%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="40%" stop-color="#FFC83D"/><stop offset="100%" stop-color="#FF5A1F"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#crBg)"/>
  <!-- Isometric blueprint silicon chassis -->
  <polygon points="15,72 64,100 64,108 15,80" fill="#0369A1"/>
  <polygon points="113,72 64,100 64,108 113,80" fill="#9A3412"/>
  <polygon points="64,44 113,72 64,100 15,72" fill="url(#crDeck)" stroke="url(#crRim)" stroke-width="2.6" stroke-linejoin="round" filter="url(#crB)"/>
  <!-- Glowing amber & cyan isometric circuit traces -->
  <polyline points="32,72 50,62 66,71 84,61 98,69" fill="none" stroke="#FF8A4C" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" filter="url(#crB)"/>
  <polyline points="44,82 64,71 78,79" fill="none" stroke="#38F2FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" filter="url(#crB)"/>
  <!-- Luminous numbered circuit nodes -->
  <circle cx="32" cy="72" r="5" fill="#090E22" stroke="#38F2FF" stroke-width="2.2" filter="url(#crB)"/>
  <circle cx="98" cy="69" r="5" fill="#090E22" stroke="#FF8A4C" stroke-width="2.2" filter="url(#crB)"/>
  <circle cx="44" cy="82" r="4" fill="#38F2FF"/>
  <!-- Sculpted floating 3D plasma lightning bolt rising above the circuit -->
  <g filter="url(#crB)">
    <polygon points="73,16 46,56 62,56 54,84 84,42 67,42" fill="url(#crBolt)" stroke="#FFFBEB" stroke-opacity=".85" stroke-width="1.2" stroke-linejoin="round"/>
  </g>
  <!-- Sweeping neon energy ring -->
  <path d="M22 44C34 22 68 14 96 26 74 20 42 26 26 48Z" fill="url(#crRim)" opacity=".8" filter="url(#crB)"/>
  <g filter="url(#crB)">${star4(98, 28, 8.5, 'url(#crSt)')}</g>
  ${star4(24, 42, 6, '#38F2FF')}
</svg>`;
}

/** 8. Courtyard Craft — Faceted Botanical Emerald Lotus & Golden Crystal Over Hex Tile */
function buildCourtyardCraftIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cc')}
    <linearGradient id="ccHex" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#34D399"/><stop offset="55%" stop-color="#15803D"/><stop offset="100%" stop-color="#14532D"/></linearGradient>
    <linearGradient id="ccLeafL" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#BEF264"/><stop offset="55%" stop-color="#22C55E"/><stop offset="100%" stop-color="#14532D"/></linearGradient>
    <linearGradient id="ccLeafR" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#6EE7B7"/><stop offset="55%" stop-color="#10B981"/><stop offset="100%" stop-color="#064E3B"/></linearGradient>
    <linearGradient id="ccGem" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="40%" stop-color="#FDE047"/><stop offset="100%" stop-color="#D97706"/></linearGradient>
    <linearGradient id="ccSwirl" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#4ADE80"/><stop offset="50%" stop-color="#A3E635"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#ccBg)"/>
  <!-- Sculpted isometric hexagonal garden stone platform -->
  <polygon points="22,74 43,92 85,92 106,74 106,83 85,101 43,101 22,83" fill="#064E3B"/>
  <polygon points="43,56 85,56 106,74 85,92 43,92 22,74" fill="#0C2A1E" stroke="url(#ccHex)" stroke-width="2.6" stroke-linejoin="round" filter="url(#ccB)"/>
  <!-- Layered faceted 3D emerald petals / leaves -->
  <path d="M64 78C40 76 24 60 22 40 42 40 58 54 64 78Z" fill="url(#ccLeafL)" stroke="#ECFCCB" stroke-opacity=".75" stroke-width="1.1"/>
  <path d="M64 78C88 76 104 60 106 40 86 40 70 54 64 78Z" fill="url(#ccLeafR)" stroke="#A7F3D0" stroke-opacity=".75" stroke-width="1.1"/>
  <path d="M64 76C48 60 48 34 64 18 80 34 80 60 64 76Z" fill="url(#ccLeafL)" stroke="#FFFFFF" stroke-opacity=".82" stroke-width="1.2" filter="url(#ccB)"/>
  <!-- Radiant faceted Golden Blossom Crystal in center -->
  <g filter="url(#ccB)">
    <polygon points="64,34 77,54 64,74 51,54" fill="url(#ccGem)" stroke="#FFFBEB" stroke-width="1.3"/>
    <polygon points="64,34 71,54 64,66 57,54" fill="#FFFFFF" fill-opacity=".42"/>
  </g>
  <!-- Sweeping botanical gold-lime ribbon -->
  <path d="M24 88C46 112 92 108 108 82 94 98 54 102 29 85Z" fill="url(#ccSwirl)" filter="url(#ccB)"/>
  <g filter="url(#ccB)">${star4(96, 26, 9, 'url(#ccSt)')}</g>
  ${star4(28, 28, 6, '#BEF264')}
  <circle cx="102" cy="64" r="2" fill="#FDE047"/>
</svg>`;
}

/** 9. Bhabi Thulla (Getaway) — Sculpted Floating Holographic Cards, Metallic Spade & Kinetic Swirl */
function buildBhaabiIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('bh')}
    <linearGradient id="bhSpL" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#CBD5E1"/></linearGradient>
    <linearGradient id="bhSpR" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
    <linearGradient id="bhCardL" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="bhCardR" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#881337"/></linearGradient>
    <linearGradient id="bhSw1" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="50%" stop-color="#A855F7"/><stop offset="100%" stop-color="#EC4899"/></linearGradient>
    <linearGradient id="bhSw2" x1="0%" y1="60%" x2="100%" y2="30%"><stop offset="0%" stop-color="#7C3AED"/><stop offset="52%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#bhBg)"/>
  <!-- Back sweeping neon cyan-violet-magenta vortex (matching Gaming_emblem_badges_set_optimized.webp) -->
  <path d="M20 76C14 38 44 16 84 24 102 28 114 44 112 64 106 46 92 34 74 32 44 28 24 48 27 76Z" fill="url(#bhSw1)" filter="url(#bhB)"/>
  <!-- Floating fanned translucent sapphire & ruby cards -->
  <g transform="translate(22, 34) rotate(-18)">
    <rect x="0" y="0" width="38" height="54" rx="8" fill="url(#bhCardL)" stroke="#BAE6FD" stroke-opacity=".85" stroke-width="1.3"/>
  </g>
  <g transform="translate(72, 32) rotate(18)">
    <rect x="0" y="0" width="38" height="54" rx="8" fill="url(#bhCardR)" stroke="#FECDD3" stroke-opacity=".85" stroke-width="1.3"/>
    <polygon points="19,17 26,27 19,37 12,27" fill="#FFF1F2" fill-opacity=".85"/>
  </g>
  <!-- Hero 3D Sculpted Dual-Tone Metallic Spade Emblem (split specular highlight + obsidian depth) -->
  <g filter="url(#bhB)">
    <path d="M64 31C64 31 39 53 39 67C39 76 46 82 54 82C58 82 61.5 80 63.5 77.5L57.5 91H70.5L64.5 77.5C66.5 80 70 82 74 82C82 82 89 76 89 67C89 53 64 31 64 31Z" fill="url(#bhSpR)" stroke="#E2E8F0" stroke-opacity=".75" stroke-width="1.4" stroke-linejoin="round"/>
    <!-- Left luminous platinum facet -->
    <path d="M64 31C64 31 39 53 39 67C39 76 46 82 54 82C58 82 61.5 80 63.5 77.5L57.5 91H64V31Z" fill="url(#bhSpL)"/>
  </g>
  <!-- Foreground golden-violet sweeping ribbon -->
  <path d="M22 86C44 114 96 110 112 72 102 94 64 104 30 85Z" fill="url(#bhSw2)" filter="url(#bhB)"/>
  <!-- Signature gleaming 5-point/4-point golden star crown above spade -->
  <g filter="url(#bhB)">
    <polygon points="64,12 68,21 78,22 70.5,28.5 72.5,38 64,33 55.5,38 57.5,28.5 50,22 60,21" fill="url(#bhSt)" stroke="#FFFBEB" stroke-width="1"/>
  </g>
  ${star4(98, 28, 6.5, '#FDE047')}
  ${star4(26, 30, 5.5, '#67E8F9')}
</svg>`;
}

/** 9b. Rung (Court Piece) — Royal Molten-Gold Trump Crown Over Fanned Emerald & Sapphire Holographic Cards */
function buildRungIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rg')}
    <linearGradient id="rgCardL" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#34D399"/><stop offset="100%" stop-color="#065F46"/></linearGradient>
    <linearGradient id="rgCardC" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F8FAFC"/><stop offset="65%" stop-color="#CBD5E1"/><stop offset="100%" stop-color="#64748B"/></linearGradient>
    <linearGradient id="rgCardR" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="rgCrownL" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
    <linearGradient id="rgCrownR" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#92400E"/></linearGradient>
    <linearGradient id="rgSw" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22E58B"/><stop offset="52%" stop-color="#08BCEB"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rgBg)"/>
  <!-- Sweeping emerald-cyan-gold kinetic ribbon -->
  <path d="M18 82C26 110 88 112 110 74 96 96 58 102 26 84Z" fill="url(#rgSw)" filter="url(#rgB)"/>
  <!-- Three fanned holographic trump cards -->
  <g transform="translate(20, 44) rotate(-18)">
    <rect x="0" y="0" width="36" height="50" rx="8" fill="url(#rgCardL)" stroke="#A7F3D0" stroke-opacity=".85" stroke-width="1.3"/>
    <path d="M18 16L24 25L18 34L12 25Z" fill="#ECFDF5" fill-opacity=".85"/>
  </g>
  <g transform="translate(74, 42) rotate(18)">
    <rect x="0" y="0" width="36" height="50" rx="8" fill="url(#rgCardR)" stroke="#BAE6FD" stroke-opacity=".85" stroke-width="1.3"/>
    <circle cx="18" cy="24" r="6" fill="#E0F2FE" fill-opacity=".85"/>
  </g>
  <g transform="translate(46, 38)">
    <rect x="0" y="0" width="36" height="52" rx="8" fill="url(#rgCardC)" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.4"/>
    <path d="M18 17C14 12 8 16 11 23C13 27 18 32 18 32C18 32 23 27 25 23C28 16 22 12 18 17Z" fill="#E11D48"/>
  </g>
  <!-- Sculpted 3D Royal Gold Trump Crown hovering above cards -->
  <g filter="url(#rgB)">
    <path d="M36 42L42 22L54 32L64 16L74 32L86 22L92 42Z" fill="url(#rgCrownR)" stroke="#FEF9C3" stroke-opacity=".85" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M36 42L42 22L54 32L64 16V42Z" fill="url(#rgCrownL)"/>
    <rect x="38" y="42" width="52" height="6" rx="3" fill="url(#rgCrownL)" stroke="#FEF9C3" stroke-opacity=".8" stroke-width="1"/>
  </g>
  ${star4(98, 26, 6.5, '#FDE047')}
  ${star4(26, 28, 5.5, '#34D399')}
</svg>`;
}

/** 10. Cosmic Dash — Sleek Sculpted 3D Metallic Starfighter Blasting Through Warp Ring */
function buildCosmicDashIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cd')}
    <linearGradient id="cdHullT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="55%" stop-color="#E2E8F0"/><stop offset="100%" stop-color="#64748B"/></linearGradient>
    <linearGradient id="cdWing" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="52%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#4C1D95"/></linearGradient>
    <linearGradient id="cdNose" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F472B6"/><stop offset="55%" stop-color="#E11D48"/><stop offset="100%" stop-color="#7F1D1D"/></linearGradient>
    <linearGradient id="cdGlass" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#CCFBF1"/><stop offset="50%" stop-color="#06B6D4"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="cdFire" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="35%" stop-color="#FDE047"/><stop offset="70%" stop-color="#F97316"/><stop offset="100%" stop-color="#E11D48" stop-opacity=".2"/></linearGradient>
    <linearGradient id="cdRing" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="50%" stop-color="#8B5CF6"/><stop offset="100%" stop-color="#F472B6"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#cdBg)"/>
  <!-- Back half of luminous warp gate ring -->
  <ellipse cx="64" cy="66" rx="46" ry="20" transform="rotate(-38 64 66)" fill="none" stroke="url(#cdRing)" stroke-width="3.6" opacity=".82" filter="url(#cdB)"/>
  <!-- Volumetric plasma exhaust trail -->
  <path d="M46 72C28 76 16 90 14 108 32 106 46 94 52 78Z" fill="url(#cdFire)" filter="url(#cdB)"/>
  <path d="M45 75C34 79 27 87 25 97 35 95 43 88 48 79Z" fill="#FFFBEB"/>
  <!-- Swept luminous neon delta wings -->
  <polygon points="48,44 20,52 30,68 54,62" fill="url(#cdWing)" stroke="#BAE6FD" stroke-opacity=".85" stroke-width="1.1"/>
  <polygon points="82,78 74,106 58,96 64,72" fill="url(#cdWing)" stroke="#BAE6FD" stroke-opacity=".85" stroke-width="1.1"/>
  <!-- Streamlined sculpted metallic hull -->
  <path d="M108 18C86 18 62 30 46 48L36 64L62 90L78 80C96 64 108 40 108 18Z" fill="url(#cdHullT)" stroke="#FFFFFF" stroke-opacity=".75" stroke-width="1.2" filter="url(#cdB)"/>
  <!-- Crimson-magenta nosecone -->
  <path d="M108 18C95 18 82 23 72 30L96 54C103 44 108 31 108 18Z" fill="url(#cdNose)" stroke="#FECDD3" stroke-opacity=".8" stroke-width="1.1"/>
  <!-- 3D shaded underbelly -->
  <path d="M52 80L62 90L78 80C90 69 99 56 104 42C94 55 82 67 68 75Z" fill="#1E293B" fill-opacity=".42"/>
  <!-- Glowing glass cockpit canopy -->
  <circle cx="69" cy="57" r="12" fill="url(#cdGlass)" stroke="#E0F2FE" stroke-width="2" filter="url(#cdB)"/>
  <path d="M62 55A8 8 0 0 1 71 49" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
  <!-- Starlight sparkles -->
  <g filter="url(#cdB)">${star4(30, 28, 9, 'url(#cdSt)')}</g>
  ${star4(98, 92, 7, '#67E8F9')}
  <polygon points="104,64 112,68 103,72" fill="#E879F9" fill-opacity=".9"/>
</svg>`;
}

/** 11. CodeBreak — Sculpted 3D Holographic Vault Prism & 4 Glowing Cipher Jewels */
function buildCodeBreakIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cb')}
    <linearGradient id="cbVault" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#334155"/><stop offset="50%" stop-color="#1E293B"/><stop offset="100%" stop-color="#090E22"/></linearGradient>
    <linearGradient id="cbRim" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="55%" stop-color="#818CF8"/><stop offset="100%" stop-color="#E879F9"/></linearGradient>
    <radialGradient id="cbOr1" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FECDD3"/><stop offset="55%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#881337"/></radialGradient>
    <radialGradient id="cbOr2" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="55%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#B45309"/></radialGradient>
    <radialGradient id="cbOr3" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#A7F3D0"/><stop offset="55%" stop-color="#10B981"/><stop offset="100%" stop-color="#064E3B"/></radialGradient>
    <radialGradient id="cbOr4" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#CFFAFE"/><stop offset="55%" stop-color="#06B6D4"/><stop offset="100%" stop-color="#1E3A8A"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#cbBg)"/>
  <!-- Outer holographic lock shackle -->
  <path d="M44 48V34A20 20 0 0 1 84 34V48" fill="none" stroke="url(#cbRim)" stroke-width="7" stroke-linecap="round" filter="url(#cbB)"/>
  <path d="M44 48V34A20 20 0 0 1 84 34V48" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
  <!-- Sculpted chamfered 3D vault prism body -->
  <path d="M32 48H96L106 58V94L96 104H32L22 94V58Z" fill="url(#cbVault)" stroke="url(#cbRim)" stroke-width="2.4" filter="url(#cbB)"/>
  <path d="M34 52H94L101 59V76H27V59Z" fill="#FFFFFF" fill-opacity=".07"/>
  <!-- 4 Luminous Jewel Cipher Orbs -->
  <g filter="url(#cbB)">
    <circle cx="38" cy="76" r="7.5" fill="url(#cbOr1)" stroke="#FFE4E6" stroke-width="1"/>
    <circle cx="55.3" cy="76" r="7.5" fill="url(#cbOr2)" stroke="#FEF9C3" stroke-width="1"/>
    <circle cx="72.7" cy="76" r="7.5" fill="url(#cbOr3)" stroke="#D1FAE5" stroke-width="1"/>
    <circle cx="90" cy="76" r="7.5" fill="url(#cbOr4)" stroke="#CFFAFE" stroke-width="1"/>
  </g>
  <!-- Scanning laser highlight bar -->
  <line x1="26" y1="90" x2="102" y2="90" stroke="#38F2FF" stroke-opacity=".75" stroke-width="2" stroke-dasharray="14 6" filter="url(#cbB)"/>
  <g filter="url(#cbB)">${star4(98, 28, 8.5, 'url(#cbSt)')}</g>
  ${star4(24, 38, 6, '#38F2FF')}
</svg>`;
}

/** 12. Minefield — Isometric Tactical Radar Tile + Glowing Crimson Pennant Flag */
function buildMinefieldIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('mf')}
    <linearGradient id="mfT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
    <linearGradient id="mfFlag" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FF7A8A"/><stop offset="50%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#9F1239"/></linearGradient>
    <linearGradient id="mfRim" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="55%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#FBBF24"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#mfBg)"/>
  <!-- Isometric tactical radar slab -->
  ${isoCube(64, 72, 46, 26, 11, 'url(#mfT)', '#1E293B', '#090E22', '#38BDF8')}
  <polygon points="64,46 110,72 64,98 18,72" fill="none" stroke="url(#mfRim)" stroke-width="2.4" stroke-linejoin="round" filter="url(#mfB)"/>
  <!-- Pulsing cyan/crimson concentric radar scan ellipses -->
  <ellipse cx="64" cy="72" rx="30" ry="16" fill="none" stroke="#38F2FF" stroke-opacity=".55" stroke-width="1.8" stroke-dasharray="10 6"/>
  <ellipse cx="64" cy="72" rx="16" ry="8.5" fill="#F43F5E" fill-opacity=".28" stroke="#FB7185" stroke-width="1.6" filter="url(#mfB)"/>
  <!-- Sculpted Glowing Metallic Flagpole + Luminous Crimson Pennant -->
  <line x1="56" y1="22" x2="56" y2="74" stroke="#E2E8F0" stroke-width="4" stroke-linecap="round"/>
  <g filter="url(#mfB)">
    <path d="M58 22L102 36L58 54Z" fill="url(#mfFlag)" stroke="#FFE4E6" stroke-opacity=".88" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M58 22L88 33L58 40Z" fill="#FFFFFF" fill-opacity=".22"/>
  </g>
  <circle cx="56" cy="21" r="4" fill="url(#mfSt)" filter="url(#mfB)"/>
  <!-- Subtle glowing mine-clue numerals on corners -->
  <text x="39" y="76" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#38F2FF">1</text>
  <text x="89" y="76" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="11" fill="#FDE047">2</text>
  <g filter="url(#mfB)">${star4(26, 34, 7.5, '#38F2FF')}</g>
  ${star4(100, 22, 6.5, 'url(#mfSt)')}
</svg>`;
}

/** 13. Kids Zone — Luminous Faceted Golden Star Emblem with Joyful Orbital Spheres */
function buildKidsZoneIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('kz')}
    <linearGradient id="kzStar" x1="30%" y1="0%" x2="70%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="35%" stop-color="#FDE047"/><stop offset="75%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#EA580C"/></linearGradient>
    <linearGradient id="kzSw1" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#kzBg)"/>
  <!-- Joyful swirling neon orbital rings (echoing Gaming_emblem_badges_set_optimized.webp) -->
  <ellipse cx="64" cy="68" rx="48" ry="20" transform="rotate(-24 64 68)" fill="none" stroke="url(#kzSw1)" stroke-width="4.2" filter="url(#kzB)"/>
  <ellipse cx="64" cy="68" rx="44" ry="18" transform="rotate(20 64 68)" fill="none" stroke="#38F2FF" stroke-opacity=".68" stroke-width="2.6"/>
  <!-- Sculpted 3D Faceted Radiant Golden Star -->
  <g filter="url(#kzB)">
    <polygon points="64,18 76.5,45 106,49 84.5,69.5 90,99 64,84.5 38,99 43.5,69.5 22,49 51.5,45" fill="url(#kzStar)" stroke="#FFFBEB" stroke-opacity=".88" stroke-width="1.5" stroke-linejoin="round"/>
    <!-- Top specular crystal facets -->
    <polygon points="64,18 70,56 51.5,45" fill="#FFFFFF" fill-opacity=".35"/>
    <polygon points="22,49 64,58 51.5,45" fill="#FFFFFF" fill-opacity=".24"/>
  </g>
  <!-- Friendly sparkling glowing eyes & joyful smile -->
  <circle cx="55" cy="59" r="4.2" fill="#1E1B4B"/><circle cx="53.6" cy="57.4" r="1.6" fill="#FFFFFF"/>
  <circle cx="73" cy="59" r="4.2" fill="#1E1B4B"/><circle cx="71.6" cy="57.4" r="1.6" fill="#FFFFFF"/>
  <path d="M56 68Q64 75 72 68" fill="none" stroke="#7C2D12" stroke-width="3" stroke-linecap="round"/>
  <!-- Orbiting glossy rainbow spheres -->
  <circle cx="22" cy="80" r="5.5" fill="#38F2FF" stroke="#E0F2FE" stroke-width="1.2" filter="url(#kzB)"/>
  <circle cx="105" cy="44" r="5" fill="#F472B6" stroke="#FCE7F3" stroke-width="1.2" filter="url(#kzB)"/>
  <circle cx="96" cy="92" r="4.5" fill="#A78BFA"/>
  <g filter="url(#kzB)">${star4(28, 28, 8, 'url(#kzSt)')}</g>
</svg>`;
}

/** 14. Piano Safari — Sculpted 3D Isometric Luminous Keys + Floating Golden Music Note */
function buildPianoSafariIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ps')}
    <linearGradient id="psKey" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#CBD5E1"/></linearGradient>
    <linearGradient id="psBlk" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#090E22"/></linearGradient>
    <linearGradient id="psGlow" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#psBg)"/>
  <!-- Rainbow soundwave energy ribbon -->
  <path d="M18 76C22 36 56 16 96 28 74 24 38 38 26 76Z" fill="url(#psGlow)" opacity=".82" filter="url(#psB)"/>
  <!-- Sculpted tilted 3D keyboard deck -->
  <g transform="translate(18, 52) rotate(-8)">
    <rect x="0" y="6" width="88" height="46" rx="11" fill="#1E1B4B" stroke="url(#psGlow)" stroke-width="2.2" filter="url(#psB)"/>
    <!-- 5 Glossy Ivory/Neon White Keys -->
    <rect x="5" y="10" width="14.5" height="36" rx="4" fill="url(#psKey)"/>
    <rect x="21" y="10" width="14.5" height="36" rx="4" fill="#A5F3FC" filter="url(#psB)"/>
    <rect x="37" y="10" width="14.5" height="36" rx="4" fill="url(#psKey)"/>
    <rect x="53" y="10" width="14.5" height="36" rx="4" fill="#FBCFE8" filter="url(#psB)"/>
    <rect x="69" y="10" width="14.5" height="36" rx="4" fill="url(#psKey)"/>
    <!-- Sculpted Ebony Sharp Keys -->
    <rect x="15" y="9" width="9.5" height="22" rx="3" fill="url(#psBlk)" stroke="#64748B" stroke-width=".8"/>
    <rect x="31" y="9" width="9.5" height="22" rx="3" fill="url(#psBlk)" stroke="#64748B" stroke-width=".8"/>
    <rect x="63" y="9" width="9.5" height="22" rx="3" fill="url(#psBlk)" stroke="#64748B" stroke-width=".8"/>
  </g>
  <!-- Floating radiant golden double eighth-note crystal -->
  <g filter="url(#psB)">
    <path d="M58 50V24L92 18V44" fill="none" stroke="url(#psSt)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="52" cy="51" rx="8" ry="6" transform="rotate(-18 52 51)" fill="url(#psSt)" stroke="#FFFBEB" stroke-width="1"/>
    <ellipse cx="86" cy="45" rx="8" ry="6" transform="rotate(-18 86 45)" fill="url(#psSt)" stroke="#FFFBEB" stroke-width="1"/>
  </g>
  <g filter="url(#psB)">${star4(28, 32, 7.5, '#38F2FF')}</g>
  ${star4(104, 78, 6.5, '#F472B6')}
</svg>`;
}

/** 15. Melody Bubbles — Cluster of 3 Iridescent Luminous 3D Glass Spheres & Musical Sparkle */
function buildMelodyBubblesIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('mb')}
    <radialGradient id="mbCyan" cx="32%" cy="28%" r="68%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity=".92"/><stop offset="28%" stop-color="#67E8F9" stop-opacity=".72"/><stop offset="72%" stop-color="#0284C7" stop-opacity=".45"/><stop offset="100%" stop-color="#38F2FF" stop-opacity=".95"/></radialGradient>
    <radialGradient id="mbPink" cx="32%" cy="28%" r="68%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity=".92"/><stop offset="28%" stop-color="#F9A8D4" stop-opacity=".72"/><stop offset="72%" stop-color="#A855F7" stop-opacity=".48"/><stop offset="100%" stop-color="#F472B6" stop-opacity=".95"/></radialGradient>
    <radialGradient id="mbGold" cx="32%" cy="28%" r="68%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity=".92"/><stop offset="28%" stop-color="#FEF08A" stop-opacity=".76"/><stop offset="72%" stop-color="#F59E0B" stop-opacity=".48"/><stop offset="100%" stop-color="#FDE047" stop-opacity=".95"/></radialGradient>
    <linearGradient id="mbArc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="50%" stop-color="#E879F9"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#mbBg)"/>
  <!-- Sweeping iridescent shimmer ring -->
  <path d="M22 92C44 114 96 106 108 70 96 94 56 102 28 88Z" fill="url(#mbArc)" opacity=".85" filter="url(#mbB)"/>
  <!-- Bubble 1 (Top-Right Magenta-Violet Glass Sphere) -->
  <g filter="url(#mbB)">
    <circle cx="84" cy="42" r="22" fill="url(#mbPink)" stroke="#F5D0FE" stroke-opacity=".85" stroke-width="1.5"/>
    <path d="M71 36A14 14 0 0 1 83 25" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
  </g>
  <!-- Bubble 2 (Bottom-Right Gold Glass Sphere) -->
  <g filter="url(#mbB)">
    <circle cx="82" cy="84" r="16" fill="url(#mbGold)" stroke="#FEF9C3" stroke-opacity=".85" stroke-width="1.4"/>
    <path d="M73 80A10 10 0 0 1 81 72" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
  </g>
  <!-- Bubble 3 (Hero Foreground Cyan Iridescent Glass Sphere) -->
  <g filter="url(#mbB)">
    <circle cx="48" cy="66" r="28" fill="url(#mbCyan)" stroke="#E0F2FE" stroke-opacity=".92" stroke-width="1.8"/>
    <path d="M31 58A18 18 0 0 1 47 43" fill="none" stroke="#FFFFFF" stroke-width="3.8" stroke-linecap="round"/>
    <circle cx="30" cy="66" r="2.6" fill="#FFFFFF" fill-opacity=".9"/>
    <!-- Subtle inner musical note floating inside hero bubble -->
    <path d="M51 74V56L61 53V69" fill="none" stroke="#FFFFFF" stroke-opacity=".92" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="48" cy="74" r="3.6" fill="#FFFFFF"/><circle cx="58" cy="70" r="3.6" fill="#FFFFFF"/>
  </g>
  <g filter="url(#mbB)">${star4(32, 26, 8.5, 'url(#mbSt)')}</g>
  ${star4(104, 62, 6, '#67E8F9')}
</svg>`;
}

/** 16. BrickIt — Sculpted 3D Neon Bricks, Blazing Plasma Orb & Beveled Energy Paddle */
function buildBrickItIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('bk')}
    <linearGradient id="bkPad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="45%" stop-color="#38F2FF"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>
    <linearGradient id="bkOrb" x1="25%" y1="20%" x2="80%" y2="85%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="35%" stop-color="#FDE047"/><stop offset="75%" stop-color="#F97316"/><stop offset="100%" stop-color="#E11D48"/></linearGradient>
    <linearGradient id="bkTrail" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#FDE047" stop-opacity=".95"/><stop offset="55%" stop-color="#38F2FF" stop-opacity=".55"/><stop offset="100%" stop-color="#38F2FF" stop-opacity="0"/></linearGradient>
    <linearGradient id="bkCyan" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#A5F3FC"/><stop offset="55%" stop-color="#06B6D4"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="bkGold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="45%" stop-color="#FFC83D"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
    <linearGradient id="bkRuby" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FECDD3"/><stop offset="50%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#881337"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#bkBg)"/>
  <!-- Sweeping neon kinetic arc -->
  <path d="M20 76C18 38 48 16 90 22 70 20 34 36 28 76Z" fill="url(#bkCyan)" opacity=".65" filter="url(#bkB)"/>
  <!-- Row of 3 beveled 3D glowing arcade bricks (center gold brick cracking under impact) -->
  <g filter="url(#bkB)">
    <rect x="20" y="28" width="26" height="15" rx="4.5" fill="url(#bkCyan)" stroke="#E0F2FE" stroke-opacity=".85" stroke-width="1.2"/>
    <rect x="51" y="24" width="26" height="15" rx="4.5" fill="url(#bkGold)" stroke="#FFFBEB" stroke-opacity=".92" stroke-width="1.3"/>
    <rect x="82" y="28" width="26" height="15" rx="4.5" fill="url(#bkRuby)" stroke="#FFE4E6" stroke-opacity=".85" stroke-width="1.2"/>
    <rect x="34" y="47" width="24" height="14" rx="4" fill="url(#bkRuby)" stroke="#FFE4E6" stroke-opacity=".8" stroke-width="1.1"/>
    <rect x="70" y="47" width="24" height="14" rx="4" fill="url(#bkCyan)" stroke="#E0F2FE" stroke-opacity=".8" stroke-width="1.1"/>
  </g>
  <!-- Shatter shards bursting off center brick -->
  <polygon points="48,18 54,15 52,22" fill="#FDE047"/>
  <polygon points="82,19 88,22 81,25" fill="#38F2FF"/>
  <!-- Plasma comet trail from paddle to orb -->
  <path d="M46 88L64 56L72 60L54 90Z" fill="url(#bkTrail)" filter="url(#bkB)"/>
  <!-- Blazing 3D Plasma Ball -->
  <g filter="url(#bkB)">
    <circle cx="64" cy="62" r="10.5" fill="url(#bkOrb)" stroke="#FFFBEB" stroke-width="1.4"/>
    <circle cx="60.5" cy="58.5" r="3" fill="#FFFFFF" fill-opacity=".9"/>
  </g>
  <!-- Sleek Sculpted 3D Beveled Energy Paddle -->
  <g filter="url(#bkB)">
    <rect x="26" y="88" width="76" height="15" rx="7.5" fill="#0F2557"/>
    <rect x="26" y="85" width="76" height="14" rx="7" fill="url(#bkPad)" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.3"/>
    <rect x="44" y="88.5" width="40" height="4" rx="2" fill="#FFFFFF" fill-opacity=".55"/>
  </g>
  <g filter="url(#bkB)">${star4(98, 22, 8, 'url(#bkSt)')}</g>
  ${star4(24, 62, 6, '#38F2FF')}
</svg>`;
}

/** 17. FloodIt — Sculpted 3D Chromatic Jewel Grid Under Flowing Luminous Wave */
function buildFloodItIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('fl')}
    <linearGradient id="flRed" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FCA5A5"/><stop offset="55%" stop-color="#EF4444"/><stop offset="100%" stop-color="#991B1B"/></linearGradient>
    <linearGradient id="flGold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="50%" stop-color="#FACC15"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
    <linearGradient id="flGreen" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#BBF7D0"/><stop offset="55%" stop-color="#22C55E"/><stop offset="100%" stop-color="#14532D"/></linearGradient>
    <linearGradient id="flCyan" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#CFFAFE"/><stop offset="55%" stop-color="#06B6D4"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="flViolet" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E9D5FF"/><stop offset="55%" stop-color="#A855F7"/><stop offset="100%" stop-color="#4C1D95"/></linearGradient>
    <linearGradient id="flWave" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="50%" stop-color="#A855F7"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#flBg)"/>
  <!-- Isometric 3D chromatic jewel cubes flooding diagonally -->
  ${isoCube(64, 34, 15, 8.6, 13, 'url(#flCyan)', '#0284C7', '#1E3A8A', '#CFFAFE')}
  ${isoCube(46, 44, 15, 8.6, 13, 'url(#flCyan)', '#0284C7', '#1E3A8A', '#CFFAFE')}
  ${isoCube(82, 44, 15, 8.6, 13, 'url(#flGold)', '#D97706', '#92400E', '#FEF9C3')}
  ${isoCube(28, 54, 15, 8.6, 13, 'url(#flCyan)', '#0284C7', '#1E3A8A', '#CFFAFE')}
  <g filter="url(#flB)">${isoCube(64, 54, 16, 9.2, 16, 'url(#flRed)', '#DC2626', '#7F1D1D', '#FEE2E2')}</g>
  ${isoCube(100, 54, 15, 8.6, 13, 'url(#flGreen)', '#16A34A', '#14532D', '#DCFCE7')}
  ${isoCube(46, 65, 15, 8.6, 13, 'url(#flViolet)', '#7C3AED', '#4C1D95', '#F3E8FF')}
  ${isoCube(82, 65, 15, 8.6, 13, 'url(#flGreen)', '#16A34A', '#14532D', '#DCFCE7')}
  ${isoCube(64, 76, 15, 8.6, 13, 'url(#flGold)', '#D97706', '#92400E', '#FEF9C3')}
  <!-- Luminous flowing flood ribbon wrapping the lower contour -->
  <path d="M20 82C42 110 92 110 110 78 96 98 54 102 26 80Z" fill="url(#flWave)" filter="url(#flB)"/>
  <g filter="url(#flB)">${star4(96, 26, 9, 'url(#flSt)')}</g>
  ${star4(28, 28, 6.5, '#67E8F9')}
</svg>`;
}

/** 18. Galaxy Invaders — Sculpted 3D Armored Neon Alien & Plasma Interceptor */
function buildGalaxyInvadersIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('gi')}
    <linearGradient id="giBody" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E9D5FF"/><stop offset="45%" stop-color="#9333EA"/><stop offset="100%" stop-color="#3B0764"/></linearGradient>
    <linearGradient id="giWing" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#67E8F9"/><stop offset="55%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="giEye" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="60%" stop-color="#34D399"/><stop offset="100%" stop-color="#059669"/></linearGradient>
    <linearGradient id="giShip" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="50%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>
    <linearGradient id="giArc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38F2FF"/><stop offset="50%" stop-color="#C084FC"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#giBg)"/>
  <!-- Sweeping orbital energy arc -->
  <path d="M18 78C38 108 92 108 110 74 96 96 48 100 24 76Z" fill="url(#giArc)" fill-opacity=".85" filter="url(#giB)"/>
  <!-- Sculpted 3D Neon Alien Invader (beveled depth + crisp glass sheen) -->
  <g filter="url(#giB)">
    <!-- Antennae -->
    <rect x="44" y="23" width="6" height="14" rx="3" transform="rotate(-18 47 30)" fill="url(#giWing)"/>
    <rect x="78" y="23" width="6" height="14" rx="3" transform="rotate(18 81 30)" fill="url(#giWing)"/>
    <circle cx="44" cy="23" r="4" fill="#67E8F9"/>
    <circle cx="84" cy="23" r="4" fill="#67E8F9"/>
    <!-- Lower 3D extrusion shadow -->
    <path d="M31 48C31 36 44 31 64 31S97 36 97 48V62C97 68 91 72 84 72H78L74 80H54L50 72H44C37 72 31 68 31 62Z" fill="#2E1065" transform="translate(0,4)"/>
    <!-- Sculpted invader carapace -->
    <path d="M31 48C31 36 44 31 64 31S97 36 97 48V62C97 68 91 72 84 72H78L74 80H54L50 72H44C37 72 31 68 31 62Z" fill="url(#giBody)" stroke="#F5D0FE" stroke-opacity=".8" stroke-width="1.3"/>
    <!-- Side wings -->
    <rect x="21" y="47" width="12" height="22" rx="5" fill="url(#giWing)" stroke="#E0F2FE" stroke-opacity=".75" stroke-width="1"/>
    <rect x="95" y="47" width="12" height="22" rx="5" fill="url(#giWing)" stroke="#E0F2FE" stroke-opacity=".75" stroke-width="1"/>
    <!-- Glowing emerald plasma eyes -->
    <rect x="44" y="46" width="13" height="11" rx="4" fill="url(#giEye)"/>
    <rect x="71" y="46" width="13" height="11" rx="4" fill="url(#giEye)"/>
    <circle cx="48" cy="49.5" r="2.2" fill="#FFFFFF"/>
    <circle cx="75" cy="49.5" r="2.2" fill="#FFFFFF"/>
  </g>
  <!-- Twin plasma laser bolts streaking up from player interceptor -->
  <g filter="url(#giB)">
    <rect x="52" y="76" width="4.5" height="14" rx="2.2" fill="#FDE047"/>
    <rect x="71.5" y="76" width="4.5" height="14" rx="2.2" fill="#FDE047"/>
    <!-- Sleek Starfighter nose at bottom -->
    <path d="M64 82L78 103L64 98L50 103Z" fill="url(#giShip)" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.2"/>
  </g>
  <g filter="url(#giB)">${star4(100, 26, 8.5, 'url(#giSt)')}</g>
  ${star4(25, 32, 6, '#38F2FF')}
</svg>`;
}

export function getGameIconSvg(id: GameIconId): string {
  switch (id) {
    case 'gridlock': return buildGridLockIconSvg();
    case 'merge-rush': return buildMergeRushIconSvg();
    case 'daily-flip': return buildDailyFlipIconSvg();
    case 'target-six': return buildTargetSixIconSvg();
    case 'word-ladder': return buildWordLadderIconSvg();
    case 'number-steps': return buildNumberStepsIconSvg();
    case 'circuit-run': return buildCircuitRunIconSvg();
    case 'courtyard-craft': return buildCourtyardCraftIconSvg();
    case 'bhaabi': return buildBhaabiIconSvg();
    case 'rung': return buildRungIconSvg();
    case 'cosmic-dash': return buildCosmicDashIconSvg();
    case 'codebreak': return buildCodeBreakIconSvg();
    case 'minefield': return buildMinefieldIconSvg();
    case 'brickit': return buildBrickItIconSvg();
    case 'floodit': return buildFloodItIconSvg();
    case 'galaxy-invaders': return buildGalaxyInvadersIconSvg();
    case 'kids-zone': return buildKidsZoneIconSvg();
    case 'piano-safari': return buildPianoSafariIconSvg();
    case 'melody-bubbles': return buildMelodyBubblesIconSvg();
    case 'slice-balance': return buildSliceBalanceIconSvg();
    case 'snack-drop': return buildSnackDropIconSvg();
    case 'orbit-snap': return buildOrbitSnapIconSvg();
    case 'tiny-horde': return buildTinyHordeIconSvg();
    case 'stack-crush': return buildStackCrushIconSvg();
    case 'flip-stick': return buildFlipStickIconSvg();
    case 'pocket-golf': return buildPocketGolfIconSvg();
    case 'ricochet-shot': return buildRicochetShotIconSvg();
    case 'carrom-strike': return buildCarromStrikeIconSvg();
    case 'turbo-ludo': return buildTurboLudoIconSvg();
    case 'classic-ludo': return buildClassicLudoIconSvg();
    case 'thumb-duel': return buildThumbDuelIconSvg();
    case 'orbitlink': return buildOrbitlinkIconSvg();
    case 'critterlink': return buildCritterlinkIconSvg();
    case 'woodland-trail': return buildWoodlandTrailIconSvg();
    case 'prism-pulse': return buildPrismPulseIconSvg();
    case 'ludo-arena': return buildLudoArenaIconSvg();
    case 'hellfire-rider': return buildHellfireRiderIconSvg();
    case 'prism-break': return buildPrismBreakIconSvg();
    case 'stack-snap': return buildStackSnapIconSvg();
    case 'ramp-runner': return buildRampRunnerIconSvg();
    case 'ricochet-heist': return buildRicochetHeistIconSvg();
    case 'domino-spark': return buildDominoSparkIconSvg();
    case 'solo-pocket': return buildSoloPocketIconSvg();
    case 'ring-out': return buildRingOutIconSvg();
    case 'pac-quest': return buildPacQuestIconSvg();
    case 'aqua-arcade': return buildAquaArcadeIconSvg();
    case 'eight-ball-legend': return buildEightBallLegendIconSvg();
    case 'rhythm-wrecking-ball': return buildRhythmWreckingBallIconSvg();
    case 'element-sling': return buildElementSlingIconSvg();
    case 'ricochet-vault': return buildRicochetVaultIconSvg();
    case 'orbit-cannon': return buildOrbitCannonIconSvg();
    case 'cat-jump': return buildCatJumpIconSvg();
    case 'melashot': return buildMelaShotIconSvg();
    case 'splash-buster': return buildSplashBusterIconSvg();
    case 'skyburst': return buildSkyburstIconSvg();
    case 'orbital-defense': return buildOrbitalDefenseIconSvg();
    case 'ricochet-sniper': return buildRicochetSniperIconSvg();
    case 'tower-toppler': return buildTowerTopplerIconSvg();
    case 'orbit-blaster': return buildOrbitBlasterIconSvg();
    case 'magnet-slingshot': return buildMagnetSlingshotIconSvg();
    case 'dual-thumb-crossfire': return buildCrossfireIconSvg();
    case 'whistle-arrow': return buildWhistleArrowIconSvg();
    case 'prism-splitter': return buildPrismSplitterIconSvg();
    case 'portal-bankshot': return buildPortalBankshotIconSvg();
    case 'boomerang-shot': return buildBoomerangShotIconSvg();
    case 'blade-boomerang': return buildBladeBoomerangIconSvg();
    case 'pinball-escalator': return buildPinballEscalatorIconSvg();
    case 'sonar-sniper': return buildSonarSniperIconSvg();
    case 'milo-boomerang-run': return buildMiloBoomerangRunIconSvg();
  }
}

function buildSliceBalanceIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sb')}
    <linearGradient id="sbG1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#9F1239"/></linearGradient>
    <linearGradient id="sbG2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#D97706"/></linearGradient>
    <linearGradient id="sbSl" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="100%" stop-color="#FFFFFF"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#sbBg)"/>
  <polygon points="28,44 62,24 58,64 26,74" fill="url(#sbG1)" stroke="#FECDD3" stroke-width="1.3"/>
  <polygon points="72,32 100,48 96,86 64,96" fill="url(#sbG2)" stroke="#FEF08A" stroke-width="1.3"/>
  <path d="M20 96L108 26" stroke="url(#sbSl)" stroke-width="4.5" stroke-linecap="round" filter="url(#sbB)"/>
  ${star4(94, 34, 7, '#67E8F9')}
  ${star4(32, 88, 5, '#FDE047')}
</svg>`;
}

function buildSnackDropIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sd')}
    <radialGradient id="sdO1" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#FDE047"/><stop offset="60%" stop-color="#F97316"/><stop offset="100%" stop-color="#9A3412"/></radialGradient>
    <radialGradient id="sdO2" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#FDA4AF"/><stop offset="60%" stop-color="#E11D48"/><stop offset="100%" stop-color="#881337"/></radialGradient>
    <radialGradient id="sdO3" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#6EE7B7"/><stop offset="60%" stop-color="#10B981"/><stop offset="100%" stop-color="#064E3B"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#sdBg)"/>
  <rect x="26" y="34" width="76" height="68" rx="16" fill="#0F172A" fill-opacity=".65" stroke="#38BDF8" stroke-opacity=".75" stroke-width="2"/>
  <circle cx="48" cy="78" r="18" fill="url(#sdO1)" stroke="#FEF08A" stroke-width="1.2"/>
  <circle cx="80" cy="80" r="15" fill="url(#sdO2)" stroke="#FECDD3" stroke-width="1.2"/>
  <circle cx="66" cy="52" r="13" fill="url(#sdO3)" stroke="#A7F3D0" stroke-width="1.2" filter="url(#sdB)"/>
  ${star4(92, 28, 6.5, '#FDE047')}
</svg>`;
}

function buildOrbitSnapIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('os')}
    <radialGradient id="osPl" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#67E8F9"/><stop offset="55%" stop-color="#0284C7"/><stop offset="100%" stop-color="#1E3A8A"/></radialGradient>
    <linearGradient id="osTr" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#osBg)"/>
  <ellipse cx="64" cy="66" rx="42" ry="20" transform="rotate(-24 64 66)" fill="none" stroke="url(#osTr)" stroke-width="3" stroke-dasharray="10 5" filter="url(#osB)"/>
  <circle cx="64" cy="66" r="20" fill="url(#osPl)" stroke="#BAE6FD" stroke-width="1.4" filter="url(#osB)"/>
  <circle cx="96" cy="48" r="8" fill="#FDE047" stroke="#FFFFFF" stroke-width="1.4" filter="url(#osB)"/>
  ${star4(30, 34, 6, '#67E8F9')}
</svg>`;
}

function buildTinyHordeIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('th')}
    <linearGradient id="thSh" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#9A3412"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#thBg)"/>
  <circle cx="34" cy="42" r="7" fill="#FB7185" filter="url(#thB)"/>
  <circle cx="96" cy="44" r="7" fill="#FB7185" filter="url(#thB)"/>
  <circle cx="90" cy="88" r="6" fill="#34D399" filter="url(#thB)"/>
  <polygon points="64,26 88,82 64,70 40,82" fill="url(#thSh)" stroke="#FEF9C3" stroke-width="1.5" stroke-linejoin="round" filter="url(#thB)"/>
  ${star4(32, 86, 6, '#38BDF8')}
</svg>`;
}

function buildStackCrushIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sc')}
    <linearGradient id="sc1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#818CF8"/><stop offset="100%" stop-color="#3730A3"/></linearGradient>
    <linearGradient id="sc2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>
    <linearGradient id="sc3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#D97706"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#scBg)"/>
  <polygon points="64,102 26,84 64,66 102,84" fill="url(#sc1)" stroke="#C7D2FE" stroke-width="1.2"/>
  <polygon points="64,82 30,66 64,50 98,66" fill="url(#sc2)" stroke="#BAE6FD" stroke-width="1.2"/>
  <polygon points="64,62 34,48 64,34 94,48" fill="url(#sc3)" stroke="#FEF9C3" stroke-width="1.4" filter="url(#scB)"/>
  ${star4(94, 30, 6.5, '#FDE047')}
</svg>`;
}

function buildFlipStickIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('fs')}
    <linearGradient id="fsR" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#fsBg)"/>
  <rect x="20" y="32" width="88" height="6" rx="3" fill="#38BDF8" fill-opacity=".85"/>
  <rect x="20" y="92" width="88" height="6" rx="3" fill="#22E58B" fill-opacity=".85"/>
  <path d="M40 86C52 64 76 64 88 42" fill="none" stroke="#FDE047" stroke-width="3.5" stroke-dasharray="6 4" filter="url(#fsB)"/>
  <rect x="52" y="54" width="24" height="24" rx="7" transform="rotate(14 64 66)" fill="url(#fsR)" stroke="#E0F2FE" stroke-width="1.5" filter="url(#fsB)"/>
  ${star4(92, 46, 6, '#FDE047')}
</svg>`;
}

function buildPocketGolfIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('pg')}
    <linearGradient id="pgT" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#34D399"/><stop offset="100%" stop-color="#065F46"/></linearGradient>
    <radialGradient id="pgBl" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#94A3B8"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#pgBg)"/>
  <ellipse cx="64" cy="84" rx="40" ry="18" fill="url(#pgT)" stroke="#A7F3D0" stroke-width="1.3"/>
  <ellipse cx="78" cy="82" rx="9" ry="4.5" fill="#020617"/>
  <line x1="78" y1="82" x2="78" y2="30" stroke="#F8FAFC" stroke-width="2.5" stroke-linecap="round"/>
  <polygon points="78,30 104,40 78,50" fill="#FB7185" stroke="#FECDD3" stroke-width="1.1" filter="url(#pgB)"/>
  <circle cx="44" cy="76" r="10" fill="url(#pgBl)" stroke="#FFFFFF" stroke-width="1.3" filter="url(#pgB)"/>
  ${star4(34, 38, 6, '#34D399')}
</svg>`;
}

function buildRicochetShotIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rs')}
    <linearGradient id="rsPlate" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
    <linearGradient id="rsLaser" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="55%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#A855F7"/></linearGradient>
    <radialGradient id="rsOrb" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FECDD3"/><stop offset="55%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#881337"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rsBg)"/>
  <rect x="24" y="24" width="22" height="10" rx="4" transform="rotate(-24 35 29)" fill="url(#rsPlate)" stroke="#94A3B8" stroke-width="1.2"/>
  <rect x="82" y="48" width="12" height="28" rx="4" fill="url(#rsPlate)" stroke="#94A3B8" stroke-width="1.2"/>
  <polyline points="34,94 34,34 86,58 58,86" fill="none" stroke="url(#rsLaser)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#rsB)"/>
  <polyline points="34,94 34,34 86,58 58,86" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="34" cy="94" r="7" fill="#38F2FF" stroke="#E0F2FE" stroke-width="1.2" filter="url(#rsB)"/>
  <circle cx="58" cy="86" r="10.5" fill="url(#rsOrb)" stroke="#FFE4E6" stroke-width="1.3" filter="url(#rsB)"/>
  ${star4(92, 28, 7, '#FDE047')}
</svg>`;
}

function buildCarromStrikeIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cs')}
    <linearGradient id="csFrame" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#92400E"/><stop offset="100%" stop-color="#451A03"/></linearGradient>
    <linearGradient id="csBoard" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF3C7"/><stop offset="100%" stop-color="#D97706"/></linearGradient>
    <radialGradient id="csQ" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FDA4AF"/><stop offset="55%" stop-color="#E11D48"/><stop offset="100%" stop-color="#881337"/></radialGradient>
    <radialGradient id="csSt2" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="65%" stop-color="#E2E8F0"/><stop offset="100%" stop-color="#64748B"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#csBg)"/>
  <rect x="22" y="24" width="84" height="84" rx="14" fill="url(#csFrame)" stroke="#F59E0B" stroke-opacity=".7" stroke-width="1.6"/>
  <rect x="29" y="31" width="70" height="70" rx="8" fill="url(#csBoard)"/>
  <circle cx="35" cy="37" r="4.5" fill="#1E293B"/>
  <circle cx="93" cy="37" r="4.5" fill="#1E293B"/>
  <circle cx="35" cy="95" r="4.5" fill="#1E293B"/>
  <circle cx="93" cy="95" r="4.5" fill="#1E293B"/>
  <circle cx="64" cy="66" r="14" fill="none" stroke="#9F1239" stroke-opacity=".45" stroke-width="1.5"/>
  <circle cx="64" cy="66" r="7.5" fill="url(#csQ)" stroke="#FFE4E6" stroke-width="1.1" filter="url(#csB)"/>
  <circle cx="52" cy="84" r="9.5" fill="url(#csSt2)" stroke="#FFFFFF" stroke-width="1.3" filter="url(#csB)"/>
  <circle cx="52" cy="84" r="4" fill="#38BDF8"/>
  ${star4(92, 26, 6.5, '#FDE047')}
</svg>`;
}

function buildTurboLudoIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('tl')}
    <linearGradient id="tlDie" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#CBD5E1"/></linearGradient>
    <linearGradient id="tlPawn" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#67E8F9"/><stop offset="55%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <linearGradient id="tlArc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22F2FF"/><stop offset="100%" stop-color="#FDE047"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#tlBg)"/>
  <path d="M22 86C42 104 88 102 106 72" fill="none" stroke="url(#tlArc)" stroke-width="4" stroke-linecap="round" filter="url(#tlB)"/>
  <rect x="26" y="42" width="38" height="38" rx="9" transform="rotate(-12 45 61)" fill="url(#tlDie)" stroke="#38BDF8" stroke-width="1.4" filter="url(#tlB)"/>
  <circle cx="37" cy="52" r="3.2" fill="#0F172A"/>
  <circle cx="52" cy="60" r="3.2" fill="#0F172A"/>
  <circle cx="43" cy="68" r="3.2" fill="#0F172A"/>
  <circle cx="80" cy="40" r="11" fill="url(#tlPawn)" stroke="#E0F2FE" stroke-width="1.3" filter="url(#tlB)"/>
  <path d="M64 84C64 68 72 52 80 52C88 52 96 68 96 84Z" fill="url(#tlPawn)" stroke="#E0F2FE" stroke-width="1.3" filter="url(#tlB)"/>
  ${star4(96, 28, 7, '#FDE047')}
</svg>`;
}

function buildClassicLudoIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cl')}
    <linearGradient id="clFr" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#78350F"/><stop offset="100%" stop-color="#291204"/></linearGradient>
    <radialGradient id="clTok" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#92400E"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#clBg)"/>
  <rect x="22" y="24" width="84" height="84" rx="14" fill="url(#clFr)" stroke="#FBBF24" stroke-opacity=".8" stroke-width="1.8"/>
  <rect x="29" y="31" width="32" height="32" rx="5" fill="#E11D48"/>
  <rect x="67" y="31" width="32" height="32" rx="5" fill="#10B981"/>
  <rect x="29" y="69" width="32" height="32" rx="5" fill="#2563EB"/>
  <rect x="67" y="69" width="32" height="32" rx="5" fill="#F59E0B"/>
  <polygon points="64,54 74,66 64,78 54,66" fill="#FEF3C7" stroke="#78350F" stroke-width="1.2"/>
  <circle cx="64" cy="66" r="10.5" fill="url(#clTok)" stroke="#FFFBEB" stroke-width="1.5" filter="url(#clB)"/>
  <circle cx="45" cy="47" r="5.5" fill="#FFE4E6"/>
  <circle cx="83" cy="47" r="5.5" fill="#D1FAE5"/>
  <circle cx="45" cy="85" r="5.5" fill="#DBEAFE"/>
  <circle cx="83" cy="85" r="5.5" fill="#FEF3C7"/>
  ${star4(98, 24, 7, '#FDE047')}
</svg>`;
}

function buildThumbDuelIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('td')}
    <radialGradient id="tdOrb" cx="35%" cy="28%" r="68%">
      <stop offset="0%" stop-color="#BBF7D0"/>
      <stop offset="50%" stop-color="#22C55E"/>
      <stop offset="100%" stop-color="#065F46"/>
    </radialGradient>
    <linearGradient id="tdRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4ADE80"/>
      <stop offset="55%" stop-color="#22F2FF"/>
      <stop offset="100%" stop-color="#A855F7"/>
    </linearGradient>
    <linearGradient id="tdBolt" x1="20%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="48%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#tdBg)"/>
  <circle cx="64" cy="66" r="41" fill="none" stroke="url(#tdRing)" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="14 8" filter="url(#tdB)"/>
  <circle cx="64" cy="66" r="29" fill="url(#tdOrb)" stroke="#D1FAE5" stroke-opacity=".8" stroke-width="1.6" filter="url(#tdB)"/>
  <path d="M68 42L52 67H64L59 90L77 63H65Z" fill="url(#tdBolt)" stroke="#FFFBEB" stroke-opacity=".85" stroke-width="1" stroke-linejoin="round" filter="url(#tdB)"/>
  ${star4(95, 31, 6.5, '#F43F5E')}
  ${star4(32, 34, 5.5, '#38F2FF')}
</svg>`;
}

function buildCritterlinkIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>
    <radialGradient id="clSky" cx="42%" cy="30%" r="72%">
      <stop offset="0%" stop-color="#FFF7E8"/>
      <stop offset="55%" stop-color="#DDF2DF"/>
      <stop offset="100%" stop-color="#84B883"/>
    </radialGradient>
    <linearGradient id="clPath" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFE066"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
    <linearGradient id="clFox" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FF9E64"/>
      <stop offset="100%" stop-color="#E8664A"/>
    </linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#clSky)"/>
  <ellipse cx="64" cy="76" rx="40" ry="20" fill="#639660"/>
  <ellipse cx="64" cy="71" rx="40" ry="19" fill="#9BD18F"/>
  <path d="M36 72 Q64 56 92 72" fill="none" stroke="#8B5A12" stroke-width="11" stroke-linecap="round"/>
  <path d="M36 72 Q64 56 92 72" fill="none" stroke="url(#clPath)" stroke-width="7.5" stroke-linecap="round"/>
  <circle cx="38" cy="54" r="14" fill="url(#clFox)"/>
  <polygon points="27,45 31,31 40,42" fill="#E8664A"/>
  <polygon points="41,42 48,31 51,45" fill="#E8664A"/>
  <ellipse cx="38" cy="59" rx="9" ry="6.5" fill="#FFF7E8"/>
  <circle cx="33.5" cy="53" r="2.2" fill="#2F2620"/>
  <circle cx="42.5" cy="53" r="2.2" fill="#2F2620"/>
  <circle cx="38" cy="57" r="2.1" fill="#3D2B22"/>
  <circle cx="90" cy="54" r="13.5" fill="#B79CED"/>
  <ellipse cx="90" cy="58" rx="9.5" ry="7" fill="#FFF7E8"/>
  <circle cx="85.5" cy="54" r="2.4" fill="#2F2620"/>
  <circle cx="94.5" cy="54" r="2.4" fill="#2F2620"/>
  <polygon points="87.5,58 92.5,58 90,62" fill="#F59E0B"/>
  <path d="M64 38 C64 34 58 31 58 36 C58 39 64 43 64 43 C64 43 70 39 70 36 C70 31 64 34 64 38Z" fill="#FF7E67"/>
  ${star4(64, 24, 5.5, '#FFD166')}
</svg>`;
}

function buildWoodlandTrailIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>
    <radialGradient id="wtSky" cx="42%" cy="28%" r="72%">
      <stop offset="0%" stop-color="#FFF7E8"/>
      <stop offset="58%" stop-color="#DDF2DF"/>
      <stop offset="100%" stop-color="#7CB37A"/>
    </radialGradient>
    <linearGradient id="wtSun" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFE680"/>
      <stop offset="100%" stop-color="#FF9E64"/>
    </linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#wtSky)"/>
  <circle cx="88" cy="36" r="13" fill="url(#wtSun)"/>
  <rect x="20" y="72" width="46" height="32" rx="10" fill="#7D583C"/>
  <rect x="18" y="66" width="50" height="14" rx="7" fill="#7EC476"/>
  <rect x="74" y="58" width="38" height="46" rx="10" fill="#6F4E35"/>
  <rect x="72" y="52" width="42" height="14" rx="7" fill="#96D881"/>
  <rect x="34" y="54" width="16" height="16" rx="6" fill="#FFF3DC"/>
  <ellipse cx="42" cy="52" rx="18" ry="12" fill="#E86F5A"/>
  <circle cx="34" cy="49" r="3" fill="#FFF7E8"/>
  <circle cx="46" cy="45" r="3.4" fill="#FFF7E8"/>
  <circle cx="52" cy="52" r="2.2" fill="#FFF7E8"/>
  <path d="M52 44 Q72 20 92 46" fill="none" stroke="#FFD166" stroke-width="4" stroke-dasharray="6 5" stroke-linecap="round"/>
  ${star4(92, 42, 6, '#FFD166')}
</svg>`;
}

function buildOrbitlinkIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ol')}
    <linearGradient id="olRing" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#2BE4FF"/><stop offset="55%" stop-color="#4C8DFF"/><stop offset="100%" stop-color="#FFB81C"/></linearGradient>
    <linearGradient id="olSlab" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E2B4D"/><stop offset="100%" stop-color="#0B1124"/></linearGradient>
    <radialGradient id="olRelay" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="55%" stop-color="#FFB81C"/><stop offset="100%" stop-color="#B45309"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#olBg)"/>
  <circle cx="64" cy="66" r="42" fill="none" stroke="url(#olRing)" stroke-opacity=".75" stroke-width="2.2" stroke-dasharray="18 8" filter="url(#olB)"/>
  <rect x="28" y="34" width="72" height="64" rx="14" fill="#080E20"/>
  <rect x="28" y="30" width="72" height="64" rx="14" fill="url(#olSlab)" stroke="#2BE4FF" stroke-opacity=".5" stroke-width="1.4"/>
  <path d="M22 48H62V78H104" fill="none" stroke="#2BE4FF" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" filter="url(#olB)"/>
  <path d="M22 48H62V78H104" fill="none" stroke="#E0FCFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="24" cy="48" r="7.5" fill="#2BE4FF" stroke="#E0FCFF" stroke-width="1.4" filter="url(#olB)"/>
  <circle cx="102" cy="78" r="9.5" fill="url(#olRelay)" stroke="#FFFBEB" stroke-width="1.4" filter="url(#olB)"/>
  ${star4(94, 28, 7, '#FFB81C')}
  ${star4(32, 86, 5.5, '#2BE4FF')}
</svg>`;
}

function buildPrismPulseIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('pp')}
    <linearGradient id="ppCyan" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#B8FAFF"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient>
    <linearGradient id="ppVio" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F0ABFC"/><stop offset="100%" stop-color="#7E22CE"/></linearGradient>
    <linearGradient id="ppAmb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="100%" stop-color="#D97706"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#ppBg)"/>
  <g filter="url(#ppB)">
    ${isoCube(64, 42, 16, 9, 16, 'url(#ppCyan)', '#0284C7', '#1E3A8A', '#E0FCFF')}
    ${isoCube(42, 56, 16, 9, 14, 'url(#ppVio)', '#7E22CE', '#3B0764', '#F5D0FE')}
    ${isoCube(86, 56, 16, 9, 14, 'url(#ppVio)', '#7E22CE', '#3B0764', '#F5D0FE')}
    ${isoCube(64, 70, 18, 10, 20, 'url(#ppCyan)', '#0284C7', '#1E3A8A', '#FFFFFF')}
  </g>
  <path d="M64 46V84M40 60L88 60" stroke="url(#ppAmb)" stroke-width="2.4" stroke-linecap="round" filter="url(#ppB)" opacity=".9"/>
  <circle cx="64" cy="66" r="5.5" fill="#FFFFFF" filter="url(#ppB)"/>
  ${star4(98, 28, 7, '#2BE4FF')}
  ${star4(28, 34, 6, '#FFB81C')}
</svg>`;
}

function buildLudoArenaIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('la')}
    <linearGradient id="laDeck" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E293B"/><stop offset="100%" stop-color="#0B1120"/></linearGradient>
    <linearGradient id="laDie" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
    <radialGradient id="laPawn" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#A5F3FC"/><stop offset="55%" stop-color="#06B6D4"/><stop offset="100%" stop-color="#1E3A8A"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#laBg)"/>
  <polygon points="18,74 64,102 64,110 18,82" fill="#0284C7"/>
  <polygon points="110,74 64,102 64,110 110,82" fill="#7E22CE"/>
  <polygon points="64,46 110,74 64,102 18,74" fill="url(#laDeck)" stroke="#2BE4FF" stroke-opacity=".7" stroke-width="1.8"/>
  <polygon points="64,51 82,62 64,73 46,62" fill="#F43F5E" opacity=".88"/>
  <polygon points="86,65 104,76 86,87 68,76" fill="#10B981" opacity=".88"/>
  <polygon points="42,65 60,76 42,87 24,76" fill="#3B82F6" opacity=".88"/>
  <polygon points="64,78 82,89 64,100 46,89" fill="#FFB81C" opacity=".9"/>
  <circle cx="46" cy="62" r="10.5" fill="url(#laPawn)" stroke="#E0FCFF" stroke-width="1.4" filter="url(#laB)"/>
  <rect x="64" y="22" width="24" height="24" rx="6" transform="rotate(-12 76 34)" fill="url(#laDie)" stroke="#FFFBEB" stroke-width="1.4" filter="url(#laB)"/>
  <circle cx="71" cy="29" r="2.2" fill="#451A03"/>
  <circle cx="81" cy="39" r="2.2" fill="#451A03"/>
  <circle cx="76" cy="34" r="2.2" fill="#451A03"/>
  ${star4(98, 26, 7, '#2BE4FF')}
  ${star4(28, 36, 6, '#FFB81C')}
</svg>`;
}

function buildHellfireRiderIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('hr')}
    <radialGradient id="hrFire" cx="50%" cy="62%" r="54%">
      <stop offset="0%" stop-color="#FFFBEB"/>
      <stop offset="32%" stop-color="#FDE047"/>
      <stop offset="68%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#DC2626"/>
    </radialGradient>
    <linearGradient id="hrFlame" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="48%" stop-color="#FB923C"/>
      <stop offset="100%" stop-color="#B91C1C"/>
    </linearGradient>
    <linearGradient id="hrWheel" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="50%" stop-color="#F97316"/>
      <stop offset="100%" stop-color="#7F1D1D"/>
    </linearGradient>
    <linearGradient id="hrFork" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="50%" stop-color="#94A3B8"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
    <linearGradient id="hrChain" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="55%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#38F2FF"/>
    </linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#hrBg)"/>
  <path d="M18 82C36 108 86 110 108 78C115 67 115 48 104 38" fill="none" stroke="url(#hrChain)" stroke-width="5.2" stroke-linecap="round" stroke-dasharray="9 5" filter="url(#hrB)"/>
  <path d="M40 52C34 32 48 18 60 22C66 13 80 18 78 32C88 26 94 38 86 50C92 56 84 68 72 68H44Z" fill="url(#hrFlame)" filter="url(#hrB)"/>
  <circle cx="41" cy="83" r="16" fill="#0B0F1E" stroke="url(#hrWheel)" stroke-width="5.5" filter="url(#hrB)"/>
  <circle cx="41" cy="83" r="5.5" fill="#FDE047"/>
  <circle cx="89" cy="83" r="15" fill="#0B0F1E" stroke="url(#hrWheel)" stroke-width="5.2" filter="url(#hrB)"/>
  <circle cx="89" cy="83" r="5" fill="#FDE047"/>
  <path d="M41 83L58 63L76 58L89 83" fill="none" stroke="url(#hrFork)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M46 72L68 68L62 79Z" fill="#EA580C" stroke="#FDE047" stroke-width="1.3"/>
  <path d="M51 44C51 35 58 30 66 30C74 30 80 36 80 44C80 50 76 54 73 56V61H58V56C54 54 51 50 51 44Z" fill="url(#hrFire)" stroke="#FFFBEB" stroke-width="1.2" filter="url(#hrB)"/>
  <ellipse cx="61" cy="44" rx="3.4" ry="2.8" fill="#1A0A04"/>
  <ellipse cx="71" cy="44" rx="3.4" ry="2.8" fill="#1A0A04"/>
  <circle cx="61" cy="44" r="1.4" fill="#FDE047"/>
  <circle cx="71" cy="44" r="1.4" fill="#FDE047"/>
  ${star4(98, 28, 8.5, '#FDE047')}
  ${star4(26, 42, 6, '#FB923C')}
</svg>`;
}

function buildPrismBreakIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('pb')}
    <linearGradient id="pbPrism" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E0FCFF"/><stop offset="45%" stop-color="#22D3EE"/><stop offset="100%" stop-color="#4F46E5"/></linearGradient>
    <radialGradient id="pbOrb" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#pbBg)"/>
  <polygon points="64,22 98,42 98,86 64,106 30,86 30,42" fill="none" stroke="#38F2FF" stroke-opacity=".55" stroke-width="2.5" filter="url(#pbB)"/>
  <polygon points="64,34 86,58 64,88 42,58" fill="url(#pbPrism)" stroke="#E0FCFF" stroke-opacity=".85" stroke-width="1.6" filter="url(#pbB)"/>
  <path d="M32 76L64 58L94 42" fill="none" stroke="#FDE047" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="6 4"/>
  <circle cx="88" cy="44" r="9" fill="url(#pbOrb)" stroke="#FFFBEB" stroke-width="1.4" filter="url(#pbB)"/>
  ${star4(96, 28, 7, '#22D3EE')}
  ${star4(30, 36, 6, '#F59E0B')}
</svg>`;
}

function buildStackSnapIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sn')}
    <linearGradient id="snCrown" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
    <linearGradient id="snBlock" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7DD3FC"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#snBg)"/>
  <rect x="34" y="82" width="60" height="14" rx="4" fill="#1E293B" stroke="#38BDF8" stroke-opacity=".6" stroke-width="1.4"/>
  <rect x="38" y="64" width="24" height="14" rx="3" fill="url(#snBlock)" filter="url(#snB)"/>
  <rect x="66" y="64" width="24" height="14" rx="3" fill="#F43F5E" stroke="#FFE4E6" stroke-width="1.2"/>
  <rect x="40" y="47" width="48" height="13" rx="3" fill="url(#snBlock)" stroke="#E0F2FE" stroke-opacity=".7" stroke-width="1.2"/>
  <path d="M46 44L50 28L60 36L64 24L68 36L78 28L82 44Z" fill="url(#snCrown)" stroke="#FFFBEB" stroke-width="1.4" stroke-linejoin="round" filter="url(#snB)"/>
  ${star4(97, 30, 7, '#FDE047')}
  ${star4(30, 38, 6, '#38BDF8')}
</svg>`;
}

function buildRampRunnerIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rr')}
    <linearGradient id="rrRamp" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#0F172A"/><stop offset="65%" stop-color="#0284C7"/><stop offset="100%" stop-color="#22D3EE"/></linearGradient>
    <linearGradient id="rrCar" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F0ABFC"/><stop offset="50%" stop-color="#A855F7"/><stop offset="100%" stop-color="#4F46E5"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rrBg)"/>
  <path d="M22 92C50 92 78 76 98 52L102 92Z" fill="url(#rrRamp)" stroke="#38BDF8" stroke-opacity=".75" stroke-width="1.6"/>
  <g transform="rotate(-24 58 54)">
    <rect x="34" y="45" width="46" height="15" rx="7" fill="url(#rrCar)" stroke="#E0FCFF" stroke-width="1.4" filter="url(#rrB)"/>
    <path d="M44 45L52 36H68L73 45Z" fill="#BAE6FD" opacity=".9"/>
    <circle cx="43" cy="60" r="6" fill="#0B1120" stroke="#22D3EE" stroke-width="2.5"/>
    <circle cx="71" cy="60" r="6" fill="#0B1120" stroke="#22D3EE" stroke-width="2.5"/>
  </g>
  ${star4(96, 28, 7.5, '#22D3EE')}
  ${star4(28, 40, 6, '#F0ABFC')}
</svg>`;
}

function buildRicochetHeistIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rh')}
    <radialGradient id="rhPuck" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#E0FCFF"/><stop offset="55%" stop-color="#2BE4FF"/><stop offset="100%" stop-color="#0284C7"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rhBg)"/>
  <path d="M28 84L50 38L84 68L98 34" fill="none" stroke="#2BE4FF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 5" filter="url(#rhB)"/>
  <rect x="40" y="32" width="22" height="7" rx="3" transform="rotate(-18 51 35)" fill="#10B981" stroke="#D1FAE5" stroke-width="1.2"/>
  <circle cx="84" cy="68" r="10" fill="#F43F5E" stroke="#FFE4E6" stroke-width="1.6" filter="url(#rhB)"/>
  <circle cx="96" cy="34" r="9.5" fill="url(#rhPuck)" stroke="#FFFFFF" stroke-width="1.5" filter="url(#rhB)"/>
  ${star4(94, 88, 6.5, '#10B981')}
  ${star4(28, 38, 6, '#2BE4FF')}
</svg>`;
}

function buildDominoSparkIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ds')}
    <linearGradient id="dsTile" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF3C7"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
    <linearGradient id="dsTile2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#BAE6FD"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#dsBg)"/>
  <g transform="rotate(-24 44 68)" filter="url(#dsB)">
    <rect x="33" y="42" width="22" height="44" rx="5" fill="url(#dsTile2)" stroke="#E0F2FE" stroke-width="1.4"/>
    <circle cx="44" cy="54" r="3" fill="#0F172A"/>
    <circle cx="44" cy="74" r="3" fill="#0F172A"/>
  </g>
  <g transform="rotate(14 78 66)" filter="url(#dsB)">
    <rect x="67" y="40" width="22" height="46" rx="5" fill="url(#dsTile)" stroke="#FFFBEB" stroke-width="1.4"/>
    <line x1="70" y1="63" x2="86" y2="63" stroke="#78350F" stroke-width="1.6"/>
    <circle cx="78" cy="51" r="3" fill="#451A03"/>
    <circle cx="78" cy="75" r="3" fill="#451A03"/>
  </g>
  ${star4(95, 29, 7.5, '#FDE047')}
  ${star4(30, 34, 6, '#38BDF8')}
</svg>`;
}

function buildSoloPocketIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sp')}
    <radialGradient id="spFelt" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#10B981"/><stop offset="70%" stop-color="#047857"/><stop offset="100%" stop-color="#064E3B"/></radialGradient>
    <radialGradient id="spBall" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#spBg)"/>
  <circle cx="64" cy="66" r="40" fill="url(#spFelt)" stroke="#F59E0B" stroke-opacity=".75" stroke-width="3" filter="url(#spB)"/>
  <circle cx="64" cy="66" r="14" fill="#050814" stroke="#22D3EE" stroke-width="2.5"/>
  <circle cx="43" cy="54" r="8.5" fill="url(#spBall)" stroke="#FFFFFF" stroke-width="1.2" filter="url(#spB)"/>
  <circle cx="85" cy="79" r="8" fill="#F43F5E" stroke="#FFE4E6" stroke-width="1.2" filter="url(#spB)"/>
  <path d="M49 58L60 64" stroke="#E0FCFF" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="4 3"/>
  ${star4(96, 30, 7, '#FDE047')}
  ${star4(31, 37, 6, '#34D399')}
</svg>`;
}

function buildRingOutIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ro')}
    <linearGradient id="roStage" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E293B"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
    <radialGradient id="roBot" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#C2410C"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#roBg)"/>
  <polygon points="64,26 98,46 98,86 64,106 30,86 30,46" fill="url(#roStage)" stroke="#F59E0B" stroke-width="2.6" filter="url(#roB)"/>
  <circle cx="56" cy="62" r="13" fill="url(#roBot)" stroke="#FFFBEB" stroke-width="1.5" filter="url(#roB)"/>
  <circle cx="84" cy="76" r="9.5" fill="#F43F5E" stroke="#FFE4E6" stroke-width="1.4" filter="url(#roB)"/>
  <path d="M68 68L92 80" stroke="#38F2FF" stroke-width="3" stroke-linecap="round"/>
  ${star4(94, 30, 7.5, '#F59E0B')}
  ${star4(29, 40, 6, '#38F2FF')}
</svg>`;
}

function buildPacQuestIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('pq')}
    <radialGradient id="pqPac" cx="38%" cy="32%" r="65%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="55%" stop-color="#FACC15"/><stop offset="100%" stop-color="#CA8A04"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#pqBg)"/>
  <rect x="24" y="34" width="80" height="64" rx="14" fill="none" stroke="#3B82F6" stroke-width="3" stroke-opacity=".75" filter="url(#pqB)"/>
  <path d="M56 66L78 51A24 24 0 1 0 78 81Z" fill="url(#pqPac)" stroke="#FEF9C3" stroke-width="1.3" filter="url(#pqB)"/>
  <circle cx="80" cy="66" r="4.5" fill="#38F2FF" filter="url(#pqB)"/>
  <circle cx="94" cy="66" r="4.5" fill="#F43F5E" filter="url(#pqB)"/>
  ${star4(95, 29, 7, '#FACC15')}
  ${star4(30, 35, 6, '#38F2FF')}
</svg>`;
}

function buildAquaArcadeIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('aa')}
    <radialGradient id="aaTank" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="65%" stop-color="#0284C7"/><stop offset="100%" stop-color="#1E3A8A"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#aaBg)"/>
  <rect x="30" y="28" width="68" height="76" rx="16" fill="url(#aaTank)" stroke="#A5F3FC" stroke-opacity=".8" stroke-width="2" filter="url(#aaB)"/>
  <circle cx="48" cy="54" r="10.5" fill="none" stroke="#F59E0B" stroke-width="4.5" filter="url(#aaB)"/>
  <circle cx="78" cy="48" r="9.5" fill="none" stroke="#F43F5E" stroke-width="4.5" filter="url(#aaB)"/>
  <circle cx="62" cy="76" r="8.5" fill="none" stroke="#34D399" stroke-width="4.5" filter="url(#aaB)"/>
  <circle cx="44" cy="86" r="4" fill="#E0FCFF" opacity=".85"/>
  <circle cx="78" cy="82" r="3.2" fill="#E0FCFF" opacity=".85"/>
  ${star4(94, 28, 7.5, '#A5F3FC')}
  ${star4(30, 36, 6, '#F59E0B')}
</svg>`;
}

function buildEightBallLegendIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('eb')}
    <linearGradient id="ebBaize" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0F766E"/><stop offset="100%" stop-color="#0C3B4A"/></linearGradient>
    <radialGradient id="ebEight" cx="35%" cy="30%" r="68%"><stop offset="0%" stop-color="#475569"/><stop offset="45%" stop-color="#0F172A"/><stop offset="100%" stop-color="#020617"/></radialGradient>
    <linearGradient id="ebCue" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#F59E0B"/><stop offset="65%" stop-color="#FEF3C7"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#ebBg)"/>
  <rect x="22" y="34" width="84" height="64" rx="14" fill="url(#ebBaize)" stroke="#22D3EE" stroke-opacity=".8" stroke-width="2.4" filter="url(#ebB)"/>
  <line x1="28" y1="88" x2="98" y2="42" stroke="url(#ebCue)" stroke-width="4.5" stroke-linecap="round" filter="url(#ebB)"/>
  <circle cx="64" cy="66" r="20" fill="url(#ebEight)" stroke="#38BDF8" stroke-opacity=".45" stroke-width="1.4" filter="url(#ebB)"/>
  <circle cx="64" cy="64" r="9.5" fill="#F8FAFC"/>
  <text x="64" y="68" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="12" fill="#0F172A">8</text>
  ${star4(95, 29, 7, '#22D3EE')}
  ${star4(30, 36, 6, '#F59E0B')}
</svg>`;
}

function buildRhythmWreckingBallIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rwb')}
    <radialGradient id="rwbBall" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FDE047"/><stop offset="48%" stop-color="#EC4899"/><stop offset="100%" stop-color="#701A75"/></radialGradient>
    <linearGradient id="rwbArc" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#2BE4FF"/><stop offset="100%" stop-color="#1D6EFF"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rwbBg)"/>
  <path d="M26 78 A40 40 0 0 1 102 78" fill="none" stroke="url(#rwbArc)" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
  <rect x="61" y="24" width="6" height="32" rx="3" fill="#CBD5E1"/>
  <circle cx="64" cy="70" r="24" fill="url(#rwbBall)" filter="url(#rwbB)"/>
  <ellipse cx="55" cy="59" rx="8" ry="4.5" transform="rotate(-26 55 59)" fill="#FFFFFF" opacity="0.58"/>
  <path d="M56 71l6-10 4 8 6-6-5 12h-11z" fill="#FFE074"/>
  ${star4(95, 31, 6, '#2BE4FF')}
  ${star4(30, 38, 5, '#FDE047')}
</svg>`;
}

function buildElementSlingIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('es')}
    <radialGradient id="esFire" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="50%" stop-color="#F97316"/><stop offset="100%" stop-color="#B91C1C"/></radialGradient>
    <radialGradient id="esIce" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="55%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1D4ED8"/></radialGradient>
    <radialGradient id="esMag" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#F5D0FE"/><stop offset="55%" stop-color="#A855F7"/><stop offset="100%" stop-color="#581C87"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#esBg)"/>
  <circle cx="42" cy="76" r="17" fill="url(#esIce)" filter="url(#esB)"/>
  <circle cx="86" cy="76" r="17" fill="url(#esMag)" filter="url(#esB)"/>
  <circle cx="64" cy="48" r="22" fill="url(#esFire)" filter="url(#esB)"/>
  <ellipse cx="56" cy="39" rx="7" ry="4" transform="rotate(-24 56 39)" fill="#FFFFFF" opacity="0.62"/>
  <ellipse cx="36" cy="69" rx="5" ry="3" transform="rotate(-20 36 69)" fill="#FFFFFF" opacity="0.58"/>
  <ellipse cx="80" cy="69" rx="5" ry="3" transform="rotate(-20 80 69)" fill="#FFFFFF" opacity="0.55"/>
  ${star4(94, 31, 6, '#7CEEFF')}
  ${star4(32, 33, 5, '#FFE074')}
</svg>`;
}

function buildRicochetVaultIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rv')}
    <radialGradient id="rvCore" cx="36%" cy="32%" r="70%"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="46%" stop-color="#2BE4FF"/><stop offset="100%" stop-color="#4338CA"/></radialGradient>
    <linearGradient id="rvTrail" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#B24BF3"/><stop offset="100%" stop-color="#2BE4FF"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rvBg)"/>
  <rect x="28" y="30" width="72" height="72" rx="16" fill="none" stroke="url(#rvTrail)" stroke-width="5" opacity="0.72"/>
  <polyline points="34,88 54,36 92,58 66,92" fill="none" stroke="#FFE074" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
  <circle cx="54" cy="36" r="6" fill="#B24BF3"/>
  <circle cx="92" cy="58" r="10" fill="#38BDF8"/>
  <circle cx="66" cy="84" r="16" fill="url(#rvCore)" filter="url(#rvB)"/>
  <ellipse cx="60" cy="77" rx="5.5" ry="3.2" transform="rotate(-24 60 77)" fill="#FFFFFF" opacity="0.65"/>
  ${star4(94, 30, 6, '#FFE074')}
</svg>`;
}

function buildOrbitCannonIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('oc')}
    <linearGradient id="ocTower" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient>
    <radialGradient id="ocOrb" cx="40%" cy="35%" r="65%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="45%" stop-color="#FDE047"/><stop offset="100%" stop-color="#F59E0B"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#ocBg)"/>
  <ellipse cx="64" cy="86" rx="34" ry="11" fill="none" stroke="#2BE4FF" stroke-width="4.5" opacity="0.88"/>
  <rect x="46" y="34" width="36" height="50" rx="8" fill="url(#ocTower)" filter="url(#ocB)"/>
  <rect x="46" y="51" width="36" height="8" fill="#2BE4FF" opacity="0.88"/>
  <rect x="46" y="66" width="36" height="7" fill="#F59E0B" opacity="0.9"/>
  <line x1="20" y1="54" x2="64" y2="54" stroke="#7CEEFF" stroke-width="5" stroke-linecap="round"/>
  <circle cx="64" cy="54" r="10" fill="url(#ocOrb)"/>
  ${star4(96, 32, 6, '#FFE074')}
  ${star4(28, 36, 5, '#2BE4FF')}
</svg>`;
}

function buildCatJumpIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('cj')}
    <linearGradient id="cjBar" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#0284C7"/><stop offset="50%" stop-color="#22D3EE"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>
    <radialGradient id="cjCat" cx="42%" cy="35%" r="65%"><stop offset="0%" stop-color="#FDE68A"/><stop offset="55%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#C2410C"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#cjBg)"/>
  <rect x="26" y="79" width="76" height="14" rx="7" fill="url(#cjBar)" filter="url(#cjB)"/>
  <rect x="50" y="79" width="28" height="4.5" rx="2" fill="#FDE047"/>
  <!-- Stylized Cat Silhouette + Cyan Adventure Bandana -->
  <path d="M44 45L47 27L58 38H70L81 27L84 45C87 52 84 64 76 68H52C44 64 41 52 44 45Z" fill="url(#cjCat)" filter="url(#cjB)"/>
  <path d="M49 58C59 62 69 62 79 58L75 66H53Z" fill="#22D3EE"/>
  <circle cx="57" cy="48" r="3" fill="#0F172A"/>
  <circle cx="71" cy="48" r="3" fill="#0F172A"/>
  <circle cx="58" cy="47" r="1" fill="#FFFFFF"/>
  <circle cx="72" cy="47" r="1" fill="#FFFFFF"/>
  ${star4(95, 29, 7, '#FDE047')}
  ${star4(29, 36, 6, '#22D3EE')}
</svg>`;
}

function buildMelaShotIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ms')}
    <radialGradient id="msBal1" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FFE4E6"/><stop offset="45%" stop-color="#FB7185"/><stop offset="100%" stop-color="#BE123C"/></radialGradient>
    <radialGradient id="msBal2" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="48%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#B45309"/></radialGradient>
    <radialGradient id="msBal3" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="48%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1D4ED8"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#msBg)"/>
  <ellipse cx="43" cy="54" rx="15" ry="18" fill="url(#msBal3)" filter="url(#msB)"/>
  <ellipse cx="85" cy="56" rx="14" ry="17" fill="url(#msBal2)" filter="url(#msB)"/>
  <ellipse cx="64" cy="48" rx="18" ry="22" fill="url(#msBal1)" filter="url(#msB)"/>
  <ellipse cx="57" cy="39" rx="5.5" ry="3.2" transform="rotate(-24 57 39)" fill="#FFFFFF" opacity="0.68"/>
  <circle cx="64" cy="68" r="19" fill="none" stroke="#FDE047" stroke-width="4" opacity="0.92"/>
  <circle cx="64" cy="68" r="6" fill="#FDE047"/>
  <line x1="64" y1="43" x2="64" y2="55" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="64" y1="81" x2="64" y2="93" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="39" y1="68" x2="51" y2="68" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="77" y1="68" x2="89" y2="68" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round"/>
  ${star4(95, 30, 6, '#FFE074')}
</svg>`;
}

function buildSplashBusterIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sb3')}
    <radialGradient id="sb3Duck" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="50%" stop-color="#FACC15"/><stop offset="100%" stop-color="#D97706"/></radialGradient>
    <radialGradient id="sb3Ball" cx="38%" cy="32%" r="65%"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="48%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1E3A8A"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#sb3Bg)"/>
  <ellipse cx="64" cy="86" rx="38" ry="12" fill="#0EA5E9" opacity="0.45"/>
  <rect x="28" y="64" width="32" height="24" rx="6" fill="#B45309"/>
  <circle cx="72" cy="54" r="19" fill="url(#sb3Duck)" filter="url(#sb3B)"/>
  <circle cx="80" cy="40" r="12" fill="url(#sb3Duck)"/>
  <polygon points="90,39 101,42 90,46" fill="#F97316"/>
  <circle cx="83" cy="38" r="2.2" fill="#0F172A"/>
  <circle cx="40" cy="48" r="14" fill="url(#sb3Ball)" filter="url(#sb3B)"/>
  <ellipse cx="35" cy="42" rx="4.5" ry="2.6" transform="rotate(-24 35 42)" fill="#FFFFFF" opacity="0.72"/>
  ${star4(94, 26, 6, '#7CEEFF')}
  ${star4(26, 32, 5, '#FFE074')}
</svg>`;
}

function buildSkyburstIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sk')}
    <radialGradient id="skBlast" cx="42%" cy="36%" r="68%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="35%" stop-color="#FDE047"/><stop offset="72%" stop-color="#F97316"/><stop offset="100%" stop-color="#B91C1C"/></radialGradient>
    <linearGradient id="skGun" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#1E293B"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#skBg)"/>
  <circle cx="76" cy="42" r="22" fill="url(#skBlast)" filter="url(#skB)"/>
  <path d="M24 88 L104 88 L94 74 L34 74 Z" fill="#1E293B"/>
  <rect x="44" y="60" width="22" height="22" rx="8" fill="url(#skGun)"/>
  <line x1="56" y1="68" x2="76" y2="42" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
  <line x1="62" y1="70" x2="82" y2="48" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round"/>
  ${star4(36, 40, 6, '#FFE074')}
  ${star4(96, 62, 5, '#7CEEFF')}
</svg>`;
}

function buildOrbitalDefenseIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('od')}
    <radialGradient id="odCore" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="48%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#312E81"/></radialGradient>
    <linearGradient id="odRing" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="50%" stop-color="#A855F7"/><stop offset="100%" stop-color="#38BDF8"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#odBg)"/>
  <ellipse cx="64" cy="62" rx="40" ry="13" transform="rotate(-18 64 62)" fill="none" stroke="url(#odRing)" stroke-width="5" opacity="0.9"/>
  <circle cx="64" cy="62" r="22" fill="url(#odCore)" filter="url(#odB)"/>
  <ellipse cx="56" cy="54" rx="6" ry="3.5" transform="rotate(-24 56 54)" fill="#FFFFFF" opacity="0.65"/>
  <line x1="64" y1="86" x2="64" y2="96" stroke="#38BDF8" stroke-width="8" stroke-linecap="round"/>
  <line x1="64" y1="84" x2="88" y2="38" stroke="#7DD3FC" stroke-width="4" stroke-linecap="round" opacity="0.9"/>
  ${star4(89, 36, 7, '#FFE074')}
  ${star4(32, 34, 5, '#7CEEFF')}
</svg>`;
}

function buildRicochetSniperIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('rsn')}
    <linearGradient id="rsnBeam" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FB7185"/><stop offset="50%" stop-color="#FDE047"/><stop offset="100%" stop-color="#FFFFFF"/></linearGradient>
    <linearGradient id="rsnMir" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7DD3FC"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#rsnBg)"/>
  <polyline points="26,86 62,38 96,68" fill="none" stroke="url(#rsnBeam)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" filter="url(#rsnB)"/>
  <rect x="44" y="29" width="36" height="9" rx="4.5" transform="rotate(-12 62 34)" fill="url(#rsnMir)"/>
  <circle cx="96" cy="68" r="14" fill="#F43F5E" opacity="0.28"/>
  <circle cx="96" cy="68" r="9.5" fill="#F43F5E"/>
  <circle cx="96" cy="68" r="4" fill="#FFFFFF"/>
  <circle cx="26" cy="86" r="6" fill="#FDE047"/>
  ${star4(62, 38, 6, '#FFE074')}
</svg>`;
}

function buildTowerTopplerIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ttp')}
    <linearGradient id="ttpB1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#67E8F9"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
    <linearGradient id="ttpB2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#EA580C"/></linearGradient>
    <linearGradient id="ttpB3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#BE123C"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#ttpBg)"/>
  <ellipse cx="64" cy="90" rx="34" ry="9" fill="#0EA5E9" opacity="0.4"/>
  <rect x="44" y="68" width="40" height="17" rx="4" fill="url(#ttpB1)" filter="url(#ttpB)"/>
  <rect x="46" y="49" width="36" height="16" rx="4" fill="url(#ttpB2)" filter="url(#ttpB)"/>
  <rect x="50" y="31" width="28" height="15" rx="4" fill="url(#ttpB3)" filter="url(#ttpB)"/>
  <line x1="22" y1="68" x2="106" y2="68" stroke="#F43F5E" stroke-width="2.5" stroke-dasharray="5 5" opacity="0.9"/>
  <circle cx="30" cy="48" r="10" fill="#E2E8F0" filter="url(#ttpB)"/>
  ${star4(94, 34, 6, '#7CEEFF')}
</svg>`;
}

function buildOrbitBlasterIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('obl')}
    <radialGradient id="oblCore" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="48%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1E3A8A"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#oblBg)"/>
  <path d="M32 54 A34 34 0 0 1 82 28" fill="none" stroke="#38BDF8" stroke-width="8" stroke-linecap="round"/>
  <path d="M94 74 A34 34 0 0 1 46 88" fill="none" stroke="#F43F5E" stroke-width="8" stroke-linecap="round"/>
  <circle cx="64" cy="58" r="19" fill="url(#oblCore)" filter="url(#oblB)"/>
  <polygon points="64,78 58,96 70,96" fill="#FDE047"/>
  <circle cx="64" cy="83" r="4" fill="#FFFFFF"/>
  ${star4(96, 36, 6, '#FFE074')}
  ${star4(30, 82, 5, '#7CEEFF')}
</svg>`;
}

function buildMagnetSlingshotIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('mgs')}
    <linearGradient id="mgsN" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FB7185"/><stop offset="100%" stop-color="#BE123C"/></linearGradient>
    <linearGradient id="mgsS" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#mgsBg)"/>
  <path d="M36 42 V64 A28 28 0 0 0 64 92" fill="none" stroke="url(#mgsN)" stroke-width="14" stroke-linecap="butt"/>
  <path d="M92 42 V64 A28 28 0 0 1 64 92" fill="none" stroke="url(#mgsS)" stroke-width="14" stroke-linecap="butt"/>
  <rect x="29" y="34" width="14" height="11" rx="2.5" fill="#F8FAFC"/>
  <rect x="85" y="34" width="14" height="11" rx="2.5" fill="#F8FAFC"/>
  <path d="M64 28 Q78 46 64 62 Q50 46 64 28" fill="none" stroke="#FDE047" stroke-width="3" stroke-dasharray="4 4"/>
  <circle cx="64" cy="54" r="9" fill="#38BDF8" filter="url(#mgsB)"/>
  ${star4(64, 28, 6, '#FFE074')}
</svg>`;
}

function buildCrossfireIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('dcf')}
    <linearGradient id="dcfL" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22D3EE"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
    <linearGradient id="dcfR" x1="100%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#F472B6"/><stop offset="100%" stop-color="#A21CAF"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#dcfBg)"/>
  <line x1="28" y1="86" x2="72" y2="42" stroke="url(#dcfL)" stroke-width="8" stroke-linecap="round" filter="url(#dcfB)"/>
  <line x1="100" y1="86" x2="56" y2="42" stroke="url(#dcfR)" stroke-width="8" stroke-linecap="round" filter="url(#dcfB)"/>
  <circle cx="64" cy="50" r="16" fill="#FDE047" opacity="0.28"/>
  <circle cx="64" cy="50" r="9" fill="#FFFFFF" filter="url(#dcfB)"/>
  <circle cx="28" cy="86" r="10" fill="url(#dcfL)"/>
  <circle cx="100" cy="86" r="10" fill="url(#dcfR)"/>
  ${star4(64, 28, 6, '#FDE047')}
</svg>`;
}

function buildWhistleArrowIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('wa')}
    <linearGradient id="waArc" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FB7185"/><stop offset="55%" stop-color="#FDE047"/><stop offset="100%" stop-color="#FFFFFF"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#waBg)"/>
  <path d="M24 88 Q44 36 66 56 T96 34" fill="none" stroke="url(#waArc)" stroke-width="6" stroke-linecap="round" filter="url(#waB)"/>
  <polygon points="103,28 84,32 95,46" fill="#FDE047"/>
  <circle cx="66" cy="56" r="9" fill="#FB7185" opacity="0.4"/>
  <circle cx="66" cy="56" r="4.5" fill="#FFFFFF"/>
  ${star4(36, 40, 6, '#FFE074')}
  ${star4(94, 78, 5, '#FB7185')}
</svg>`;
}

function buildPrismSplitterIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('ps')}
    <linearGradient id="psTri" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E0E7FF"/><stop offset="50%" stop-color="#A78BFA"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#psBg)"/>
  <line x1="20" y1="68" x2="54" y2="62" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
  <line x1="74" y1="58" x2="106" y2="38" stroke="#FB7185" stroke-width="4.5" stroke-linecap="round"/>
  <line x1="74" y1="62" x2="108" y2="62" stroke="#FDE047" stroke-width="4.5" stroke-linecap="round"/>
  <line x1="74" y1="66" x2="106" y2="86" stroke="#22D3EE" stroke-width="4.5" stroke-linecap="round"/>
  <polygon points="64,34 86,82 42,82" fill="url(#psTri)" filter="url(#psB)"/>
  ${star4(64, 28, 5, '#FFE074')}
</svg>`;
}

function buildPortalBankshotIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('pb')}
    <linearGradient id="pbA" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#67E8F9"/><stop offset="100%" stop-color="#0284C7"/></linearGradient>
    <linearGradient id="pbB" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FDE047"/><stop offset="100%" stop-color="#EA580C"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#pbBg)"/>
  <ellipse cx="42" cy="64" rx="12" ry="26" fill="none" stroke="url(#pbA)" stroke-width="7" filter="url(#pbB)"/>
  <ellipse cx="86" cy="64" rx="12" ry="26" fill="none" stroke="url(#pbB)" stroke-width="7" filter="url(#pbB)"/>
  <line x1="16" y1="64" x2="42" y2="64" stroke="#7DD3FC" stroke-width="4" stroke-linecap="round"/>
  <line x1="86" y1="64" x2="112" y2="64" stroke="#FDBA74" stroke-width="4" stroke-linecap="round"/>
  ${star4(64, 34, 6, '#FFFFFF')}
</svg>`;
}

function buildBoomerangShotIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('bms')}
    <linearGradient id="bmsG" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="50%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#B45309"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#bmsBg)"/>
  <path d="M36 44 Q64 26 92 44" fill="none" stroke="#38BDF8" stroke-width="3" stroke-dasharray="5 5" opacity="0.8"/>
  <path d="M36 86 Q64 100 92 86" fill="none" stroke="#FDE047" stroke-width="3" stroke-dasharray="5 5" opacity="0.8"/>
  <path d="M40 36 L86 64 L40 92 L54 64 Z" fill="url(#bmsG)" filter="url(#bmsB)"/>
  ${star4(92, 34, 6, '#FFE074')}
</svg>`;
}

function buildBladeBoomerangIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('blb')}
    <linearGradient id="blbS" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="55%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#334155"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#blbBg)"/>
  <circle cx="64" cy="64" r="34" fill="none" stroke="#FB7185" stroke-width="4" stroke-dasharray="10 8" opacity="0.85"/>
  <path d="M64 28 L76 54 L100 64 L76 74 L64 100 L52 74 L28 64 L52 54 Z" fill="url(#blbS)" filter="url(#blbB)"/>
  <circle cx="64" cy="64" r="8" fill="#F43F5E"/>
  ${star4(94, 34, 5, '#FFE074')}
</svg>`;
}

function buildPinballEscalatorIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('pbe')}
    <radialGradient id="pbeB1" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FBCFE8"/><stop offset="50%" stop-color="#EC4899"/><stop offset="100%" stop-color="#831843"/></radialGradient>
    <radialGradient id="pbeB2" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="50%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#92400E"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#pbeBg)"/>
  <circle cx="44" cy="52" r="15" fill="url(#pbeB1)" filter="url(#pbeB)"/>
  <circle cx="84" cy="56" r="15" fill="url(#pbeB2)" filter="url(#pbeB)"/>
  <circle cx="64" cy="84" r="14" fill="#38BDF8" filter="url(#pbeB)"/>
  <polyline points="26,86 44,52 84,56 64,84" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>
  ${star4(64, 30, 6, '#FDE047')}
</svg>`;
}

function buildSonarSniperIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('sns')}
    <radialGradient id="snsGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#34D399" stop-opacity="0.7"/><stop offset="100%" stop-color="#064E3B" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#snsBg)"/>
  <circle cx="64" cy="64" r="38" fill="url(#snsGlow)"/>
  <circle cx="64" cy="64" r="32" fill="none" stroke="#34D399" stroke-width="3" opacity="0.85"/>
  <circle cx="64" cy="64" r="19" fill="none" stroke="#34D399" stroke-width="2.5" opacity="0.65"/>
  <line x1="64" y1="64" x2="90" y2="42" stroke="#6EE7B7" stroke-width="4" stroke-linecap="round"/>
  <circle cx="81" cy="50" r="6" fill="#FDE047" filter="url(#snsB)"/>
  <circle cx="64" cy="64" r="4" fill="#FFFFFF"/>
</svg>`;
}

function buildMiloBoomerangRunIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 8 116 112" width="128" height="128">
  <defs>${studioDefs('mbr')}
    <linearGradient id="mbrPlat" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22C55E"/><stop offset="100%" stop-color="#15803D"/></linearGradient>
    <linearGradient id="mbrRang" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF08A"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
  </defs>
  <circle cx="64" cy="66" r="53" fill="url(#mbrBg)"/>
  <rect x="26" y="76" width="76" height="15" rx="7" fill="url(#mbrPlat)" filter="url(#mbrB)"/>
  <path d="M40 42 Q64 26 92 48 L74 56 Q60 44 46 54 Z" fill="url(#mbrRang)" filter="url(#mbrB)"/>
  <circle cx="48" cy="62" r="12" fill="#F97316"/>
  <circle cx="52" cy="59" r="2.2" fill="#0F172A"/>
  ${star4(92, 34, 6, '#7CEEFF')}
</svg>`;
}

export function getGameIconDataUri(id: GameIconId): string {
  return encodeGameIconDataUri(getGameIconSvg(id));
}

export function getAllGameIconDataUris(): Record<GameIconId, string> {
  const map = {} as Record<GameIconId, string>;
  for (const meta of ALL_GAME_ICON_META) {
    map[meta.id] = getGameIconDataUri(meta.id);
  }
  return map;
}
