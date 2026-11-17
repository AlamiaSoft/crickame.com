// Builds pool.json (400+ Pexels photos) for Daily Flip.
// Usage: PEXELS_KEY=your_key node build-pool.mjs   (Node 18+)
// Host pool.json next to daily-flip.html, or set poolUrl in DAILY_FLIP_CONFIG.
import { writeFileSync } from 'node:fs';

const KEY = process.env.PEXELS_KEY;
if (!KEY) { console.error('Set PEXELS_KEY first.'); process.exit(1); }

// Varied, visually distinct subjects so pairs are easy to tell apart.
const QUERIES = ['cat','dog','bird','horse','fish','butterfly','elephant','lion','fruit','vegetables','pizza','coffee','cake',
  'flower','tree','mountain','beach','waterfall','desert','forest','bridge','castle','bicycle','car','train','airplane','boat',
  'guitar','piano','books','clock','camera','lamp','chair','balloon','umbrella','shoes','hat','moon','sunset'];
const PER_QUERY = 12; // 40 queries x 12 = 480 before de-duplication

const seen = new Set(), pool = [];
for (const q of QUERIES) {
  const res = await fetch(`https://api.pexels.com/v1/search?per_page=${PER_QUERY}&orientation=square&query=${encodeURIComponent(q)}`,
    { headers: { Authorization: KEY } });
  if (!res.ok) { console.warn(q, res.status); continue; }
  const data = await res.json();
  for (const p of data.photos) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    pool.push({ url: p.src.medium, alt: p.alt || q, credit: p.photographer, link: p.url });
  }
  await new Promise(r => setTimeout(r, 300)); // stay well under rate limits
}
writeFileSync('pool.json', JSON.stringify(pool));
console.log(`Wrote pool.json with ${pool.length} photos`);
