import https from 'node:https';

const testUrls = [
  'https://gamepad.win/',
  'https://gamepad.win/privacy',
  'https://gamepad.win/terms',
  'https://gamepad.win/play',
  'https://play.gamepad.win/',
  'https://play.gamepad.win/cards.html',
  'https://play.gamepad.win/cards',
  'https://play.gamepad.win/puzzles.html',
  'https://play.gamepad.win/puzzles',
  'https://play.gamepad.win/kids.html',
  'https://play.gamepad.win/kids',
  'https://play.gamepad.win/card-table.html',
  'https://play.gamepad.win/bhaabi',
  'https://play.gamepad.win/games.html',
  'https://play.gamepad.win/gridlock.html',
  'https://play.gamepad.win/daily-flip.html',
  'https://play.gamepad.win/number-steps.html',
  'https://play.gamepad.win/target-six.html',
  'https://play.gamepad.win/word-ladder.html',
  'https://play.gamepad.win/learn.html',
  'https://play.gamepad.win/ranks.html',
  'https://play.gamepad.win/duels.html',
  'https://play.gamepad.win/stats.html',
  'https://play.gamepad.win/how-to-play.html',
  'https://play.gamepad.win/trivia.html',
  'https://play.gamepad.win/results.html'
];

async function checkUrl(urlStr) {
  const start = performance.now();
  return new Promise((resolve) => {
    https.get(urlStr, { timeout: 8000 }, (res) => {
      const duration = Math.round(performance.now() - start);
      const location = res.headers['location'] || null;
      const xRobots = res.headers['x-robots-tag'] || null;
      const contentType = res.headers['content-type'] || null;
      const cfRay = res.headers['cf-ray'] || null;
      resolve({
        url: urlStr,
        status: res.statusCode,
        durationMs: duration,
        location,
        xRobots,
        contentType,
        cfRay
      });
    }).on('error', (err) => {
      resolve({
        url: urlStr,
        status: 'ERROR',
        error: err.message
      });
    });
  });
}

async function run() {
  const results = [];
  for (const u of testUrls) {
    const res = await checkUrl(u);
    results.push(res);
  }
  console.log(JSON.stringify(results, null, 2));
}

run();
