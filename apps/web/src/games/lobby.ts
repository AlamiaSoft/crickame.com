import { getApiBaseUrl } from '../services/storage';

export {};
const API_BASE = getApiBaseUrl();

export type GameCategory = 'all' | 'cards' | 'puzzles' | 'kids';

let currentCategory: GameCategory = 'all';
let cachedGames: GameCard[] = [];

type GameCard = {
  id: string;
  slug: string;
  name: string;
  category: 'cards' | 'puzzles' | 'kids';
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
    id: 'merge-rush',
    slug: 'merge-rush',
    name: 'Merge Rush',
    category: 'puzzles',
    description: 'Fast-paced tile merging daily puzzle. Combine matching numbered tiles to hit high combos before the board fills up!',
    badge: 'FEATURED #1',
    estimatedMinutes: 3
  },
  {
    id: 'bhaabi',
    slug: 'bhaabi',
    name: 'Bhaabi Card Game',
    category: 'cards',
    description: 'Classic 4-player trick taking and shedding card game with 10s grace bots and voice notes.',
    badge: 'MULTIPLAYER',
    estimatedMinutes: 5
  },
  {
    id: 'daily-flip',
    slug: 'daily-flip',
    name: 'Daily Flip',
    category: 'puzzles',
    description: 'Flip cards and match emoji pairs in the fewest moves on a memory board.',
    estimatedMinutes: 2
  },
  {
    id: 'target-six',
    slug: 'target-six',
    name: 'Target Six',
    category: 'puzzles',
    description: 'Combine six numbers with + − × ÷ to hit the target. Same daily puzzle for everyone.',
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
    id: 'number-steps',
    slug: 'number-steps',
    name: 'Number Steps',
    category: 'puzzles',
    description: 'Reach the exact target number in the fewest addition and subtraction moves.',
    estimatedMinutes: 3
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
    const link = document.createElement('a');
    link.className = 'game-card';
    link.href =
      game.slug === 'merge-rush' ? '/play.html?game=merge-rush' :
      game.slug === 'bhaabi' ? '/card-table' :
      game.slug === 'kids' ? '/kids.html' :
      game.slug === 'target-six' ? '/target-six.html' :
      game.slug === 'word-ladder-duel' ? '/word-ladder.html' :
      game.slug === 'daily-flip' ? '/daily-flip.html' :
      game.slug === 'number-steps' ? '/number-steps.html' :
      `/play.html?game=${encodeURIComponent(game.slug)}`;
    const icon = document.createElement('span');
    icon.className = 'game-card-icon';
    icon.textContent =
      game.slug === 'merge-rush' ? '⚡' :
      game.slug === 'bhaabi' ? '🃏' :
      game.slug === 'kids' ? '🎈' :
      game.slug === 'target-six' ? '🎯' :
      game.slug === 'word-ladder-duel' ? '🪜' :
      game.slug === 'daily-flip' ? '🎴' :
      game.slug === 'number-steps' ? '🔢' : '✦';
    const title = document.createElement('h3');
    title.textContent = game.name;
    const description = document.createElement('p');
    description.textContent = game.description;
    const footer = document.createElement('div');
    footer.className = 'game-card-footer';
    const duration = document.createElement('span');
    duration.textContent = `${game.estimatedMinutes || 3} MIN`;
    const action = document.createElement('span');
    action.textContent = 'PLAY TODAY →';
    footer.append(duration, action);
    link.append(icon, title, description, footer);
    link.addEventListener('click', () => window.CrickIQAnalytics?.track('game_card_opened', { game_id: game.id }));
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
