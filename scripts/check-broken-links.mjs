import fs from 'node:fs';
import path from 'node:path';

const webDir = path.resolve('apps/web');
const htmlFiles = fs.readdirSync(webDir).filter(f => f.endsWith('.html'));

const brokenLinks = [];

for (const file of htmlFiles) {
  const content = fs.readFileSync(path.join(webDir, file), 'utf-8');
  const hrefMatches = [...content.matchAll(/href=["']([^"'#?]+)["']/g)].map(m => m[1]);

  for (const href of hrefMatches) {
    if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('${')) {
      continue;
    }

    // Relative or absolute path in web
    let target = href;
    if (target.startsWith('/')) target = target.slice(1);
    if (!target) continue; // '/' is home

    // check if file exists in apps/web or apps/web/public
    const inWeb = fs.existsSync(path.join(webDir, target));
    const inPublic = fs.existsSync(path.join(webDir, 'public', target));
    const asHtml = fs.existsSync(path.join(webDir, target + '.html'));

    if (!inWeb && !inPublic && !asHtml && !target.startsWith('src/')) {
      brokenLinks.push({
        sourceFile: file,
        link: href
      });
    }
  }
}

console.log('Broken internal link count:', brokenLinks.length);
console.log(JSON.stringify(brokenLinks, null, 2));
