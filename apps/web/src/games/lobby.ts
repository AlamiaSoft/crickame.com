import { getApiBaseUrl } from '../services/storage';

export {};
const API_BASE = getApiBaseUrl();

export type GameCategory = 'all' | 'cards' | 'puzzles' | 'arcade' | 'kids';

let currentCategory: GameCategory = 'all';
let cachedGames: GameCard[] = [];

type GameCard = {
  id: string;
  slug: string;
  name: string;
  category: 'cards' | 'puzzles' | 'arcade' | 'kids';
  description: string;
  badge?: string;
  estimatedMinutes?: number;
};
const grid = document.getElementById('games-grid');
const dateLabel = document.getElementById('games-date');
if (dateLabel) dateLabel.textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase();
window.CrickIQAnalytics?.track('games_lobby_viewed', {});

const FALLBACK_GAMES: GameCard[] = [
  {
    id: 'gridlock',
    slug: 'gridlock',
    name: 'GridLock',
    category: 'puzzles',
    description: 'Connect sequential numbered checkpoints across the logic grid without crossing your trail.',
    badge: 'DAILY #1',
    estimatedMinutes: 4
  },
  {
    id: 'bhaabi',
    slug: 'bhaabi',
    name: 'Bhaabi Card Game',
    category: 'cards',
    description: 'Classic 4-player trick taking and shedding card game with 10s grace bots and live voice notes.',
    badge: 'MULTIPLAYER',
    estimatedMinutes: 5
  },
  {
    id: 'daily-flip',
    slug: 'daily-flip',
    name: 'Daily Flip',
    category: 'puzzles',
    description: 'Flip cards and match symbol pairs in the fewest moves on a memory board.',
    estimatedMinutes: 2
  },
  {
    id: 'target-six',
    slug: 'target-six',
    name: 'Target Six',
    category: 'puzzles',
    description: 'Combine six numbers with arithmetic operators to hit the exact daily target.',
    estimatedMinutes: 4
  },
  {
    id: 'word-ladder-duel',
    slug: 'word-ladder-duel',
    name: 'Word Ladder Duel',
    category: 'puzzles',
    description: 'Transform one word into another by mutating one letter per step. Play solo or duel friends.',
    estimatedMinutes: 3
  },
  {
    id: 'galaxy-invaders',
    slug: 'galaxy-invaders',
    name: 'Galaxy Invaders',
    category: 'arcade',
    description: 'Defend the galaxy across 5 escalating alien waves, adaptive dive-bombers, weapon upgrades, Sector 5 Boss, and Endless Mode.',
    badge: '60 FPS ARCADE',
    estimatedMinutes: 4
  },
  {
    id: 'brickit',
    slug: 'brickit',
    name: 'BrickIt',
    category: 'arcade',
    description: 'Shatter 14 retro-neon brick formations with precision paddle physics, combos, and bonus stages.',
    badge: '60 FPS ARCADE',
    estimatedMinutes: 3
  },
  {
    id: 'floodit',
    slug: 'floodit',
    name: 'FloodIt',
    category: 'puzzles',
    description: 'Flood the entire color matrix into a single hue within par moves across Daily and Practice grids.',
    badge: 'DAILY',
    estimatedMinutes: 2
  },
  {
    id: 'sweepit',
    slug: 'sweepit',
    name: 'SweepIt',
    category: 'puzzles',
    description: 'Classic tactile minesweeper with safe first dig, quick flagging, and daily speedrun grids.',
    badge: 'CLASSIC',
    estimatedMinutes: 3
  },
  {
    id: 'cosmic-dash',
    slug: 'cosmic-dash',
    name: 'Cosmic Dash',
    category: 'arcade',
    description: 'Pilot your starship across 5 progressive deep-space hazard sectors, dodging asteroids with force shields and crystals.',
    badge: '60 FPS ARCADE',
    estimatedMinutes: 2
  },
  {
    id: 'number-steps',
    slug: 'number-steps',
    name: 'Number Steps',
    category: 'puzzles',
    description: 'Reach the exact target number in the fewest addition and subtraction moves.',
    estimatedMinutes: 3
  },
  {
    id: 'merge-rush',
    slug: 'merge-rush',
    name: 'Merge Rush',
    category: 'puzzles',
    description: 'Drag and merge adjacent matching numbers and wildcards until exactly one final number remains.',
    badge: 'DAILY',
    estimatedMinutes: 2
  },
  {
    id: 'circuit-run',
    slug: 'circuit-run',
    name: 'Circuit Run',
    category: 'puzzles',
    description: 'Connect numbered checkpoints in sequential order to complete a continuous power circuit without crossing barriers.',
    badge: 'DAILY',
    estimatedMinutes: 3
  },
  {
    id: 'courtyard-craft',
    slug: 'courtyard-craft',
    name: 'Courtyard Craft',
    category: 'puzzles',
    description: 'Match botanical tiles, clear moss blockers, earn stars, and restore your courtyard garden.',
    badge: 'NEW',
    estimatedMinutes: 4
  },
  {
    id: 'play-and-learn',
    slug: 'kids',
    name: 'Play & Learn',
    category: 'kids',
    description: 'Child-safe playful challenges for ages 4-12 with audio prompts and animal trophies.',
    badge: 'KIDS ZONE',
    estimatedMinutes: 3
  }
];

