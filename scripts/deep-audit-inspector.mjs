import fs from 'node:fs';
import path from 'node:path';

const webDir = path.resolve('apps/web');
const htmlFiles = fs.readdirSync(webDir).filter(f => f.endsWith('.html'));

const detailedReport = htmlFiles.map(file => {
  const filePath = path.join(webDir, file);
  const content = fs.readFileSync(filePath, 'utf-8');

  const titleMatch = content.match(/<title>([^<]*)<\/title>/i);
  const metaDescMatch = content.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  const canonicalMatch = content.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i);
  const robotsMatch = content.match(/<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i);

  // CrickIQ mentions
  const crickIqMatches = content.match(/crickiq|crickame/gi) || [];

  // Emojis
  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
  const emojiMatches = content.match(emojiRegex) || [];

  // Links
  const linkMatches = [...content.matchAll(/href=["']([^"']+)["']/g)]
    .map(m => m[1])
    .filter(l => !l.startsWith('#') && !l.startsWith('javascript:') && !l.startsWith('data:') && !l.startsWith('https://fonts') && !l.startsWith('/src/index.css'));

  // Images
  const imgMatches = [...content.matchAll(/src=["']([^"']+\.(?:png|jpg|jpeg|svg|webp))["']/gi)].map(m => m[1]);

  return {
    file,
    title: titleMatch ? titleMatch[1].trim() : null,
    metaDesc: metaDescMatch ? metaDescMatch[1].trim() : null,
    canonical: canonicalMatch ? canonicalMatch[1].trim() : null,
    robots: robotsMatch ? robotsMatch[1].trim() : null,
    crickIqCount: crickIqMatches.length,
    crickIqSample: crickIqMatches.slice(0, 3),
    emojiCount: emojiMatches.length,
    emojiSample: emojiMatches.slice(0, 5),
    internalLinks: linkMatches.filter(l => l.startsWith('/') || l.includes('gamepad.win')),
    images: imgMatches
  };
});

fs.writeFileSync('scripts/audit_expanded_results.json', JSON.stringify(detailedReport, null, 2));
console.log('Saved detailedReport to scripts/audit_expanded_results.json');
