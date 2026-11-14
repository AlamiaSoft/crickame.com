/**
 * Phase 06 Step 1 Verification Suite
 * Tests Lifecycle state transitions & Motion / Reduced-Motion accessibility.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../apps/web/node_modules/playwright'));

const PORT = 4178;
const DIST_DIR = path.resolve(__dirname, '../../apps/web/dist');

// Simple static HTTP server for web dist
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = req.url.split('?')[0];
      if (reqPath === '/') reqPath = '/index.html';
      const filePath = path.join(DIST_DIR, reqPath);

      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath);
      const mimeTypes = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.ico': 'image/x-icon',
        '.svg': 'image/svg+xml'
      };

      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(PORT, () => {
      console.log(`[Step 1 Verification] Test server listening at http://127.0.0.1:${PORT}`);
      resolve(server);
    });
  });
}

async function runTests() {
  const server = await startServer();
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const context = await browser.newContext();
  const page = await context.newPage();

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    console.log('\n--- 1. Shared Motion Tokens in CSS ---');
    await page.goto(`http://127.0.0.1:${PORT}/play.html`);

    const motionTokens = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      return {
        durationFast: styles.getPropertyValue('--duration-fast').trim(),
        durationBase: styles.getPropertyValue('--duration-base').trim(),
        durationSlow: styles.getPropertyValue('--duration-slow').trim(),
        easeStandard: styles.getPropertyValue('--ease-standard').trim(),
        easeBounce: styles.getPropertyValue('--ease-bounce').trim()
      };
    });

    assert(motionTokens.durationFast === '150ms' || motionTokens.durationFast === '.15s', `Token --duration-fast is 150ms/.15s (got ${motionTokens.durationFast})`);
    assert(motionTokens.durationBase === '250ms' || motionTokens.durationBase === '.25s', `Token --duration-base is 250ms/.25s (got ${motionTokens.durationBase})`);
    assert(motionTokens.durationSlow === '400ms' || motionTokens.durationSlow === '.4s', `Token --duration-slow is 400ms/.4s (got ${motionTokens.durationSlow})`);
    assert(motionTokens.easeStandard.includes('cubic-bezier'), `Token --ease-standard is cubic-bezier (got ${motionTokens.easeStandard})`);
    assert(motionTokens.easeBounce.includes('cubic-bezier'), `Token --ease-bounce is cubic-bezier (got ${motionTokens.easeBounce})`);

    console.log('\n--- 2. Motion Classes Behavior in Standard Mode ---');
    const standardAnimation = await page.evaluate(() => {
      const el = document.createElement('div');
      el.className = 'motion-pop';
      document.body.appendChild(el);
      const computed = getComputedStyle(el);
      const animName = computed.animationName;
      document.body.removeChild(el);
      return animName;
    });
    assert(standardAnimation.includes('motionPop'), `motion-pop class triggers motionPop keyframe in standard mode (got ${standardAnimation})`);

    console.log('\n--- 3. Prefers-Reduced-Motion Accessibility Mode ---');
    await page.emulateMedia({ reducedMotion: 'reduce' });

    const reducedAnimation = await page.evaluate(() => {
      const el = document.createElement('div');
      el.className = 'motion-pop';
      document.body.appendChild(el);
      const computed = getComputedStyle(el);
      const animName = computed.animationName;
      const transform = computed.transform;
      document.body.removeChild(el);
      return { animName, transform };
    });
    assert(reducedAnimation.animName === 'none', `motion-pop animation is suppressed to 'none' in reduced-motion mode (got ${reducedAnimation.animName})`);
    assert(reducedAnimation.transform === 'none', `motion-pop transform is suppressed to 'none' in reduced-motion mode (got ${reducedAnimation.transform})`);

    console.log('\n--- 4. Game Arena Pages Clean Load with Lifecycle Assets ---');
    const arenas = ['gridlock.html', 'minefield.html', 'codebreak.html', 'play.html'];
    for (const arena of arenas) {
      const pageErrors = [];
      const arenaPage = await context.newPage();
      arenaPage.on('pageerror', (err) => pageErrors.push(err.message));

      await arenaPage.goto(`http://127.0.0.1:${PORT}/${arena}`);
      await arenaPage.waitForTimeout(300);

      assert(pageErrors.length === 0, `${arena} loads without uncaught script errors (errors: ${pageErrors.join(', ') || 'none'})`);
      await arenaPage.close();
    }

  } catch (error) {
    console.error('Test execution failed:', error);
    failed++;
  } finally {
    await browser.close();
    server.close();
    console.log(`\n========================================`);
    console.log(`Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);
    if (failed > 0) process.exit(1);
  }
}

runTests();
