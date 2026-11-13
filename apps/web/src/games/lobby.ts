export {};
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://127.0.0.1:8787'
  : 'https://crickiq-api.amr-shah.workers.dev';

type GameCard = { id: string; slug: string; name: string; description: string; estimatedMinutes?: number };
const grid = document.getElementById('games-grid');
const dateLabel = document.getElementById('games-date');
if (dateLabel) dateLabel.textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase();
window.CrickIQAnalytics?.track('games_lobby_viewed', {});

async function loadGames() {
  if (!grid) return;
  try {
    const response = await fetch(`${API_BASE}/api/games`);
    if (!response.ok) throw new Error('Games catalogue is unavailable.');
    const data = await response.json();
    const games: GameCard[] = Array.isArray(data.games) ? data.games as GameCard[] : [];
    grid.replaceChildren();
    if (!games.length) {
      grid.textContent = 'No games are available right now. Please check back soon.';
      return;
    }
    games.forEach((game) => {
      const link = document.createElement('a');
      link.className = 'game-card';
      link.href = game.slug === 'gridlock' ? '/gridlock.html' : game.slug === 'minefield' ? '/minefield.html' : game.slug === 'codebreak' ? '/codebreak.html' : `/games/${encodeURIComponent(game.slug)}`;
      const icon = document.createElement('span');
      icon.className = 'game-card-icon';
      icon.textContent = game.slug === 'gridlock' ? '⌁' : game.slug === 'minefield' ? '▦' : game.slug === 'codebreak' ? '⌘' : '✦';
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
  } catch (error) {
    grid.textContent = error instanceof Error ? error.message : 'Unable to load games.';
  }
}
loadGames();
