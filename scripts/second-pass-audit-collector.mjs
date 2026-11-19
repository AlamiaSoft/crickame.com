import fs from 'node:fs';
import path from 'node:path';

const webDir = path.resolve('apps/web');
const htmlFiles = fs.readdirSync(webDir).filter(f => f.endsWith('.html'));

console.log(`Found ${htmlFiles.length} HTML files:`);

const auditData = [];

for (const file of htmlFiles) {
  const filePath = path.join(webDir, file);
  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Extract title
  const titleMatch = content.match(/<title>([^<]*)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : 'MISSING';

  // Extract meta description
  const metaDescMatch = content.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  const metaDesc = metaDescMatch ? metaDescMatch[1].trim() : 'MISSING';

  // Extract canonical
  const canonicalMatch = content.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']*)["']/i);
  const canonical = canonicalMatch ? canonicalMatch[1].trim() : 'MISSING';

  // Check robots meta tag
  const robotsMatch = content.match(/<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i);
  const robots = robotsMatch ? robotsMatch[1].trim() : 'MISSING';

  // Check for any legacy CrickIQ string
  const hasCrickIQ = /CrickIQ/i.test(content);

  // Check for emoji in content (broad range)
  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  const hasEmoji = emojiRegex.test(content);

  // Check navigation links
  const links = [];
  const hrefMatches = content.matchAll(/href=["']([^"']+)["']/g);
  for (const m of hrefMatches) {
    if (!m[1].startsWith('#') && !m[1].startsWith('javascript:') && !m[1].startsWith('data:')) {
      links.push(m[1]);
    }
  }

  // Check image assets
  const imgs = [];
  const imgMatches = content.matchAll(/src=["']([^"']+\.(?:png|jpg|jpeg|svg|webp))["']/gi);
  for (const m of imgMatches) {
    imgs.push(m[1]);
  }

  auditData.push({
    file,
    title,
    metaDesc,
    canonical,
    robots,
    hasCrickIQ,
    hasEmoji,
    linksCount: links.length,
    sampleLinks: links.slice(0, 8),
    imagesCount: imgs.length,
    sampleImages: imgs.slice(0, 5)
  });
}

console.log(JSON.stringify(auditData, null, 2));