function renderGameCards(games: GameCard[]) {
  if (!grid) return;
  grid.replaceChildren();
  if (!games.length) {
    grid.textContent = 'No games are available right now. Please check back soon.';
    return;
  }
  games.forEach((game) => {
    const isComingSoon = game.badge === 'COMING SOON';
    const link = isComingSoon ? document.createElement('div') : document.createElement('a');
    link.className = `game-card ${isComingSoon ? 'opacity-75 cursor-default' : ''}`;
    if (!isComingSoon && (link instanceof HTMLAnchorElement)) {
      link.href =
        game.slug === 'gridlock' ? '/puzzles/gridlock' :
        game.slug === 'bhaabi' ? '/cards/bhaabi' :
        game.slug === 'merge-rush' ? '/puzzles/merge-rush' :
        game.slug === 'circuit-run' ? '/puzzles/circuit-run' :
        game.slug === 'courtyard-craft' ? '/puzzles/courtyard-craft' :
        game.slug === 'kids' ? '/kids' :
        game.slug === 'target-six' ? '/puzzles/target-six' :
        game.slug === 'word-ladder-duel' ? '/puzzles/word-ladder' :
        game.slug === 'daily-flip' ? '/puzzles/daily-flip' :
        game.slug === 'number-steps' ? '/kids/number-steps' :
        game.slug === 'galaxy-invaders' ? '/arcade/galaxy-invaders' :
        game.slug === 'brickit' ? '/arcade/brickit' :
        game.slug === 'floodit' ? '/puzzles/floodit' :
        game.slug === 'sweepit' || game.slug === 'minefield' ? '/puzzles/sweepit' :
        game.slug === 'cosmic-dash' ? '/cosmic-dash' :
        `/play?game=${encodeURIComponent(game.slug)}`;
    }

    const iconSymbolMap: Record<string, string> = {
      'gridlock': 'grid_on',
      'bhaabi': 'style',
      'merge-rush': 'call_merge',
      'circuit-run': 'electric_bolt',
      'courtyard-craft': 'yard',
      'daily-flip': 'flip',
      'target-six': 'track_changes',
      'word-ladder-duel': 'swap_vertical_circle',
      'number-steps': 'pin',
      'galaxy-invaders': 'sports_esports',
      'brickit': 'grid_view',
      'floodit': 'palette',
      'sweepit': 'flag',
      'minefield': 'flag',
      'cosmic-dash': 'rocket_launch',
      'kids': 'smart_toy',
      'play-and-learn': 'smart_toy'
    };

    let icon: HTMLElement;
    if (game.slug === 'circuit-run') {
      const img = document.createElement('img');
      img.src = '/circuit-run.svg';
      img.alt = game.name;
      img.className = 'game-card-icon w-8 h-8 rounded-lg object-contain';
      icon = img;
    } else {
      const span = document.createElement('span');
      span.className = 'game-card-icon material-symbols-outlined';
      span.textContent = iconSymbolMap[game.slug] || 'sports_esports';
      icon = span;
    }

    const title = document.createElement('h3');
    title.textContent = game.name;
    const description = document.createElement('p');
    description.textContent = game.description;
    const footer = document.createElement('div');
    footer.className = 'game-card-footer';
    const duration = document.createElement('span');
    duration.textContent = `${game.estimatedMinutes || 3} MIN`;
    const action = document.createElement('span');
    action.textContent = isComingSoon ? 'COMING SOON' : 'PLAY TODAY →';
    footer.append(duration, action);
    link.append(icon, title, description, footer);
    if (!isComingSoon) {
      link.addEventListener('click', () => window.CrickIQAnalytics?.track('game_card_opened', { game_id: game.id }));
    }
    grid.appendChild(link);
  });
}

async function loadGames() {
  if (!grid) return;
  try {
    const response = await fetch(`${API_BASE}/api/games`);
    if (!response.ok) throw new Error('Games catalogue is unavailable.');
    const data = await response.json();
    const games: GameCard[] = Array.isArray(data.games) && data.games.length ? data.games as GameCard[] : FALLBACK_GAMES;
    cachedGames = games;
    filterAndRender();
  } catch (error) {
    console.warn('[Games Lobby] Network load error, rendering fallback catalogue:', error);
    cachedGames = FALLBACK_GAMES;
    filterAndRender();
  }
}

function filterAndRender() {
  const filtered = currentCategory === 'all'
    ? cachedGames
    : cachedGames.filter(g => g.category === currentCategory);
  renderGameCards(filtered);
}

// Wire up category filter tabs
const filterButtons = document.querySelectorAll<HTMLButtonElement>('.category-filter-btn, [data-category-filter]');
filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    filterButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const cat = btn.getAttribute('data-cat') || btn.getAttribute('data-category-filter') || 'all';
    currentCategory = cat as GameCategory;
    filterAndRender();
  });
});

loadGames();
