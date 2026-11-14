const path = require('path');
const { chromium } = require(path.join(__dirname, '..', 'apps', 'web', 'node_modules', 'playwright'));
const http = require('http');
const fs = require('fs');

const distDir = path.join(__dirname, '..', 'apps', 'web', 'dist');
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json'
};

const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0];
  if (url === '/') url = '/index.html';
  const filePath = path.join(distDir, url);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

const PORT = 4225;
const screenshotDir = path.join(__dirname, '..', 'docs', 'audits', 'screenshots', 'after');
fs.mkdirSync(screenshotDir, { recursive: true });

server.listen(PORT, async () => {
  console.log(`After-audit server running at http://localhost:${PORT}`);
  const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }));

  const viewports = [
    { name: 'small-phone-320x640', width: 320, height: 640 },
    { name: 'modern-phone-390x844', width: 390, height: 844 },
    { name: 'surface-pro-10-960x1440', width: 960, height: 1440 },
    { name: 'tablet-portrait-768x1024', width: 768, height: 1024 },
    { name: 'tablet-landscape-1024x768', width: 1024, height: 768 },
    { name: 'desktop-1280x800', width: 1280, height: 800 },
    { name: 'ultrawide-1920x1080', width: 1920, height: 1080 }
  ];

  const routes = [
    { name: 'home', path: '/' },
    { name: 'games-lobby', path: '/games.html' },
    { name: 'play-crickiq', path: '/play.html' },
    { name: 'gridlock', path: '/gridlock.html' },
    { name: 'minefield', path: '/minefield.html' },
    { name: 'codebreak', path: '/codebreak.html' },
    { name: 'learn', path: '/learn.html' },
    { name: 'ranks', path: '/ranks.html' },
    { name: 'duels', path: '/duels.html' },
    { name: 'stats', path: '/stats.html' }
  ];

  const auditResults = [];

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    for (const route of routes) {
      await page.goto(`http://localhost:${PORT}${route.path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);

      const metrics = await page.evaluate(() => {
        const body = document.body;
        const html = document.documentElement;
        const main = document.querySelector('main');
        const mainRect = main ? main.getBoundingClientRect() : { width: 0, height: 0, left: 0, right: 0 };
        return {
          windowWidth: window.innerWidth,
          windowHeight: window.innerHeight,
          scrollWidth: html.scrollWidth,
          scrollHeight: html.scrollHeight,
          hasOverflow: html.scrollWidth > window.innerWidth,
          mainWidth: mainRect.width,
          mainHeight: mainRect.height,
          leftMargin: mainRect.left,
          rightMargin: window.innerWidth - mainRect.right,
          emptyHorizontalRatio: (window.innerWidth - mainRect.width) / window.innerWidth,
          emptyVerticalRatio: (window.innerHeight - mainRect.height) / window.innerHeight
        };
      });

      const shotName = `${route.name}_${vp.name}.png`;
      await page.screenshot({ path: path.join(screenshotDir, shotName) });

      auditResults.push({
        viewport: vp.name,
        route: route.name,
        ...metrics,
        screenshot: shotName
      });
    }
    await context.close();
  }

  await browser.close();
  server.close();

  fs.writeFileSync(
    path.join(__dirname, '..', 'docs', 'audits', 'after-audit-report.json'),
    JSON.stringify(auditResults, null, 2)
  );

  console.log(`\nAfter-Audit completed! Captured ${auditResults.length} screen audits and screenshots in ${screenshotDir}`);
  process.exit(0);
});
