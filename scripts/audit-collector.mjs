import fs from 'node:fs';

async function auditSite() {
  const targetUrls = [
    'https://gamepad.win/',
    'https://gamepad.win/privacy.html',
    'https://gamepad.win/terms.html',
    'https://gamepad.win/robots.txt',
    'https://gamepad.win/sitemap.xml',
    'https://gamepad.win/play'
  ];

  const results = {};

  for (const url of targetUrls) {
    const t0 = performance.now();
    try {
      const res = await fetch(url, { redirect: 'manual' });
      const ttfb = Math.round(performance.now() - t0);
      const text = await res.text();
      const headers = Object.fromEntries(res.headers.entries());

      // Extract HTML features
      let meta = {};
      let headings = [];
      let images = [];
      let links = [];
      let scripts = [];
      let jsonLd = null;

      if (res.headers.get('content-type')?.includes('text/html')) {
        // Headings
        const hMatches = [...text.matchAll(/<(h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi)];
        headings = hMatches.map(m => ({ tag: m[1].toLowerCase(), text: m[2].replace(/<[^>]+>/g, '').trim() }));

        // Meta tags
        const metaMatches = [...text.matchAll(/<meta\s+([^>]+)>/gi)];
        meta = metaMatches.map(m => m[1]);

        // Links
        const linkMatches = [...text.matchAll(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
        links = linkMatches.map(m => ({ href: m[1], text: m[2].replace(/<[^>]+>/g, '').trim() }));

        // Images
        const imgMatches = [...text.matchAll(/<img\s+([^>]+)>/gi)];
        images = imgMatches.map(m => m[1]);

        // Scripts
        const scriptMatches = [...text.matchAll(/<script\s*([^>]*)>([\s\S]*?)<\/script>/gi)];
        scripts = scriptMatches.map(m => ({ attr: m[1], inline: m[2].slice(0, 80) }));

        // JSON-LD
        const jsonLdMatch = text.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
        if (jsonLdMatch) {
          try {
            jsonLd = JSON.parse(jsonLdMatch[1]);
          } catch (e) {
            jsonLd = 'INVALID_JSON: ' + e.message;
          }
        }
      }

      results[url] = {
        status: res.status,
        statusText: res.statusText,
        ttfbMs: ttfb,
        headers,
        contentLengthBytes: text.length,
        headings,
        linksCount: links.length,
        links,
        imagesCount: images.length,
        images,
        scriptsCount: scripts.length,
        jsonLd,
        hasNoindexMeta: /meta[^>]*robots[^>]*noindex/i.test(text),
        hasNoindexHeader: headers['x-robots-tag']?.includes('noindex') || false,
        rawSnippet: text.slice(0, 300)
      };
    } catch (err) {
      results[url] = { error: err.message };
    }
  }

  console.log(JSON.stringify(results, null, 2));
}

auditSite().catch(console.error);
